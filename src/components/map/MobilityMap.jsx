import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle, Bike, CarFront, Crosshair, Globe2, Layers3, LoaderCircle,
  MapPin, Minus, Navigation, Plus, Search, Square, X,
} from 'lucide-react'
import {
  distanceMeters, fetchRoadRoute, loadMapLibre, reverseGeocode, searchLocations,
} from '../../services/mobility'
import { fetchNearbyWorld } from '../../services/osmWorld'
import { useGameStore } from '../../store/gameStore'

const MAP_STYLES = {
  Liberty: import.meta.env.VITE_MAPLIBRE_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty',
  Positron: 'https://tiles.openfreemap.org/styles/positron',
  Bright: 'https://tiles.openfreemap.org/styles/bright',
}
const TRAFFIC_TILE_URL = import.meta.env.VITE_TRAFFIC_TILE_URL || ''
const TRAFFIC_ATTRIBUTION = import.meta.env.VITE_TRAFFIC_ATTRIBUTION || 'Traffic data provider'
const TRAFFIC_UPDATED_AT = import.meta.env.VITE_TRAFFIC_UPDATED_AT || ''
const DEFAULT_REGION = { lat: 12.9716, lng: 77.5946, label: 'Bengaluru', country: 'India' }

function formatDistance(meters) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`
}
function formatDuration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

function installMapOverlays(map) {
  const style = map.getStyle()
  const vectorSource = Object.keys(style.sources || {}).find((key) => style.sources[key]?.type === 'vector')
  if (vectorSource && !map.getLayer('revery-buildings-3d')) {
    try {
      const labelLayer = style.layers?.find((layer) => layer.type === 'symbol' && layer.layout?.['text-field'])?.id
      map.addLayer({
        id: 'revery-buildings-3d', source: vectorSource, 'source-layer': 'building',
        type: 'fill-extrusion', minzoom: 14,
        paint: {
          'fill-extrusion-color': '#66866b',
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 9],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.62,
        },
      }, labelLayer)
    } catch { /* Some vector styles use a different building source-layer. */ }
  }
  if (!map.getSource('revery-route')) {
    map.addSource('revery-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
    map.addLayer({ id: 'revery-route-shadow', type: 'line', source: 'revery-route',
      paint: { 'line-color': '#173c29', 'line-width': 9, 'line-opacity': 0.72 } })
    map.addLayer({ id: 'revery-route-line', type: 'line', source: 'revery-route',
      paint: { 'line-color': '#b5e77e', 'line-width': 5 } })
  }
  if (TRAFFIC_TILE_URL && !map.getSource('revery-traffic-provider')) {
    map.addSource('revery-traffic-provider', {
      type: 'raster', tiles: [TRAFFIC_TILE_URL], tileSize: 256, attribution: TRAFFIC_ATTRIBUTION,
    })
    map.addLayer({ id: 'revery-traffic-layer', type: 'raster', source: 'revery-traffic-provider',
      layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.78 } })
  }
}

function setFeatureVisibility(map, kind, visible) {
  if (!map?.getStyle()) return
  const patterns = {
    buildings: /building/i,
    parks: /park|landcover|landuse|land_use/i,
    parking: /parking|car_park/i,
    transit: /transit|poi|railway|public_transport|bus[_-]?stop|station/i,
  }
  map.getStyle().layers?.forEach((layer) => {
    const sourceLayer = layer['source-layer'] || ''
    if (patterns[kind].test(`${layer.id} ${sourceLayer}`)) {
      try { map.setLayoutProperty(layer.id, 'visibility', visible ? 'visible' : 'none') } catch { /* style layer is not layout-toggleable */ }
    }
  })
}

export function MobilityMap() {
  const {
    mapOpen, setMapOpen, gpsReading, gpsStatus, gpsError, trackingEnabled,
    requestLocation, stopLocation, destination, setDestination,
    route, routeStatus, routeError, setRouteState,
    journeyActive, journeyProgress, journeyCoins, journeyVehicleType, journeyStatus,
    journeyCheckpoints, startJourney, stopJourney, setJourneyVehicleType,
    setWorldData, worldOrigin, setWorldFollowGps, selectedRegion, setSelectedRegion,
  } = useGameStore()
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const destinationMarkerRef = useRef(null)
  const worldAbortRef = useRef(null)
  const skipNextMoveSyncRef = useRef(false)
  const lastWorldCenterRef = useRef(null)
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [searching, setSearching] = useState(false)
  const [mapError, setMapError] = useState(null)
  const [regionLoading, setRegionLoading] = useState(false)
  const [regionError, setRegionError] = useState(null)
  const [mapUpdatedAt, setMapUpdatedAt] = useState(null)
  const [mapStyleName, setMapStyleName] = useState('Liberty')
  const [layers, setLayers] = useState({ buildings: true, parks: true, parking: true, transit: true, traffic: false })
  const hasGps = Boolean(gpsReading)
  const routeStart = route?.geometry?.coordinates?.[0]
  const routePreviewAvailable = Boolean(route && route.distanceMeters <= 5000)
  const gpsAtRouteStart = Boolean(gpsReading && routeStart
    && distanceMeters(gpsReading.coords, { lat: routeStart[1], lng: routeStart[0] }) <= 100)

  const syncWorldRegion = useCallback(async (coords, knownPlace = null) => {
    if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return
    const liveGps = useGameStore.getState().gpsReading
    setWorldFollowGps(Boolean(liveGps && distanceMeters(liveGps.coords, coords) < 280))
    if (lastWorldCenterRef.current && distanceMeters(lastWorldCenterRef.current, coords) < 280) return
    worldAbortRef.current?.abort()
    const controller = new AbortController()
    worldAbortRef.current = controller
    setRegionLoading(true)
    setRegionError(null)
    try {
      const [world, label] = await Promise.all([
        fetchNearbyWorld(coords.lat, coords.lng, controller.signal),
        knownPlace?.label ? Promise.resolve(knownPlace.label) : reverseGeocode(coords, controller.signal),
      ])
      if (controller.signal.aborted) return
      lastWorldCenterRef.current = coords
      setWorldData(world, coords)
      const parts = (label || '').split(',').map((part) => part.trim())
      setSelectedRegion({
        label: knownPlace?.region || parts[0] || 'Selected region',
        state: knownPlace?.state || parts[1] || '',
        country: knownPlace?.country || parts[parts.length - 1] || '',
        lat: coords.lat, lng: coords.lng,
      })
    } catch (error) {
      if (error.name !== 'AbortError') setRegionError('Regional 3D details are temporarily unavailable. The worldwide basemap remains available.')
    } finally {
      if (!controller.signal.aborted) setRegionLoading(false)
    }
  }, [setSelectedRegion, setWorldData, setWorldFollowGps])

  const chooseDestination = useCallback(async (place) => {
    const coords = { lat: place.lat, lng: place.lng }
    setDestination(place)
    setQuery(place.label)
    setSuggestions([])
    setSelectedRegion({
      label: place.region || place.label,
      state: place.state || '', country: place.country || '', ...coords,
    })
    mapRef.current?.flyTo({ center: [place.lng, place.lat], zoom: place.zoom || 14, pitch: 48, duration: 1100 })
    await syncWorldRegion(coords, place)
    const currentReading = useGameStore.getState().gpsReading
    if (currentReading) {
      setRouteState('loading')
      try {
        const nextRoute = await fetchRoadRoute(currentReading.coords, place)
        setRouteState('ready', nextRoute)
      } catch (error) {
        setRouteState('error', null, error.message)
      }
    } else {
      setRouteState('idle')
    }
  }, [setDestination, setRouteState, setSelectedRegion, syncWorldRegion])

  useEffect(() => {
    if (!mapOpen || !containerRef.current || mapRef.current) return undefined
    let disposed = false
    const initial = selectedRegion?.lat != null && selectedRegion?.lng != null
      ? { lat: selectedRegion.lat, lng: selectedRegion.lng }
      : worldOrigin || gpsReading?.coords || DEFAULT_REGION
    loadMapLibre().then((maplibregl) => {
      if (disposed || !containerRef.current) return
      const map = new maplibregl.Map({
        container: containerRef.current, style: MAP_STYLES[mapStyleName],
        center: [initial.lng, initial.lat], zoom: selectedRegion ? 14 : (gpsReading ? 16 : 11),
        pitch: 48, bearing: -16, maxPitch: 70, minZoom: 2, maxZoom: 20,
        renderWorldCopies: true, attributionControl: false,
      })
      map.addControl(new maplibregl.NavigationControl({ showCompass: true, showZoom: false, visualizePitch: true }), 'bottom-right')
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
      map.on('load', () => {
        installMapOverlays(map)
        Object.entries(layers).forEach(([kind, visible]) => {
          if (kind !== 'traffic') setFeatureVisibility(map, kind, visible)
        })
        if (map.getLayer('revery-traffic-layer')) {
          map.setLayoutProperty('revery-traffic-layer', 'visibility', layers.traffic && TRAFFIC_TILE_URL ? 'visible' : 'none')
        }
        const activeRoute = useGameStore.getState().route
        if (activeRoute?.geometry && map.getSource('revery-route')) {
          map.getSource('revery-route').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: activeRoute.geometry }] })
        }
        if (gpsReading && window.maplibregl) {
          const userNode = document.createElement('div')
          userNode.className = 'mobility-user-marker'
          markerRef.current = new window.maplibregl.Marker({ element: userNode })
            .setLngLat([gpsReading.coords.lng, gpsReading.coords.lat]).addTo(map)
        }
        const activeDestination = useGameStore.getState().destination
        if (activeDestination && window.maplibregl) {
          const destinationNode = document.createElement('div')
          destinationNode.className = 'mobility-destination-marker'
          destinationMarkerRef.current = new window.maplibregl.Marker({ element: destinationNode })
            .setLngLat([activeDestination.lng, activeDestination.lat]).addTo(map)
        }
        setMapUpdatedAt(new Date())
        syncWorldRegion(initial)
      })
      map.on('style.load', () => {
        installMapOverlays(map)
        Object.entries(layers).forEach(([kind, visible]) => {
          if (kind !== 'traffic') setFeatureVisibility(map, kind, visible)
        })
        if (map.getLayer('revery-traffic-layer')) {
          map.setLayoutProperty('revery-traffic-layer', 'visibility', layers.traffic && TRAFFIC_TILE_URL ? 'visible' : 'none')
        }
        const activeRoute = useGameStore.getState().route
        if (activeRoute?.geometry && map.getSource('revery-route')) {
          map.getSource('revery-route').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: activeRoute.geometry }] })
        }
      })
      map.on('moveend', () => {
        setMapUpdatedAt(new Date())
        if (skipNextMoveSyncRef.current) {
          skipNextMoveSyncRef.current = false
          return
        }
        const center = map.getCenter()
        syncWorldRegion({ lat: center.lat, lng: center.lng })
      })
      map.on('click', async ({ lngLat }) => {
        const coords = { lat: lngLat.lat, lng: lngLat.lng }
        const label = await reverseGeocode(coords)
        chooseDestination({ ...coords, label: label || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` })
      })
      map.on('error', (event) => {
        if (event?.error) setMapError('Some map tiles or geographic features could not be loaded. Check your connection or try another map style.')
      })
      mapRef.current = map
    }).catch((error) => setMapError(error.message || 'MapLibre could not be loaded.'))
    return () => {
      disposed = true
      worldAbortRef.current?.abort()
      markerRef.current?.remove()
      destinationMarkerRef.current?.remove()
      mapRef.current?.remove()
      mapRef.current = null
    }
  // The map is created once per open session; style changes are handled by setStyle below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapOpen])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    map.setStyle(MAP_STYLES[mapStyleName])
  }, [mapStyleName])

  useEffect(() => {
    const map = mapRef.current
    const maplibregl = window.maplibregl
    if (!map || !maplibregl || !gpsReading) return
    if (!markerRef.current) {
      const node = document.createElement('div')
      node.className = 'mobility-user-marker'
      markerRef.current = new maplibregl.Marker({ element: node })
        .setLngLat([gpsReading.coords.lng, gpsReading.coords.lat]).addTo(map)
    } else markerRef.current.setLngLat([gpsReading.coords.lng, gpsReading.coords.lat])
  }, [gpsReading])

  useEffect(() => {
    const map = mapRef.current
    const maplibregl = window.maplibregl
    if (!map || !maplibregl) return
    destinationMarkerRef.current?.remove()
    destinationMarkerRef.current = null
    if (destination) {
      const node = document.createElement('div')
      node.className = 'mobility-destination-marker'
      destinationMarkerRef.current = new maplibregl.Marker({ element: node })
        .setLngLat([destination.lng, destination.lat]).addTo(map)
    }
  }, [destination])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !route?.geometry) return
    const updateRoute = () => {
      const source = map.getSource('revery-route')
      if (!source) return
      source.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: route.geometry }] })
      const bounds = new window.maplibregl.LngLatBounds()
      route.geometry.coordinates.forEach((coord) => bounds.extend(coord))
      skipNextMoveSyncRef.current = true
      map.fitBounds(bounds, { padding: 70, maxZoom: 17, pitch: 48, duration: 800 })
    }
    if (map.loaded()) updateRoute()
    else map.once('load', updateRoute)
  }, [route])

  useEffect(() => {
    if (query.trim().length < 3 || query === destination?.label) return undefined
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setSearching(true)
      try { setSuggestions(await searchLocations(query, controller.signal)) }
      catch { if (!controller.signal.aborted) setSuggestions([]) }
      finally { if (!controller.signal.aborted) setSearching(false) }
    }, 400)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [query, destination?.label])

  const toggleLayer = (kind) => {
    const next = !layers[kind]
    setLayers((current) => ({ ...current, [kind]: next }))
    const map = mapRef.current
    if (kind === 'traffic') {
      if (map?.getLayer('revery-traffic-layer')) map.setLayoutProperty('revery-traffic-layer', 'visibility', next ? 'visible' : 'none')
    } else setFeatureVisibility(map, kind, next)
  }

  const goToCurrentLocation = () => {
    if (!gpsReading) { requestLocation(); return }
    mapRef.current?.flyTo({ center: [gpsReading.coords.lng, gpsReading.coords.lat], zoom: 16, pitch: 48, duration: 800 })
    syncWorldRegion(gpsReading.coords)
  }

  const exploreVisibleRegion = async () => {
    const center = mapRef.current?.getCenter()
    if (!center) return
    const coords = { lat: center.lat, lng: center.lng }
    const label = await reverseGeocode(coords)
    const parts = (label || 'Selected region').split(',').map((part) => part.trim())
    setSelectedRegion({ label: parts[0], state: parts.length > 2 ? parts[1] : '', country: parts[parts.length - 1], ...coords })
    await syncWorldRegion(coords, { label })
  }

  const zoomBy = (amount) => {
    const map = mapRef.current
    if (map) map.zoomTo(Math.max(2, Math.min(20, map.getZoom() + amount)), { duration: 250 })
  }

  return (
    <AnimatePresence>
      {mapOpen && (
        <motion.aside className="mobility-drawer" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}>
          <header className="mobility-header">
            <div><span className="view-kicker">Mobility + world sync</span><h2>Real-world explorer</h2></div>
            <button className="icon-button panel-close" onClick={() => setMapOpen(false)} aria-label="Close map"><X size={18} /></button>
          </header>

          <div className="mobility-search">
            <Search size={16} />
            <input value={query} onChange={(event) => { setQuery(event.target.value); if (event.target.value.trim().length < 3) setSuggestions([]) }}
              placeholder="Search any city, region or place" aria-label="Search worldwide OpenStreetMap destinations" />
            {searching && <LoaderCircle className="spin" size={15} />}
            {suggestions.length > 0 && <div className="search-results">{suggestions.map((place) => (
              <button key={place.id} onClick={() => chooseDestination(place)}><MapPin size={14} />
                <span><strong>{place.label}</strong><small>{place.detail}</small></span></button>
            ))}</div>}
          </div>

          <div className="mobility-map-toolbar">
            <div className="region-chip"><Globe2 size={13} /><span>{selectedRegion?.label || (gpsReading ? 'Current region' : 'Explore the world')}</span>
              {selectedRegion?.country && <small>{selectedRegion.country}</small>}
              {regionLoading && <LoaderCircle className="spin" size={12} />}
            </div>
            <div className="map-toolbar-actions">
              <button className="map-utility" onClick={() => zoomBy(1)} title="Zoom in" aria-label="Zoom in"><Plus size={14} /></button>
              <button className="map-utility" onClick={() => zoomBy(-1)} title="Zoom out" aria-label="Zoom out"><Minus size={14} /></button>
              <button className="map-utility" onClick={exploreVisibleRegion} title="Load this map region into the 3D world"><Globe2 size={13} />Explore region</button>
              <button className="map-utility" onClick={goToCurrentLocation} title={hasGps ? 'Go to current GPS location' : 'Enable GPS'}><Crosshair size={14} />{hasGps ? 'My location' : 'GPS'}</button>
            </div>
          </div>

          <div ref={containerRef} className="mobility-map" />

          <div className="mobility-layer-panel">
            <div className="layer-heading"><Layers3 size={13} /> Map layers
              <select value={mapStyleName} onChange={(event) => setMapStyleName(event.target.value)} aria-label="Basemap style">
                {Object.keys(MAP_STYLES).map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div className="layer-toggles">
              <button className={layers.buildings ? 'active' : ''} onClick={() => toggleLayer('buildings')}>Buildings</button>
              <button className={layers.parks ? 'active' : ''} onClick={() => toggleLayer('parks')}>Parks</button>
              <button className={layers.parking ? 'active' : ''} onClick={() => toggleLayer('parking')}>Parking</button>
              <button className={layers.transit ? 'active' : ''} onClick={() => toggleLayer('transit')}>Transit + POIs</button>
              <button className={layers.traffic ? 'active' : ''} onClick={() => toggleLayer('traffic')} disabled={!TRAFFIC_TILE_URL}
                title={TRAFFIC_TILE_URL ? 'Toggle provider traffic tiles' : 'No live traffic provider configured'}>{TRAFFIC_TILE_URL ? 'Traffic' : 'Traffic unavailable'}</button>
            </div>
            <div className="map-data-status">
              <span>Map: OpenFreeMap · OpenStreetMap · static geographic data</span>
              <span>{mapUpdatedAt ? `View loaded ${mapUpdatedAt.toLocaleTimeString()}` : 'Loading map tiles…'}</span>
              <span>{TRAFFIC_TILE_URL ? `Traffic: ${TRAFFIC_ATTRIBUTION}${TRAFFIC_UPDATED_AT ? ` · updated ${TRAFFIC_UPDATED_AT}` : ' · provider timestamp not supplied'}` : 'Live traffic, incidents, closures and live transit: unavailable'}</span>
              <span>Transit / parking / bike-share POIs, where mapped: static OSM features, not live availability</span>
            </div>
          </div>

          <div className="mobility-map-footer">
            <div className="gps-detail">
              <span className={hasGps ? 'live-dot' : 'region-dot'} />
              <div><strong>{gpsReading ? (gpsStatus === 'tracking' ? 'GPS + 3D synced' : 'GPS available') : 'Remote region exploration'}</strong>
                <small>{gpsReading ? `${gpsReading.coords.lat.toFixed(5)}, ${gpsReading.coords.lng.toFixed(5)} · ±${Math.round(gpsReading.accuracyMeters)} m` : 'Pan or search anywhere worldwide'}</small></div>
            </div>
            <button className="map-utility" onClick={() => setMapOpen(false)} title="Return to the 3D world"><Globe2 size={13} /> 3D world</button>
            {trackingEnabled && <button className="map-utility danger" onClick={stopLocation}><Square size={13} /> Stop GPS</button>}
          </div>
          {gpsError && <div className="mobility-error"><AlertTriangle size={14} /> {gpsError}</div>}
          {regionError && <div className="mobility-error"><AlertTriangle size={14} /> {regionError}</div>}
          {mapError && <div className="mobility-error"><AlertTriangle size={14} /> {mapError}</div>}
          {routeStatus === 'loading' && <div className="route-banner"><LoaderCircle className="spin" size={14} /> Calculating a road route from your GPS location…</div>}
          {routeError && <div className="mobility-error"><AlertTriangle size={14} /> {routeError}</div>}
          {route && <div className="route-banner ready"><Navigation size={15} /><strong>{formatDistance(route.distanceMeters)}</strong><span>{formatDuration(route.durationSeconds)} · {route.provider}</span></div>}
          {route && !routePreviewAvailable && (
            <div className="journey-preview-card"><small>Long-distance route displayed on the real map. The 3D vehicle preview is limited to local routes within 5 km of the selected region.</small></div>
          )}
          {route && routePreviewAvailable && (
            <div className="journey-preview-card">
              <div><strong>3D journey preview</strong><small>Preview the vehicle animation along this real road route. This is a visual simulation, not a confirmed ride or live GPS trip; preview coins never enter your wallet.</small></div>
              <div className="journey-vehicle-picker" aria-label="Choose journey vehicle">
                <button className={journeyVehicleType === 'car' ? 'selected' : ''} onClick={() => setJourneyVehicleType('car')} disabled={journeyActive}><CarFront size={14} /> Car</button>
                <button className={journeyVehicleType === 'bike' ? 'selected' : ''} onClick={() => setJourneyVehicleType('bike')} disabled={journeyActive}><Bike size={14} /> Bike</button>
              </div>
              {journeyActive ? <button className="primary-action" onClick={stopJourney}><Square size={14} /> Stop journey</button> : (
                <div className="flex flex-wrap gap-2">
                  <button className="primary-action" onClick={() => startJourney(journeyVehicleType, 'demo')}><Navigation size={14} /> Animate demo ride</button>
                  <button className="primary-action" disabled={!trackingEnabled || !gpsAtRouteStart}
                    onClick={() => startJourney(journeyVehicleType, 'live')}
                    title={!trackingEnabled ? 'Enable GPS tracking first' : !gpsAtRouteStart ? 'Move within 100 m of the route start to begin live tracking' : 'Vehicle position will follow your device GPS'}>
                    <Crosshair size={14} /> Follow live GPS
                  </button>
                </div>
              )}
              {!journeyActive && <small className="journey-coin-note">Live mode uses your device GPS; it is not a remote driver feed.{!trackingEnabled ? ' Enable GPS to use it.' : !gpsAtRouteStart ? ' Be within 100 m of the route start.' : ''}</small>}
              {journeyActive && <><div className="journey-progress"><span style={{ width: `${Math.round(journeyProgress * 100)}%` }} /></div>
                <small className="journey-coin-note">{Math.round(journeyProgress * 100)}% complete · {journeyCheckpoints.length}/4 checkpoints reached</small></>}
              {journeyStatus === 'completed' && <div className="route-banner ready">Demo ride completed · all route checkpoints reached</div>}
              {journeyStatus === 'stopped' && <small className="journey-coin-note">Demo ride paused before reaching the destination.</small>}
              {journeyStatus === 'live-tracking' ? <small className="journey-coin-note">Live device GPS controls the vehicle position.</small>
                : <small className="journey-coin-note">{journeyCoins} preview coins collected · visual-only, never added to the wallet</small>}
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle, Bike, CarFront, Crosshair, LoaderCircle, MapPin, Navigation, Search, Square, X,
} from 'lucide-react'
import { distanceMeters, fetchRoadRoute, loadMapLibre, reverseGeocode, searchLocations } from '../../services/mobility'
import { useGameStore } from '../../store/gameStore'

const MAP_STYLE = import.meta.env.VITE_MAPLIBRE_STYLE_URL
  || 'https://tiles.openfreemap.org/styles/liberty'

function formatDistance(meters) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`
}

function formatDuration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export function MobilityMap() {
  const {
    mapOpen, setMapOpen, gpsReading, gpsStatus, gpsError, trackingEnabled,
    requestLocation, stopLocation, destination, setDestination,
    route, routeStatus, routeError, setRouteState,
    journeyActive, journeyProgress, journeyCoins, journeyVehicleType, journeyStatus, journeyCheckpoints, startJourney, stopJourney, setJourneyVehicleType,
  } = useGameStore()
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const destinationMarkerRef = useRef(null)
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [searching, setSearching] = useState(false)
  const [mapError, setMapError] = useState(null)
  const hasGps = Boolean(gpsReading)
  const routeStart = route?.geometry?.coordinates?.[0]
  const gpsAtRouteStart = Boolean(
    gpsReading
      && routeStart
      && distanceMeters(gpsReading.coords, { lat: routeStart[1], lng: routeStart[0] }) <= 100
  )

  const chooseDestination = useCallback(async (place) => {
    const currentReading = useGameStore.getState().gpsReading
    if (!currentReading) return
    setDestination(place)
    setQuery(place.label)
    setSuggestions([])
    setRouteState('loading')
    try {
      const nextRoute = await fetchRoadRoute(currentReading.coords, place)
      setRouteState('ready', nextRoute)
    } catch (error) {
      setRouteState('error', null, error.message)
    }
  }, [setDestination, setRouteState])

  useEffect(() => {
    if (!mapOpen || !hasGps || !containerRef.current || mapRef.current) return undefined
    const initialReading = useGameStore.getState().gpsReading
    if (!initialReading) return undefined
    let disposed = false
    loadMapLibre()
      .then((maplibregl) => {
        if (disposed || !containerRef.current) return
        const map = new maplibregl.Map({
          container: containerRef.current,
          style: MAP_STYLE,
          center: [initialReading.coords.lng, initialReading.coords.lat],
          zoom: 16,
          pitch: 48,
          bearing: -16,
          maxPitch: 70,
        })
        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right')
        map.on('load', () => {
          const style = map.getStyle()
          const vectorSource = Object.keys(style.sources || {}).find(
            (key) => style.sources[key]?.type === 'vector',
          )
          if (vectorSource && !map.getLayer('revery-buildings')) {
            try {
              const labelLayer = style.layers?.find(
                (layer) => layer.type === 'symbol' && layer.layout?.['text-field'],
              )?.id
              map.addLayer({
                id: 'revery-buildings',
                source: vectorSource,
                'source-layer': 'building',
                type: 'fill-extrusion',
                minzoom: 14,
                paint: {
                  'fill-extrusion-color': '#68806b',
                  'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 10],
                  'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
                  'fill-extrusion-opacity': 0.76,
                },
              }, labelLayer)
            } catch {
              // The selected style has no compatible building source layer.
            }
          }
          map.addSource('revery-route', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          })
          map.addLayer({
            id: 'revery-route-shadow',
            type: 'line',
            source: 'revery-route',
            paint: { 'line-color': '#173c29', 'line-width': 9, 'line-opacity': 0.72 },
          })
          map.addLayer({
            id: 'revery-route-line',
            type: 'line',
            source: 'revery-route',
            paint: { 'line-color': '#a9df72', 'line-width': 5 },
          })
        })
        map.on('click', async ({ lngLat }) => {
          const coords = { lat: lngLat.lat, lng: lngLat.lng }
          const label = await reverseGeocode(coords)
          chooseDestination({ ...coords, label: label || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` })
        })
        map.on('error', (event) => {
          if (event?.error) setMapError('The vector map style is temporarily unavailable.')
        })
        mapRef.current = map
      })
      .catch((error) => setMapError(error.message))

    return () => {
      disposed = true
      markerRef.current?.remove()
      destinationMarkerRef.current?.remove()
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [mapOpen, hasGps, chooseDestination])

  useEffect(() => {
    const map = mapRef.current
    const maplibregl = window.maplibregl
    if (!map || !maplibregl || !gpsReading) return
    if (!markerRef.current) {
      const node = document.createElement('div')
      node.className = 'mobility-user-marker'
      markerRef.current = new maplibregl.Marker({ element: node })
        .setLngLat([gpsReading.coords.lng, gpsReading.coords.lat])
        .addTo(map)
    } else {
      markerRef.current.setLngLat([gpsReading.coords.lng, gpsReading.coords.lat])
    }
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
        .setLngLat([destination.lng, destination.lat])
        .addTo(map)
    }
  }, [destination])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !route?.geometry) return
    const updateRoute = () => {
      const source = map.getSource('revery-route')
      if (!source) return
      source.setData({
        type: 'FeatureCollection',
        features: [{ type: 'Feature', properties: {}, geometry: route.geometry }],
      })
      const bounds = new window.maplibregl.LngLatBounds()
      route.geometry.coordinates.forEach((coord) => bounds.extend(coord))
      map.fitBounds(bounds, { padding: 70, maxZoom: 17, pitch: 48, duration: 800 })
    }
    if (map.loaded()) updateRoute()
    else map.once('load', updateRoute)
  }, [route])

  useEffect(() => {
    if (query.trim().length < 3 || query === destination?.label) {
      return undefined
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setSearching(true)
      try {
        setSuggestions(await searchLocations(query, controller.signal))
      } catch {
        setSuggestions([])
      } finally {
        setSearching(false)
      }
    }, 350)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query, destination?.label])

  return (
    <AnimatePresence>
      {mapOpen && (
        <motion.aside
          className="mobility-drawer"
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 30 }}
        >
          <header className="mobility-header">
            <div>
              <span className="view-kicker">Mobility + world sync</span>
              <h2>Real-world explorer</h2>
            </div>
            <button className="icon-button panel-close" onClick={() => setMapOpen(false)} aria-label="Close map">
              <X size={18} />
            </button>
          </header>

          {!gpsReading ? (
            <div className="mobility-empty">
              <Navigation size={28} />
              <h3>Use your real surroundings</h3>
              <p>Location is never simulated. Allow foreground GPS to load nearby OSM roads, parks and building footprints.</p>
              {gpsError && <div className="mobility-error"><AlertTriangle size={15} /> {gpsError}</div>}
              <button className="primary-action" onClick={requestLocation} disabled={gpsStatus === 'requesting'}>
                {gpsStatus === 'requesting' ? <LoaderCircle className="spin" size={16} /> : <Crosshair size={16} />}
                {gpsStatus === 'requesting' ? 'Waiting for permission' : 'Enable live location'}
              </button>
            </div>
          ) : (
            <>
              <div className="mobility-search">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(event) => {
                    const value = event.target.value
                    setQuery(value)
                    if (value.trim().length < 3) setSuggestions([])
                  }}
                  placeholder="Search a real destination"
                  aria-label="Search OpenStreetMap destinations"
                />
                {searching && <LoaderCircle className="spin" size={15} />}
                {suggestions.length > 0 && (
                  <div className="search-results">
                    {suggestions.map((place) => (
                      <button key={place.id} onClick={() => chooseDestination(place)}>
                        <MapPin size={14} />
                        <span><strong>{place.label}</strong><small>{place.detail}</small></span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div ref={containerRef} className="mobility-map" />
              <div className="mobility-map-footer">
                <div className="gps-detail">
                  <span className="live-dot" />
                  <div>
                    <strong>{gpsStatus === 'tracking' ? 'GPS + 3D synced' : 'GPS active'}</strong>
                    <small>
                      {gpsReading.coords.lat.toFixed(5)}, {gpsReading.coords.lng.toFixed(5)}
                      {' · '}±{Math.round(gpsReading.accuracyMeters)} m
                    </small>
                  </div>
                </div>
                <button className="map-utility" onClick={() => mapRef.current?.flyTo({
                  center: [gpsReading.coords.lng, gpsReading.coords.lat],
                  zoom: 17,
                  duration: 650,
                })}><Crosshair size={15} /> Recenter</button>
                {trackingEnabled && (
                  <button className="map-utility danger" onClick={stopLocation}><Square size={13} /> Stop</button>
                )}
              </div>
              {routeStatus === 'loading' && <div className="route-banner"><LoaderCircle className="spin" size={14} /> Calculating an OSRM road route…</div>}
              {routeError && <div className="mobility-error"><AlertTriangle size={14} /> {routeError}</div>}
              {route && (
                <div className="route-banner ready">
                  <Navigation size={15} />
                  <strong>{formatDistance(route.distanceMeters)}</strong>
                  <span>{formatDuration(route.durationSeconds)} · {route.provider}</span>
                </div>
              )}
              {route && (
                <div className="journey-preview-card">
                  <div><strong>3D journey preview</strong><small>Preview the vehicle animation along this real road route. This is a visual simulation, not a confirmed ride or live GPS trip; preview coins never enter your wallet.</small></div>
                  <div className="journey-vehicle-picker" aria-label="Choose journey vehicle">
                    <button className={journeyVehicleType === 'car' ? 'selected' : ''} onClick={() => setJourneyVehicleType('car')} disabled={journeyActive}><CarFront size={14} /> Car</button>
                    <button className={journeyVehicleType === 'bike' ? 'selected' : ''} onClick={() => setJourneyVehicleType('bike')} disabled={journeyActive}><Bike size={14} /> Bike</button>
                  </div>
                  {journeyActive ? (
                    <button className="primary-action" onClick={stopJourney}><Square size={14} /> Stop journey</button>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button className="primary-action" onClick={() => startJourney(journeyVehicleType, 'demo')}><Navigation size={14} /> Animate demo ride</button>
                      <button
                        className="primary-action"
                        disabled={!trackingEnabled || !gpsAtRouteStart}
                        onClick={() => startJourney(journeyVehicleType, 'live')}
                        title={!trackingEnabled ? 'Enable GPS tracking first' : !gpsAtRouteStart ? 'Move within 100 m of the route start to begin live tracking' : 'Vehicle position will follow your device GPS'}
                      >
                        <Crosshair size={14} /> Follow live GPS
                      </button>
                    </div>
                  )}
                  {!journeyActive && (
                    <small className="journey-coin-note">
                      Live mode moves the 3D vehicle from your device GPS; it is not a remote driver feed.
                      {!trackingEnabled ? ' Enable GPS to use it.' : !gpsAtRouteStart ? ' Be within 100 m of the route start.' : ''}
                    </small>
                  )}
                  {journeyActive && (
                    <>
                      <div className="journey-progress"><span style={{ width: `${Math.round(journeyProgress * 100)}%` }} /></div>
                      <small className="journey-coin-note">{Math.round(journeyProgress * 100)}% complete · {journeyCheckpoints.length}/4 checkpoints reached</small>
                    </>
                  )}
                  {journeyStatus === 'completed' && (
                    <div className="route-banner ready">Demo ride completed · all route checkpoints reached</div>
                  )}
                  {journeyStatus === 'stopped' && <small className="journey-coin-note">Demo ride paused before reaching the destination.</small>}
                  {journeyStatus === 'live-tracking'
                    ? <small className="journey-coin-note">Live device GPS controls the vehicle position. No driver GPS feed or ride booking is implied.</small>
                    : <small className="journey-coin-note">{journeyCoins} preview coins collected · visual-only, never added to the wallet</small>}
                </div>
              )}
              {mapError && <div className="mobility-error"><AlertTriangle size={14} /> {mapError}</div>}
            </>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

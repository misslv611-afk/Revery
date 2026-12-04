const NOMINATIM_BASE = (
  import.meta.env.VITE_NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org'
).replace(/\/+$/, '')
const OSRM_BASE = (
  import.meta.env.VITE_OSRM_BASE_URL || 'https://router.project-osrm.org'
).replace(/\/+$/, '')
const OSRM_PROFILE = import.meta.env.VITE_OSRM_PROFILE || 'driving'
const VALHALLA_BASE = (
  import.meta.env.VITE_VALHALLA_BASE_URL || 'https://valhalla1.openstreetmap.de/route'
).replace(/\/+$/, '')

const searchCache = new Map()
const routeCache = new Map()
let mapLibrePromise

export function isValidCoordinate(coord) {
  return Boolean(
    coord
      && Number.isFinite(coord.lat)
      && Number.isFinite(coord.lng)
      && coord.lat >= -90
      && coord.lat <= 90
      && coord.lng >= -180
      && coord.lng <= 180,
  )
}

export function distanceMeters(a, b) {
  const radius = 6371000
  const toRad = (value) => (value * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function geoToLocal(coord, origin, scale = 0.05) {
  if (!isValidCoordinate(coord) || !isValidCoordinate(origin)) return { x: 0, z: 0 }
  const metersPerLongitude = 111320 * Math.cos((origin.lat * Math.PI) / 180)
  return {
    x: (coord.lng - origin.lng) * metersPerLongitude * scale,
    z: -(coord.lat - origin.lat) * 111320 * scale,
  }
}

export async function searchLocations(query, signal) {
  const trimmed = query.trim()
  if (trimmed.length < 3) return []
  const key = trimmed.toLowerCase()
  if (searchCache.has(key)) return searchCache.get(key)

  const response = await fetch(`${NOMINATIM_BASE}/search?${new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
  })}`, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Location lookup failed (${response.status})`)

  const results = (await response.json())
    .map((row) => {
      const parts = row.display_name.split(',').map((part) => part.trim())
      return {
        id: String(row.place_id),
        label: parts.slice(0, 3).join(', '),
        detail: parts.slice(3).join(', '),
        lat: Number.parseFloat(row.lat),
        lng: Number.parseFloat(row.lon),
      }
    })
    .filter(isValidCoordinate)
  searchCache.set(key, results)
  return results
}

export async function reverseGeocode(coord, signal) {
  if (!isValidCoordinate(coord)) return null
  try {
    const response = await fetch(`${NOMINATIM_BASE}/reverse?${new URLSearchParams({
      lat: String(coord.lat),
      lon: String(coord.lng),
      format: 'jsonv2',
    })}`, { signal, headers: { Accept: 'application/json' } })
    if (!response.ok) return null
    const data = await response.json()
    return data.display_name
      ? data.display_name.split(',').slice(0, 3).map((part) => part.trim()).join(', ')
      : null
  } catch {
    return null
  }
}

function decodePolyline6(encoded) {
  let index = 0
  let lat = 0
  let lng = 0
  const coordinates = []
  while (index < encoded.length) {
    let result = 0
    let shift = 0
    let byte
    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20 && index < encoded.length)
    lat += (result & 1) ? ~(result >> 1) : (result >> 1)

    result = 0
    shift = 0
    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20 && index < encoded.length)
    lng += (result & 1) ? ~(result >> 1) : (result >> 1)
    coordinates.push([lng / 1e6, lat / 1e6])
  }
  return coordinates
}

export async function fetchRoadRoute(from, to, signal) {
  if (!isValidCoordinate(from) || !isValidCoordinate(to)) {
    throw new Error('Valid start and destination coordinates are required.')
  }
  const key = `walk:${from.lat.toFixed(5)},${from.lng.toFixed(5)};${to.lat.toFixed(5)},${to.lng.toFixed(5)}`
  if (routeCache.has(key)) return routeCache.get(key)

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 18000)
  const combinedSignal = signal && typeof AbortSignal.any === 'function'
    ? AbortSignal.any([signal, controller.signal])
    : controller.signal
  try {
    // Pedestrian routing follows mapped footpaths and walkable streets. Do not
    // silently substitute a driving route for a walking journey.
    const response = await fetch(VALHALLA_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      signal: combinedSignal,
      body: JSON.stringify({
        locations: [
          { lat: from.lat, lon: from.lng },
          { lat: to.lat, lon: to.lng },
        ],
        costing: 'pedestrian',
        units: 'kilometers',
        shape_format: 'polyline6',
        directions_options: { units: 'kilometers' },
      }),
    })
    if (!response.ok) throw new Error(`Pedestrian routing unavailable (${response.status})`)
    const data = await response.json()
    const leg = data.trip?.legs?.[0]
    if (!leg?.shape || !data.trip?.summary) {
      throw new Error(data.error || 'No walkable route was found for this destination.')
    }
    const route = {
      geometry: { type: 'LineString', coordinates: decodePolyline6(leg.shape) },
      distanceMeters: Number(data.trip.summary.length) * 1000,
      durationSeconds: Number(data.trip.summary.time),
      provider: 'Valhalla pedestrian · OpenStreetMap',
      travelMode: 'walking',
    }
    routeCache.set(key, route)
    return route
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error(`${error.message}. Try another destination or retry when the routing service is available.`)
  } finally {
    window.clearTimeout(timer)
  }
}

export function loadMapLibre() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl)
  if (mapLibrePromise) return mapLibrePromise
  mapLibrePromise = new Promise((resolve, reject) => {
    const stylesheet = document.createElement('link')
    stylesheet.rel = 'stylesheet'
    stylesheet.href = 'https://unpkg.com/maplibre-gl@5.1.0/dist/maplibre-gl.css'
    document.head.appendChild(stylesheet)

    const script = document.createElement('script')
    script.src = 'https://unpkg.com/maplibre-gl@5.1.0/dist/maplibre-gl.js'
    script.async = true
    script.onload = () => resolve(window.maplibregl)
    script.onerror = () => reject(new Error('MapLibre could not be loaded.'))
    document.head.appendChild(script)
  })
  return mapLibrePromise
}

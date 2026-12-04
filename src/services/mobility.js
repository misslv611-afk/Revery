const NOMINATIM_BASE = (
  import.meta.env.VITE_NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org'
).replace(/\/+$/, '')
const OSRM_BASE = (
  import.meta.env.VITE_OSRM_BASE_URL || 'https://router.project-osrm.org'
).replace(/\/+$/, '')
const OSRM_PROFILE = import.meta.env.VITE_OSRM_PROFILE || 'driving'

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
    namedetails: '1',
    limit: '8',
  })}`, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Location lookup failed (${response.status})`)

  const results = (await response.json())
    .map((row) => {
      const parts = row.display_name.split(',').map((part) => part.trim())
      const address = row.address || {}
      return {
        id: String(row.place_id),
        label: parts.slice(0, 3).join(', '),
        detail: parts.slice(3).join(', '),
        region: address.city || address.town || address.village || address.county || address.state || parts[0],
        state: address.state || '',
        country: address.country || parts[parts.length - 1] || '',
        lat: Number.parseFloat(row.lat),
        lng: Number.parseFloat(row.lon),
        zoom: ({ country: 5, state: 7, county: 9, city: 12, town: 13, village: 14, suburb: 14, neighbourhood: 15, street: 16 })[row.addresstype] || 13,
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
    if (!data.display_name) return null
    const address = data.address || {}
    const region = address.city || address.town || address.village || address.county || address.state
    return [region, address.state, address.country].filter((value, index, all) => value && all.indexOf(value) === index).join(', ')
      || data.display_name.split(',').slice(0, 3).map((part) => part.trim()).join(', ')
  } catch {
    return null
  }
}

export async function fetchRoadRoute(from, to, signal) {
  if (!isValidCoordinate(from) || !isValidCoordinate(to)) {
    throw new Error('Valid start and destination coordinates are required.')
  }
  const key = `${from.lat.toFixed(5)},${from.lng.toFixed(5)};${to.lat.toFixed(5)},${to.lng.toFixed(5)}`
  if (routeCache.has(key)) return routeCache.get(key)

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 12000)
  const combinedSignal = signal && typeof AbortSignal.any === 'function'
    ? AbortSignal.any([signal, controller.signal])
    : controller.signal
  try {
    const coordinates = `${from.lng},${from.lat};${to.lng},${to.lat}`
    const response = await fetch(
      `${OSRM_BASE}/route/v1/${OSRM_PROFILE}/${coordinates}?overview=full&geometries=geojson&steps=false`,
      { signal: combinedSignal },
    )
    if (!response.ok) throw new Error(`Routing request failed (${response.status})`)
    const data = await response.json()
    if (data.code !== 'Ok' || !data.routes?.length) {
      throw new Error(data.message || 'No supported road route was found.')
    }
    const route = {
      geometry: data.routes[0].geometry,
      distanceMeters: data.routes[0].distance,
      durationSeconds: data.routes[0].duration,
      provider: 'OSRM / OpenStreetMap',
    }
    routeCache.set(key, route)
    return route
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

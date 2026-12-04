const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]

function toLocalPoint(lat, lon, center) {
  const metersPerLon = 111320 * Math.cos((center.lat * Math.PI) / 180)
  return {
    x: (lon - center.lon) * metersPerLon * 0.05,
    z: -(lat - center.lat) * 111320 * 0.05,
  }
}

function getHeight(tags = {}) {
  const direct = Number.parseFloat(tags.height)
  if (Number.isFinite(direct)) return Math.min(4.8, Math.max(0.7, direct * 0.05))
  const levels = Number.parseFloat(tags['building:levels'])
  return Number.isFinite(levels) ? Math.min(4.5, Math.max(0.8, levels * 0.72)) : 1.4
}

export async function fetchNearbyWorld(latitude, longitude, signal) {
  const query = `
    [out:json][timeout:18];
    (
      way(around:320,${latitude},${longitude})["highway"];
      way(around:320,${latitude},${longitude})["building"];
      way(around:320,${latitude},${longitude})["leisure"="park"];
      way(around:320,${latitude},${longitude})["leisure"="garden"];
      way(around:320,${latitude},${longitude})["landuse"~"grass|forest|recreation_ground"];
      way(around:320,${latitude},${longitude})["natural"="water"];
      way(around:320,${latitude},${longitude})["waterway"="riverbank"];
      node(around:320,${latitude},${longitude})["tourism"];
      node(around:320,${latitude},${longitude})["historic"];
      node(around:320,${latitude},${longitude})["amenity"~"place_of_worship|library|community_centre"];
    );
    (._;>;);
    out body;
  `
  let payload = null
  let lastError = null
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams({ data: query }),
        signal,
      })
      if (!response.ok) throw new Error(`OpenStreetMap request failed (${response.status})`)
      payload = await response.json()
      break
    } catch (error) {
      if (error.name === 'AbortError') throw error
      lastError = error
    }
  }
  if (!payload) throw new Error(lastError?.message || 'Nearby OpenStreetMap data is temporarily unavailable.')
  const nodes = new Map(
    payload.elements
      .filter((element) => element.type === 'node')
      .map((element) => [element.id, element]),
  )
  const center = { lat: latitude, lon: longitude }
  const roads = []
  const buildings = []
  const parks = []
  const waters = []
  const pointsOfInterest = []

  payload.elements
    .filter((element) => element.type === 'way' && element.nodes)
    .forEach((way) => {
      const points = way.nodes
        .map((id) => nodes.get(id))
        .filter(Boolean)
        .map((node) => toLocalPoint(node.lat, node.lon, center))
        .filter((point) => Math.abs(point.x) < 18 && Math.abs(point.z) < 18)

      if (points.length < 2) return
      if (way.tags?.highway && roads.length < 34) {
        roads.push({ id: way.id, points, kind: way.tags.highway })
      }
      if (way.tags?.building && buildings.length < 55) {
        const xs = points.map((point) => point.x)
        const zs = points.map((point) => point.z)
        const minX = Math.min(...xs)
        const maxX = Math.max(...xs)
        const minZ = Math.min(...zs)
        const maxZ = Math.max(...zs)
        buildings.push({
          id: way.id,
          x: (minX + maxX) / 2,
          z: (minZ + maxZ) / 2,
          width: Math.max(0.35, maxX - minX),
          depth: Math.max(0.35, maxZ - minZ),
          height: getHeight(way.tags),
          points,
        })
      }
      if (
        (way.tags?.leisure === 'park'
          || way.tags?.leisure === 'garden'
          || ['grass', 'forest', 'recreation_ground'].includes(way.tags?.landuse))
        && parks.length < 10
      ) {
        const x = points.reduce((sum, point) => sum + point.x, 0) / points.length
        const z = points.reduce((sum, point) => sum + point.z, 0) / points.length
        parks.push({ id: way.id, x, z })
      }
      if (
        (way.tags?.natural === 'water' || way.tags?.waterway === 'riverbank')
        && waters.length < 8
      ) {
        waters.push({ id: way.id, points })
      }
    })

  payload.elements
    .filter((element) => (
      element.type === 'node'
      && element.tags
      && (element.tags.name || element.tags['name:en'])
      && (element.tags.tourism || element.tags.historic || element.tags.amenity)
    ))
    .slice(0, 12)
    .forEach((node) => {
      const position = toLocalPoint(node.lat, node.lon, center)
      if (Math.abs(position.x) < 18 && Math.abs(position.z) < 18) {
        pointsOfInterest.push({
          id: node.id,
          name: node.tags.name || node.tags['name:en'],
          category: node.tags.tourism || node.tags.historic || node.tags.amenity,
          latitude: node.lat,
          longitude: node.lon,
          ...position,
        })
      }
    })

  return { roads, buildings, parks, waters, pointsOfInterest }
}

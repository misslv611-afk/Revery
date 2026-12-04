import { useEffect, useRef } from 'react'
import { useGameStore } from '../store/gameStore'
import { fetchNearbyWorld } from '../services/osmWorld'
import { distanceMeters, reverseGeocode } from '../services/mobility'

export function useMobilityController() {
  const trackingEnabled = useGameStore((state) => state.trackingEnabled)
  const setGpsReading = useGameStore((state) => state.setGpsReading)
  const setGpsState = useGameStore((state) => state.setGpsState)
  const setWorldData = useGameStore((state) => state.setWorldData)
  const lastWorldOrigin = useRef(null)

  useEffect(() => {
    if (!trackingEnabled) return undefined
    if (!navigator.geolocation) {
      setGpsState('unsupported', 'Geolocation is not supported', 'This browser cannot provide GPS data.')
      return undefined
    }

    let active = true
    let worldController
    setGpsState('requesting', 'Waiting for GPS permission', null)

    const loadNearbyWorld = async (reading) => {
      if (!useGameStore.getState().worldFollowGps) return
      const origin = reading.coords
      if (
        lastWorldOrigin.current
        && distanceMeters(lastWorldOrigin.current, origin) < 120
      ) return

      worldController?.abort()
      worldController = new AbortController()
      setGpsState('loading-map', 'Loading nearby geography', null)
      try {
        const [world, label] = await Promise.all([
          fetchNearbyWorld(origin.lat, origin.lng, worldController.signal),
          reverseGeocode(origin, worldController.signal),
        ])
        if (!active) return
        lastWorldOrigin.current = origin
        setWorldData(world, origin)
        setGpsState(
          'tracking',
          label || `${origin.lat.toFixed(5)}, ${origin.lng.toFixed(5)}`,
          null,
          {
            roads: world.roads.length,
            buildings: world.buildings.length,
            parks: world.parks.length,
            waters: world.waters.length,
            pointsOfInterest: world.pointsOfInterest.length,
          },
        )
      } catch (error) {
        if (error.name !== 'AbortError' && active) {
          setGpsState('map-error', 'GPS active · geography unavailable', error.message)
        }
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (!active) return
        const reading = {
          coords: { lat: position.coords.latitude, lng: position.coords.longitude },
          accuracyMeters: position.coords.accuracy,
          headingDeg: position.coords.heading,
          speedMps: position.coords.speed,
          timestamp: position.timestamp,
        }
        setGpsReading(reading)
        loadNearbyWorld(reading)
      },
      (error) => {
        if (!active) return
        const denied = error.code === error.PERMISSION_DENIED
        setGpsState(
          denied ? 'denied' : 'error',
          denied ? 'Location permission denied' : 'Unable to determine location',
          denied
            ? 'Enable location access in your browser to load your real surroundings.'
            : error.message,
        )
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 },
    )

    return () => {
      active = false
      worldController?.abort()
      navigator.geolocation.clearWatch(watchId)
    }
  }, [trackingEnabled, setGpsReading, setGpsState, setWorldData])
}

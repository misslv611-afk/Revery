import { useCallback, useEffect, useRef, useState } from 'react';
import type { Coordinates, GeoJsonLineString } from '../../rides/types';
import { analyzePointOnRoute } from '../../rides/utils/geo';

export type GpsTrackingStatus =
  | 'idle'
  | 'requesting'
  | 'tracking'
  | 'stopped'
  | 'denied'
  | 'unsupported'
  | 'error';

export interface GpsReading {
  coords: Coordinates;
  accuracyMeters: number;
  headingDeg: number | null;
  speedMps: number | null;
  timestamp: number;
}

export interface RouteProgressInfo {
  progressPercent: number;
  remainingDistanceKm: number;
  totalRouteKm: number;
  distanceOffRouteKm: number;
}

export interface UseGpsTrackingResult {
  status: GpsTrackingStatus;
  reading: GpsReading | null;
  errorMessage: string | null;
  routeProgress: RouteProgressInfo | null;
  startTracking: () => void;
  stopTracking: () => void;
}

/**
 * Foreground browser GPS tracking using navigator.geolocation.watchPosition.
 * Never simulates or fabricates coordinates.
 */
export function useGpsTracking(
  activeRoute: GeoJsonLineString | null,
  onLocationUpdate?: (reading: GpsReading) => void
): UseGpsTrackingResult {
  const [status, setStatus] = useState<GpsTrackingStatus>(() =>
    typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'idle' : 'unsupported'
  );
  const [reading, setReading] = useState<GpsReading | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    typeof navigator !== 'undefined' && 'geolocation' in navigator
      ? null
      : 'Live tracking is unavailable: this browser does not support Geolocation.'
  );

  const watchIdRef = useRef<number | null>(null);
  const onUpdateRef = useRef(onLocationUpdate);
  onUpdateRef.current = onLocationUpdate;

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setStatus((prev) =>
      prev === 'tracking' || prev === 'requesting' ? 'stopped' : prev
    );
  }, []);

  const startTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unsupported');
      setErrorMessage('Live tracking is unavailable: browser Geolocation API is not supported.');
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setStatus('requesting');
    setErrorMessage(null);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const nextReading: GpsReading = {
          coords: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
          accuracyMeters: position.coords.accuracy,
          headingDeg: position.coords.heading,
          speedMps: position.coords.speed,
          timestamp: position.timestamp,
        };
        setReading(nextReading);
        setStatus('tracking');
        setErrorMessage(null);
        onUpdateRef.current?.(nextReading);
      },
      (geoError) => {
        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setStatus('denied');
          setErrorMessage(
            'Live tracking is unavailable: location permission was denied. Enable browser location access to track your ride.'
          );
        } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
          setStatus('error');
          setErrorMessage(
            'Live tracking is unavailable: device GPS position could not be determined.'
          );
        } else if (geoError.code === geoError.TIMEOUT) {
          setStatus('error');
          setErrorMessage(
            'Live tracking timed out while waiting for a GPS fix. Try again in an open area.'
          );
        } else {
          setStatus('error');
          setErrorMessage(
            geoError.message || 'Live tracking is unavailable due to a geolocation error.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000,
      }
    );
  }, []);

  useEffect(() => {
    return () => {
      if (
        watchIdRef.current !== null &&
        typeof navigator !== 'undefined' &&
        'geolocation' in navigator
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  let routeProgress: RouteProgressInfo | null = null;
  if (reading && activeRoute) {
    const analysis = analyzePointOnRoute(reading.coords, activeRoute);
    if (analysis) {
      routeProgress = {
        progressPercent: Math.round(analysis.progressRatio * 100),
        remainingDistanceKm: analysis.remainingDistanceKm,
        totalRouteKm: analysis.totalRouteKm,
        distanceOffRouteKm: analysis.minDistanceKm,
      };
    }
  }

  return {
    status,
    reading,
    errorMessage,
    routeProgress,
    startTracking,
    stopTracking,
  };
}

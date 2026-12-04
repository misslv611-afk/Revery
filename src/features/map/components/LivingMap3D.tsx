import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Layers, Compass, Crosshair, Route, Clock, MapPin } from 'lucide-react';
import type { Coordinates, GeoJsonLineString, PlaceLocation } from '../../rides/types';
import { formatDistance, formatDuration } from '../../rides/utils/geo';
import { VERIFIED_LANDMARKS, type MapLandmark } from '../services/landmarksService';

const DEFAULT_STYLE_URL =
  import.meta.env.VITE_MAPLIBRE_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty';

const OSM_RASTER_FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export interface LivingMap3DProps {
  pickup?: PlaceLocation | null;
  destination?: PlaceLocation | null;
  routeGeometry?: GeoJsonLineString | null;
  secondaryRouteGeometry?: GeoJsonLineString | null;
  distanceMeters?: number | null;
  durationSeconds?: number | null;
  driverLocation?: Coordinates | null;
  passengerLocation?: Coordinates | null;
  userGpsLocation?: Coordinates | null;
  landmarks?: MapLandmark[];
  selectionMode?: 'pickup' | 'destination' | null;
  onMapPick?: (coords: Coordinates) => void;
  routeLoading?: boolean;
  routeError?: string | null;
  heightClassName?: string;
  recenterTrigger?: number;
}

function createPinElement(
  label: string,
  bgColor: string,
  ringColor: string,
  pulse = false
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col items-center pointer-events-auto';

  const badge = document.createElement('div');
  badge.style.background = bgColor;
  badge.style.boxShadow = `0 0 0 3px ${ringColor}, 0 6px 16px rgba(0,0,0,0.45)`;
  badge.className = `flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[11px] font-bold text-slate-950 ${
    pulse ? 'animate-pulse' : ''
  }`;
  badge.textContent = label;
  wrapper.appendChild(badge);
  return wrapper;
}

export function LivingMap3D({
  pickup,
  destination,
  routeGeometry,
  secondaryRouteGeometry,
  distanceMeters,
  durationSeconds,
  driverLocation,
  passengerLocation,
  userGpsLocation,
  landmarks = VERIFIED_LANDMARKS,
  selectionMode = null,
  onMapPick,
  routeLoading = false,
  routeError = null,
  heightClassName = 'h-[420px] lg:h-[540px]',
  recenterTrigger = 0,
}: LivingMap3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const landmarkMarkersRef = useRef<maplibregl.Marker[]>([]);
  const selectionModeRef = useRef(selectionMode);
  const onMapPickRef = useRef(onMapPick);

  selectionModeRef.current = selectionMode;
  onMapPickRef.current = onMapPick;

  const [mapReady, setMapReady] = useState(false);
  const [is3D, setIs3D] = useState(true);
  const [has3DBuildings, setHas3DBuildings] = useState(false);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [styleFallbackNotice, setStyleFallbackNotice] = useState<string | null>(null);

  const ensureRouteAndBuildings = (map: maplibregl.Map) => {
    // 1. Add real 3D building extrusions when OpenMapTiles building source exists
    const style = map.getStyle();
    const sources = style?.sources ?? {};
    const vectorSourceKey = Object.keys(sources).find((key) => {
      const src = sources[key];
      return src && src.type === 'vector';
    });

    if (vectorSourceKey) {
      // Remove flat building layers if present or layer above them
      if (!map.getLayer('revery-3d-buildings')) {
        const layers = style.layers ?? [];
        const labelLayerId = layers.find(
          (l) => l.type === 'symbol' && (l.layout as Record<string, unknown> | undefined)?.['text-field']
        )?.id;

        try {
          map.addLayer(
            {
              id: 'revery-3d-buildings',
              source: vectorSourceKey,
              'source-layer': 'building',
              type: 'fill-extrusion',
              minzoom: 14,
              paint: {
                'fill-extrusion-color': [
                  'interpolate',
                  ['linear'],
                  ['coalesce', ['get', 'render_height'], ['get', 'height'], 12],
                  0,
                  '#1e293b',
                  30,
                  '#0f766e',
                  80,
                  '#10b981',
                ],
                'fill-extrusion-height': [
                  'coalesce',
                  ['get', 'render_height'],
                  ['get', 'height'],
                  12,
                ],
                'fill-extrusion-base': [
                  'coalesce',
                  ['get', 'render_min_height'],
                  ['get', 'min_height'],
                  0,
                ],
                'fill-extrusion-opacity': 0.78,
              },
            },
            labelLayerId
          );
          setHas3DBuildings(true);
        } catch {
          setHas3DBuildings(false);
        }
      } else {
        setHas3DBuildings(true);
      }
    } else {
      setHas3DBuildings(false);
    }

    // 2. Add primary & secondary GeoJSON route sources/layers
    if (!map.getSource('revery-secondary-route')) {
      map.addSource('revery-secondary-route', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'revery-secondary-route-line',
        type: 'line',
        source: 'revery-secondary-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#38bdf8',
          'line-width': 4,
          'line-dasharray': [2, 2],
          'line-opacity': 0.85,
        },
      });
    }

    if (!map.getSource('revery-primary-route')) {
      map.addSource('revery-primary-route', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'revery-primary-route-casing',
        type: 'line',
        source: 'revery-primary-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#064e3b',
          'line-width': 9,
          'line-opacity': 0.75,
        },
      });
      map.addLayer({
        id: 'revery-primary-route-line',
        type: 'line',
        source: 'revery-primary-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#10b981',
          'line-width': 5,
          'line-opacity': 0.96,
        },
      });
    }
  };

  // Initialize MapLibre GL JS instance
  useEffect(() => {
    if (!containerRef.current) return;

    const initialCenter: [number, number] = pickup
      ? [pickup.lng, pickup.lat]
      : [77.5946, 12.9716];

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DEFAULT_STYLE_URL,
      center: initialCenter,
      zoom: 13.4,
      pitch: 52,
      bearing: -18,
      maxPitch: 75,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

    let fallbackApplied = false;

    map.on('style.load', () => {
      ensureRouteAndBuildings(map);
      setMapReady(true);
    });

    map.on('error', () => {
      if (!fallbackApplied && !map.isStyleLoaded()) {
        fallbackApplied = true;
        setStyleFallbackNotice(
          'Vector 3D building style unreachable; using OpenStreetMap raster tiles.'
        );
        map.setStyle(OSM_RASTER_FALLBACK_STYLE);
      }
    });

    map.on('click', (e) => {
      if (selectionModeRef.current && onMapPickRef.current) {
        onMapPickRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      }
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      landmarkMarkersRef.current.forEach((m) => m.remove());
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Update cursor when click-selection mode is active
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = selectionMode ? 'crosshair' : '';
  }, [selectionMode]);

  // Update route GeoJSON layers & fit bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const primarySrc = map.getSource('revery-primary-route') as maplibregl.GeoJSONSource | undefined;
    if (primarySrc) {
      primarySrc.setData(
        routeGeometry
          ? {
              type: 'FeatureCollection',
              features: [{ type: 'Feature', properties: {}, geometry: routeGeometry }],
            }
          : { type: 'FeatureCollection', features: [] }
      );
    }

    const secondarySrc = map.getSource('revery-secondary-route') as
      | maplibregl.GeoJSONSource
      | undefined;
    if (secondarySrc) {
      secondarySrc.setData(
        secondaryRouteGeometry
          ? {
              type: 'FeatureCollection',
              features: [{ type: 'Feature', properties: {}, geometry: secondaryRouteGeometry }],
            }
          : { type: 'FeatureCollection', features: [] }
      );
    }

    // Fit map smoothly to visible coordinates
    const bounds = new maplibregl.LngLatBounds();
    let pointCount = 0;

    if (routeGeometry?.coordinates.length) {
      for (const c of routeGeometry.coordinates) {
        bounds.extend(c as [number, number]);
        pointCount++;
      }
    }
    if (pickup) {
      bounds.extend([pickup.lng, pickup.lat]);
      pointCount++;
    }
    if (destination) {
      bounds.extend([destination.lng, destination.lat]);
      pointCount++;
    }

    if (pointCount >= 2) {
      map.fitBounds(bounds, {
        padding: { top: 64, bottom: 64, left: 48, right: 48 },
        pitch: is3D ? 52 : 0,
        duration: 850,
        maxZoom: 15.5,
      });
    } else if (pickup) {
      map.flyTo({ center: [pickup.lng, pickup.lat], zoom: 14, duration: 700 });
    } else if (destination) {
      map.flyTo({ center: [destination.lng, destination.lat], zoom: 14, duration: 700 });
    }
  }, [mapReady, routeGeometry, secondaryRouteGeometry, pickup, destination, recenterTrigger]);

  // Update dynamic entity markers (pickup, destination, driver, passenger, live GPS)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (pickup) {
      const el = createPinElement('Pickup', '#10b981', 'rgba(16,185,129,0.35)');
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([pickup.lng, pickup.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 20 }).setHTML(
            `<div class="text-xs"><strong class="text-emerald-300">Pickup</strong><br/>${pickup.label}</div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    }

    if (destination) {
      const el = createPinElement('Drop', '#f59e0b', 'rgba(245,158,11,0.35)');
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([destination.lng, destination.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 20 }).setHTML(
            `<div class="text-xs"><strong class="text-amber-300">Destination</strong><br/>${destination.label}</div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    }

    if (driverLocation) {
      const el = createPinElement('Driver', '#2dd4bf', 'rgba(45,212,191,0.4)');
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([driverLocation.lng, driverLocation.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 20 }).setHTML(
            `<div class="text-xs"><strong>Driver Location</strong><br/>${driverLocation.lat.toFixed(5)}, ${driverLocation.lng.toFixed(5)}</div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    }

    if (passengerLocation) {
      const el = createPinElement('Rider', '#a78bfa', 'rgba(167,139,250,0.4)');
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([passengerLocation.lng, passengerLocation.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 20 }).setHTML(
            `<div class="text-xs"><strong>Passenger Location</strong><br/>${passengerLocation.lat.toFixed(5)}, ${passengerLocation.lng.toFixed(5)}</div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    }

    if (userGpsLocation) {
      const el = createPinElement('You (GPS)', '#38bdf8', 'rgba(56,189,248,0.45)', true);
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([userGpsLocation.lng, userGpsLocation.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 20 }).setHTML(
            `<div class="text-xs"><strong class="text-sky-300">Live Device GPS</strong><br/>${userGpsLocation.lat.toFixed(6)}, ${userGpsLocation.lng.toFixed(6)}</div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [pickup, destination, driverLocation, passengerLocation, userGpsLocation]);

  // Render verified real-world landmarks
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    landmarkMarkersRef.current.forEach((m) => m.remove());
    landmarkMarkersRef.current = [];

    if (!showLandmarks) return;

    for (const lm of landmarks) {
      const el = document.createElement('div');
      el.className =
        'rounded-md border border-slate-600/80 bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-200 shadow-md cursor-pointer hover:border-emerald-400';
      el.textContent = lm.name;
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([lm.coords.lng, lm.coords.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 16 }).setHTML(
            `<div class="text-xs"><strong class="text-teal-300">${lm.name}</strong><br/><span class="text-slate-300">${lm.description}</span></div>`
          )
        )
        .addTo(map);
      landmarkMarkersRef.current.push(marker);
    }
  }, [landmarks, showLandmarks]);

  const toggle3D = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3D;
    setIs3D(next);
    map.easeTo({
      pitch: next ? 52 : 0,
      bearing: next ? -18 : 0,
      duration: 600,
    });
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (userGpsLocation) {
      map.flyTo({
        center: [userGpsLocation.lng, userGpsLocation.lat],
        zoom: 15.2,
        pitch: is3D ? 55 : 0,
        duration: 800,
      });
      return;
    }
    if (routeGeometry?.coordinates.length) {
      const bounds = new maplibregl.LngLatBounds();
      routeGeometry.coordinates.forEach((c) => bounds.extend(c as [number, number]));
      map.fitBounds(bounds, { padding: 56, pitch: is3D ? 52 : 0, duration: 800 });
      return;
    }
    if (pickup) {
      map.flyTo({ center: [pickup.lng, pickup.lat], zoom: 14, duration: 700 });
      return;
    }
    map.flyTo({ center: [77.5946, 12.9716], zoom: 13.2, pitch: is3D ? 52 : 0, duration: 700 });
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      <div ref={containerRef} className={`w-full ${heightClassName}`} />

      {/* Top-Left Status & Selection Banner */}
      <div className="pointer-events-none absolute left-3 top-3 flex max-w-[75%] flex-col gap-2">
        <div className="revery-glass pointer-events-auto inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="font-semibold text-white">3D Living Map</span>
          <span className="text-slate-400">
            {has3DBuildings ? '• Real OSM Buildings' : '• OSM Map Layer'}
          </span>
        </div>

        {selectionMode && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-950/90 px-3 py-2 text-xs font-medium text-emerald-200 shadow-lg">
            <MapPin className="h-4 w-4 text-emerald-400" />
            <span>
              Click anywhere on the map to set{' '}
              <strong className="uppercase">{selectionMode}</strong>
            </span>
          </div>
        )}

        {routeLoading && (
          <div className="revery-glass pointer-events-auto flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs text-teal-200">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-teal-400 border-t-transparent" />
            Calculating road route...
          </div>
        )}

        {routeError && (
          <div className="pointer-events-auto rounded-xl border border-rose-500/40 bg-rose-950/90 px-3 py-2 text-xs text-rose-200">
            {routeError}
          </div>
        )}

        {styleFallbackNotice && (
          <div className="pointer-events-auto rounded-xl border border-amber-500/30 bg-amber-950/85 px-3 py-1.5 text-[11px] text-amber-200">
            {styleFallbackNotice}
          </div>
        )}
      </div>

      {/* Bottom-Left Route Metrics & Map Controls */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-14 flex flex-wrap items-end justify-between gap-2">
        {distanceMeters != null && durationSeconds != null ? (
          <div className="revery-glass pointer-events-auto flex items-center gap-4 rounded-xl px-3.5 py-2 text-xs">
            <div className="flex items-center gap-1.5">
              <Route className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-semibold text-white">{formatDistance(distanceMeters)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-teal-400" />
              <span className="font-semibold text-white">{formatDuration(durationSeconds)}</span>
            </div>
          </div>
        ) : (
          <div />
        )}

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={toggle3D}
            className={`revery-glass flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              is3D ? 'border-emerald-500/50 text-emerald-300' : 'text-slate-300 hover:text-white'
            }`}
            title="Toggle 3D tilt perspective"
          >
            <Compass className="h-3.5 w-3.5" />
            {is3D ? '3D Tilt On' : '2D Top'}
          </button>
          <button
            type="button"
            onClick={() => setShowLandmarks((v) => !v)}
            className={`revery-glass flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              showLandmarks
                ? 'border-teal-500/50 text-teal-300'
                : 'text-slate-300 hover:text-white'
            }`}
            title="Toggle verified landmarks"
          >
            <Layers className="h-3.5 w-3.5" />
            Landmarks
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            className="revery-glass flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
            title="Recenter map"
          >
            <Crosshair className="h-3.5 w-3.5 text-emerald-400" />
            Recenter
          </button>
        </div>
      </div>
    </div>
  );
}

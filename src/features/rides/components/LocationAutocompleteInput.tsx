import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2, X, Locate } from 'lucide-react';
import type { PlaceLocation } from '../types';
import { searchLocations, type GeocodeSuggestion } from '../../map/services/geocodingService';

interface LocationAutocompleteInputProps {
  label: string;
  placeholder: string;
  value: PlaceLocation | null;
  onChange: (place: PlaceLocation | null) => void;
  onPickOnMap?: () => void;
  isPickingOnMap?: boolean;
  accentColor?: 'emerald' | 'amber';
}

export function LocationAutocompleteInput({
  label,
  placeholder,
  value,
  onChange,
  onPickOnMap,
  isPickingOnMap = false,
  accentColor = 'emerald',
}: LocationAutocompleteInputProps) {
  const [text, setText] = useState(value?.label ?? '');
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setText(value?.label ?? '');
  }, [value?.label]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!open || text.trim().length < 3 || value?.label === text) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setLookupError(null);
      try {
        const results = await searchLocations(text, controller.signal);
        setSuggestions(results);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setLookupError('Location autocomplete temporarily unavailable.');
        }
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [text, open, value?.label]);

  const dotClass = accentColor === 'emerald' ? 'bg-emerald-400' : 'bg-amber-400';

  return (
    <div ref={containerRef} className="relative">
      <div className="mb-1 flex items-center justify-between">
        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
          {label}
        </label>
        {onPickOnMap && (
          <button
            type="button"
            onClick={onPickOnMap}
            className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium transition ${
              isPickingOnMap
                ? 'bg-emerald-500 text-slate-950'
                : 'text-emerald-300 hover:bg-emerald-500/15'
            }`}
          >
            <Locate className="h-3 w-3" />
            {isPickingOnMap ? 'Click map...' : 'Pick on map'}
          </button>
        )}
      </div>

      <div className="relative flex items-center">
        <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={text}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            setOpen(true);
            if (value && next !== value.label) {
              onChange(null);
            }
          }}
          className="w-full rounded-xl border border-slate-700/90 bg-slate-900/90 py-2.5 pl-9 pr-9 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500"
        />
        {loading ? (
          <Loader2 className="absolute right-3 h-4 w-4 animate-spin text-emerald-400" />
        ) : text ? (
          <button
            type="button"
            onClick={() => {
              setText('');
              onChange(null);
              setSuggestions([]);
            }}
            aria-label={`Clear ${label}`}
            className="absolute right-2.5 rounded p-0.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {value && (
        <p className="mt-1 font-mono text-[10px] text-slate-400">
          Selected: {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
        </p>
      )}

      {lookupError && <p className="mt-1 text-[11px] text-amber-300">{lookupError}</p>}

      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 mt-1.5 max-h-60 w-full overflow-auto rounded-xl border border-slate-700 bg-slate-900/95 p-1 shadow-2xl backdrop-blur-md">
          {suggestions.map((item) => (
            <li key={item.placeId}>
              <button
                type="button"
                onClick={() => {
                  const chosen: PlaceLocation = {
                    label: item.label,
                    lat: item.lat,
                    lng: item.lng,
                  };
                  setText(chosen.label);
                  onChange(chosen);
                  setOpen(false);
                }}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-emerald-500/15"
              >
                <span className="text-xs font-semibold text-white">{item.label}</span>
                {item.subtitle && (
                  <span className="truncate text-[11px] text-slate-400">{item.subtitle}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

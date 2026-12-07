import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin, Navigation, Search } from 'lucide-react';
import { LUCKNOW_SHOP_COORDS, STORE_CONTACT } from '../data/catalog';
import type { LocationCoords } from '../types/atelier';

/*
 * Free location stack (no API key, no billing):
 *  - Map tiles ........ OpenStreetMap  (Leaflet)
 *  - Address search ... Photon by Komoot (OpenStreetMap data)
 *  - Pin -> address ... Nominatim (OpenStreetMap)
 * Please keep the "© OpenStreetMap contributors" attribution on the map.
 */

// Kept so existing imports (App.tsx) keep working. A plain link to Google Maps is free.
/** Fired by every "Visit our shop Lucknow" link; App scrolls to 03. Book a Visit with Shop Visit selected. */
export const VISIT_SHOP_EVENT = 'idrisian:visit-shop-lucknow';
export const requestShopVisit = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(VISIT_SHOP_EVENT));
};

export function buildGoogleMapsPinUrl(coords: LocationCoords): string {
  return `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
}

// No provider is needed any more; kept as a pass-through for App.tsx.
export const MapsRootProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => <>{children}</>;

// ---------------------------------------------------------------- map ----

interface PinSpec {
  position: LocationCoords;
  color: string;
  title?: string;
  popup?: string;
  draggable?: boolean;
  scale?: number;
  onDragEnd?: (coords: LocationCoords) => void;
}

const round = (n: number) => Number(n.toFixed(6));

const pinIcon = (color: string, scale = 1) =>
  L.divIcon({
    className: '',
    iconSize: [28 * scale, 38 * scale],
    iconAnchor: [14 * scale, 38 * scale],
    popupAnchor: [0, -34 * scale],
    html: `<svg width="${28 * scale}" height="${38 * scale}" viewBox="0 0 24 33" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 21 12 21s12-12 12-21C24 5.4 18.6 0 12 0z" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>
      <circle cx="12" cy="12" r="4.5" fill="#ffffff"/></svg>`,
  });

const OsmMap: React.FC<{
  center: LocationCoords;
  zoom: number;
  pins: PinSpec[];
  onMapClick?: (coords: LocationCoords) => void;
  className: string;
}> = ({ center, zoom, pins, onMapClick, className }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const clickRef = useRef(onMapClick);
  const pinsRef = useRef(pins);
  const firstCenter = useRef(true);
  clickRef.current = onMapClick;
  pinsRef.current = pins;

  useEffect(() => {
    if (!hostRef.current) return;
    const map = L.map(hostRef.current, { center: [center.lat, center.lng], zoom, scrollWheelZoom: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) =>
      clickRef.current?.({ lat: round(e.latlng.lat), lng: round(e.latlng.lng) })
    );
    mapRef.current = map;
    const t = window.setTimeout(() => map.invalidateSize(), 50);
    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (firstCenter.current) {
      firstCenter.current = false;
      return;
    }
    map.setView([center.lat, center.lng], Math.max(map.getZoom(), 15));
  }, [center.lat, center.lng]);

  const pinsKey = JSON.stringify(
    pins.map((p) => [p.position, p.color, p.title, p.popup, p.draggable, p.scale])
  );
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    pinsRef.current.forEach((spec, i) => {
      const marker = L.marker([spec.position.lat, spec.position.lng], {
        icon: pinIcon(spec.color, spec.scale),
        title: spec.title,
        draggable: !!spec.draggable,
      });
      if (spec.popup) marker.bindPopup(spec.popup);
      if (spec.draggable) {
        marker.on('dragend', () => {
          const ll = marker.getLatLng();
          pinsRef.current[i]?.onDragEnd?.({ lat: round(ll.lat), lng: round(ll.lng) });
        });
      }
      marker.addTo(layer);
    });
  }, [pinsKey]);

  return <div ref={hostRef} className={className} style={{ zIndex: 0 }} />;
};

// ------------------------------------------------------ free geocoding ----

interface PlaceSuggestion {
  label: string;
  coords: LocationCoords;
}

// Rough bounding box of India: minLon,minLat,maxLon,maxLat
const INDIA_BBOX = '68,6,98,36.5';

async function searchPlaces(query: string, signal: AbortSignal): Promise<PlaceSuggestion[]> {
  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en` +
    `&lat=${LUCKNOW_SHOP_COORDS.lat}&lon=${LUCKNOW_SHOP_COORDS.lng}&bbox=${INDIA_BBOX}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`search ${res.status}`);
  const data = (await res.json()) as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: Record<string, string | undefined>;
    }>;
  };
  const out: PlaceSuggestion[] = [];
  for (const f of data.features || []) {
    const c = f.geometry?.coordinates;
    const p = f.properties || {};
    if (!c) continue;
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const parts = [p.name, street, p.district || p.locality, p.city, p.state, p.postcode].filter(
      (v, i, arr): v is string => !!v && arr.indexOf(v) === i
    );
    if (!parts.length) continue;
    out.push({ label: parts.join(', '), coords: { lat: round(c[1]), lng: round(c[0]) } });
  }
  return out;
}

async function reverseGeocode(coords: LocationCoords): Promise<string> {
  const url =
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=en` +
    `&lat=${coords.lat}&lon=${coords.lng}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`reverse ${res.status}`);
  const data = (await res.json()) as { display_name?: string };
  return data.display_name || '';
}

function useAddressSearch(query: string) {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 3) {
      setSuggestions([]);
      setIsLoading(false);
      setError(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setError(false);
      try {
        setSuggestions(await searchPlaces(trimmed, controller.signal));
      } catch (e) {
        if ((e as Error).name !== 'AbortError') {
          setSuggestions([]);
          setError(true);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, 450);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [trimmed, retryCount]);

  const retry = useCallback(() => setRetryCount((c) => c + 1), []);
  const clear = useCallback(() => setSuggestions([]), []);
  return { suggestions, isLoading, error, retry, clear };
}

// ---------------------------------------------------------- component ----

interface LocationMapPickerProps {
  mode: 'home-picker' | 'shop-view';
  addressValue?: string;
  coordsValue?: LocationCoords;
  onLocationChange?: (address: string, coords?: LocationCoords) => void;
  label?: string;
  placeholder?: string;
  compact?: boolean;
  required?: boolean;
}

export const LocationMapPicker: React.FC<LocationMapPickerProps> = ({
  mode,
  addressValue = '',
  coordsValue,
  onLocationChange,
  label = 'Home Visit Address & Map Pin',
  placeholder = 'Search your street, colony, or landmark (or tap map below)...',
  compact = false,
  required = false,
}) => {
  const [searchText, setSearchText] = useState(addressValue);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [resolvingPin, setResolvingPin] = useState(false);
  const [geoStatus, setGeoStatus] = useState('');
  const [mapCenter, setMapCenter] = useState<LocationCoords>(coordsValue || LUCKNOW_SHOP_COORDS);

  useEffect(() => {
    setSearchText(addressValue);
  }, [addressValue]);

  useEffect(() => {
    if (coordsValue) setMapCenter(coordsValue);
  }, [coordsValue]);

  const { suggestions, isLoading, error, retry, clear } = useAddressSearch(
    mode === 'home-picker' && showSuggestions ? searchText : ''
  );

  const pinLocation = useCallback(
    async (coords: LocationCoords) => {
      setResolvingPin(true);
      setGeoStatus('');
      setMapCenter(coords);
      let resolved = '';
      try {
        resolved = await reverseGeocode(coords);
      } catch {
        /* fall back to coordinates below */
      }
      if (!resolved) {
        resolved = `Pinned Location (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`;
        setGeoStatus('Could not look up the street address for this pin. You can type it in the box above.');
      }
      setSearchText(resolved);
      onLocationChange?.(resolved, coords);
      setResolvingPin(false);
    },
    [onLocationChange]
  );

  const handleSelectSuggestion = (s: PlaceSuggestion) => {
    setShowSuggestions(false);
    clear();
    setSearchText(s.label);
    setMapCenter(s.coords);
    onLocationChange?.(s.label, s.coords);
  };

  const handleUseMyGps = () => {
    setGeoStatus('');
    if (!navigator.geolocation) {
      setGeoStatus('Location is not supported in this browser.');
      return;
    }
    setResolvingPin(true);
    setShowSuggestions(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void pinLocation({ lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) });
      },
      () => {
        setResolvingPin(false);
        setGeoStatus('Could not read your location. Allow location access, or tap the map / search your address.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const mapHeightClass = compact ? 'h-[190px]' : 'h-[245px]';
  const mapBox = `${mapHeightClass} w-full overflow-hidden rounded-lg border border-[#DCD6CC]`;

  if (mode === 'shop-view') {
    return (
      <div className="space-y-2.5 rounded-xl border border-[#DCD6CC] bg-white p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#141916]">
            <MapPin className="h-3.5 w-3.5 text-[#1B271F]" />
            <span>Idrisian Bros · Krishna Complex, Dandaiya Bazaar, Lucknow</span>
          </div>
          <a
 href="#appointments-desk"
 onClick={(e) => {
 e.preventDefault();
 e.stopPropagation();
 requestShopVisit();
 }}
 className="inline-flex items-center gap-1 font-semibold text-[#1B271F] hover:underline"
 >
            <span>Visit our shop Lucknow</span>
          </a>
        </div>
        <OsmMap
          className={mapBox}
          center={LUCKNOW_SHOP_COORDS}
          zoom={16}
          pins={[
            {
              position: LUCKNOW_SHOP_COORDS,
              color: '#1B271F',
              title: STORE_CONTACT.name,
              popup: '<b>Idrisian Bros</b><br/>Krishna Complex, Dandaiya Bazaar, Lucknow 226024',
            },
          ]}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-[#DCD6CC] bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[#141916]">{label}</label>
        <button
          type="button"
          onClick={handleUseMyGps}
          disabled={resolvingPin}
          className="inline-flex items-center gap-1 rounded-md border border-[#1B271F]/30 bg-[#F5F3F0] px-2.5 py-1 text-[11px] font-semibold text-[#1B271F] hover:bg-[#ECE8E2] disabled:opacity-60"
        >
          <Crosshair className="h-3 w-3" />
          <span>{resolvingPin ? 'Finding address...' : 'Use My Current Location'}</span>
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7075]" />
        <input
          type="text"
          required={required}
          value={searchText}
          onFocus={() => setShowSuggestions(true)}
          onChange={(e) => {
            const val = e.target.value;
            setSearchText(val);
            setShowSuggestions(true);
            onLocationChange?.(val, coordsValue);
          }}
          placeholder={placeholder}
          className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white pr-3 pl-9 text-xs text-[#141916] focus:border-[#1B271F] focus:outline-none"
        />

        {showSuggestions && suggestions.length > 0 && (
          <ul
            role="listbox"
            className="absolute z-[1000] mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-[#CEC7BA] bg-white py-1 shadow-lg"
          >
            {suggestions.map((s) => (
              <li key={`${s.label}-${s.coords.lat}-${s.coords.lng}`}>
                <button
                  type="button"
                  onClick={() => handleSelectSuggestion(s)}
                  className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-[#141916] hover:bg-[#F5F3F0]"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B271F]" />
                  <span>{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
          <span>Address suggestions unavailable right now — you can still type or tap the map.</span>
          <button type="button" onClick={retry} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {isLoading && <p className="text-[11px] text-[#59605A]">Searching addresses...</p>}

      <div className="space-y-1.5">
        <OsmMap
          className={mapBox}
          center={mapCenter}
          zoom={13}
          onMapClick={(picked) => {
            setShowSuggestions(false);
            void pinLocation(picked);
          }}
          pins={[
            {
              position: LUCKNOW_SHOP_COORDS,
              color: '#474D48',
              title: 'Idrisian Bros Shop (Dandaiya Bazaar)',
              popup: '<b>Idrisian Bros Shop</b><br/>Dandaiya Bazaar, Lucknow',
              scale: 0.85,
            },
            ...(coordsValue
              ? [
                  {
                    position: coordsValue,
                    color: '#1B271F',
                    title: 'Your pin (drag to adjust)',
                    draggable: true,
                    scale: 1.15,
                    onDragEnd: (moved: LocationCoords) => void pinLocation(moved),
                  },
                ]
              : []),
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#59605A]">
          <span>
            <Navigation className="mr-1 inline h-3 w-3 text-[#1B271F]" />
            Tap anywhere on the map (or drag the green pin) to mark your exact doorstep.
          </span>
          {coordsValue && (
            <a
              href={buildGoogleMapsPinUrl(coordsValue)}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#1B271F] hover:underline"
            >
              Open pinned location in Google Maps
            </a>
          )}
        </div>
      </div>

      {geoStatus && <p className="text-[11px] text-amber-700">{geoStatus}</p>}
    </div>
  );
};

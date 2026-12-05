import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Crosshair, ExternalLink, MapPin, Navigation, Search } from 'lucide-react';
import { LUCKNOW_SHOP_COORDS, STORE_CONTACT } from '../data/catalog';
import type { LocationCoords } from '../types/atelier';

export const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

export function buildGoogleMapsPinUrl(coords: LocationCoords): string {
  return `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
}

function dispatchQuotaWarningIfNeeded(errOrStatus: unknown) {
  const msg = String(errOrStatus || '').toLowerCase();
  if (
    msg.includes('overquota') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

function serializeLatLngVal(
  pt: google.maps.LatLng | google.maps.LatLngLiteral | null | undefined
): string {
  if (!pt) return '';
  const lat = typeof pt.lat === 'function' ? pt.lat() : pt.lat;
  const lng = typeof pt.lng === 'function' ? pt.lng() : pt.lng;
  return `${lat},${lng}`;
}

function serializeAutocompleteOptions(
  opts: Partial<google.maps.places.AutocompleteRequest>
): string {
  let biasKey = '';
  const b = opts.locationBias;
  if (b && typeof b === 'object' && 'center' in b && b.center) {
    biasKey = `c:${serializeLatLngVal(b.center)}:${b.radius}`;
  } else if (typeof b === 'string') {
    biasKey = b;
  }
  return [
    opts.language ?? '',
    opts.region ?? '',
    opts.includedRegionCodes?.join(',') ?? '',
    biasKey,
  ].join('|');
}

function useAutocompleteSuggestions(
  inputString: string,
  requestOptions: Partial<google.maps.places.AutocompleteRequest> = {}
) {
  const placesLib = useMapsLibrary('places');

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const requestOptionsRef = useRef(requestOptions);

  useEffect(() => {
    requestOptionsRef.current = requestOptions;
  });

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = inputString.trim();
  const optionsKey = serializeAutocompleteOptions(requestOptions);

  useEffect(() => {
    if (!placesLib) return;

    if (trimmed.length < 3) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${optionsKey}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const request: google.maps.places.AutocompleteRequest = {
        ...requestOptionsRef.current,
        input: trimmed,
        sessionToken: sessionTokenRef.current,
      };

      setIsLoading(true);
      setError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          const e = err instanceof Error ? err : new Error(String(err));
          setError(e);
          dispatchQuotaWarningIfNeeded(e.message);
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed, optionsKey, retryCount]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setError(null);
    setSuggestions([]);
    setIsLoading(false);
  }, []);

  return { suggestions, isLoading, error, retry, resetSession };
}

export const MapsRootProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  if (!GOOGLE_MAPS_API_KEY) {
    return <>{children}</>;
  }
  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={['places', 'marker']}>
      {children}
    </APIProvider>
  );
};

const MapCameraSync: React.FC<{ target: LocationCoords }> = ({ target }) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(target);
  }, [map, target.lat, target.lng]);
  return null;
};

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
  const placesLib = useMapsLibrary('places');
  const [searchText, setSearchText] = useState(addressValue);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [resolvingPin, setResolvingPin] = useState(false);
  const [geoStatus, setGeoStatus] = useState('');
  const [mapCenter, setMapCenter] = useState<LocationCoords>(
    coordsValue || LUCKNOW_SHOP_COORDS
  );
  const [shopInfoOpen, setShopInfoOpen] = useState(mode === 'shop-view');
  const [shopMarkerRef, shopMarker] = useAdvancedMarkerRef();

  // Keep local searchText synced when parent resets or populates address
  useEffect(() => {
    setSearchText(addressValue);
  }, [addressValue]);

  useEffect(() => {
    if (coordsValue) {
      setMapCenter(coordsValue);
    }
  }, [coordsValue]);

  const autocompleteOptions = useMemo<Partial<google.maps.places.AutocompleteRequest>>(
    () => ({
      includedRegionCodes: ['in'],
      locationBias: {
        center: LUCKNOW_SHOP_COORDS,
        radius: 35000,
      },
    }),
    []
  );

  const { suggestions, isLoading, error, retry, resetSession } = useAutocompleteSuggestions(
    mode === 'home-picker' && showSuggestions ? searchText : '',
    autocompleteOptions
  );

  const reverseGeocodeCoords = useCallback(
    async (coords: LocationCoords) => {
      setResolvingPin(true);
      setGeoStatus('');
      try {
        const res = await fetch('/api/maps/reverse-geocode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(coords),
        });
        if (res.status === 429) {
          dispatchQuotaWarningIfNeeded('429');
        }
        const data = (await res.json()) as { formattedAddress?: string; error?: string };
        const resolved = data.formattedAddress || 'Pinned Home Visit Location (Lucknow)';
        setSearchText(resolved);
        onLocationChange?.(resolved, coords);
      } catch {
        const fallback = `Pinned Location (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`;
        setSearchText(fallback);
        onLocationChange?.(fallback, coords);
      } finally {
        setResolvingPin(false);
      }
    },
    [onLocationChange]
  );

  const handleSelectSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!placesLib || !suggestion.placePrediction) return;
    const place = suggestion.placePrediction.toPlace();
    try {
      await place.fetchFields({
        fields: ['formattedAddress', 'location', 'viewport', 'displayName'],
      });
      const chosenAddress =
        place.formattedAddress ||
        place.displayName ||
        suggestion.placePrediction.text.text;
      const loc = place.location;
      const coords = loc ? { lat: loc.lat(), lng: loc.lng() } : coordsValue;
      setShowSuggestions(false);
      setSearchText(chosenAddress);
      if (coords) {
        setMapCenter(coords);
      }
      onLocationChange?.(chosenAddress, coords);
      resetSession();
    } catch (err) {
      dispatchQuotaWarningIfNeeded(err);
    }
  };

  const handleUseMyGps = () => {
    setGeoStatus('');
    if (!navigator.geolocation) {
      setGeoStatus('Location permission is not supported in this browser.');
      return;
    }
    setResolvingPin(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setMapCenter(coords);
        void reverseGeocodeCoords(coords);
      },
      () => {
        setResolvingPin(false);
        setGeoStatus('Could not read GPS location. Tap anywhere on the map or search your address above.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const mapHeightClass = compact ? 'h-[190px]' : 'h-[245px]';

  if (mode === 'shop-view') {
    return (
      <div className="space-y-2.5 rounded-xl border border-[#DCD6CC] bg-white p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#141916]">
            <MapPin className="h-3.5 w-3.5 text-[#1B271F]" />
            <span>Idrisian Bros · Dandaiya Bazaar, Sharma Market, Lucknow</span>
          </div>
          <a
            href={buildGoogleMapsPinUrl(LUCKNOW_SHOP_COORDS)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#1B271F] hover:underline"
          >
            <span>Visit our shop Lucknow</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {GOOGLE_MAPS_API_KEY ? (
          <div className={`${mapHeightClass} w-full overflow-hidden rounded-lg border border-[#DCD6CC]`}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={LUCKNOW_SHOP_COORDS}
              defaultZoom={16}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            >
              <AdvancedMarker
                ref={shopMarkerRef}
                position={LUCKNOW_SHOP_COORDS}
                title={STORE_CONTACT.name}
                onClick={() => setShopInfoOpen((v) => !v)}
              >
                <Pin background="#1B271F" borderColor="#111914" glyphColor="#FFFFFF" />
              </AdvancedMarker>
              {shopInfoOpen && shopMarker && (
                <InfoWindow
                  anchor={shopMarker}
                  maxWidth={240}
                  onCloseClick={() => setShopInfoOpen(false)}
                >
                  <div className="text-xs text-[#141916]">
                    <p className="font-semibold">Idrisian Bros</p>
                    <p className="mt-0.5 text-[11px] text-[#474D48]">
                      Dandaiya Bazaar, Sharma Market, Lucknow 226021
                    </p>
                    <a
                      href={buildGoogleMapsPinUrl(LUCKNOW_SHOP_COORDS)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B271F] hover:underline"
                    >
                      <span>Visit our shop Lucknow</span>
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </div>
        ) : (
          <div className="rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] p-3 text-xs text-[#474D48]">
            {STORE_CONTACT.address}
          </div>
        )}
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
          <span>{resolvingPin ? 'Pinning...' : 'Use My GPS Location'}</span>
        </button>
      </div>

      {/* Autocomplete Search Input */}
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
            className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-[#CEC7BA] bg-white py-1 shadow-lg"
          >
            {suggestions.map((s) => {
              const pred = s.placePrediction;
              if (!pred) return null;
              return (
                <li key={pred.placeId || pred.text.text}>
                  <button
                    type="button"
                    onClick={() => {
                      void handleSelectSuggestion(s);
                    }}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-[#141916] hover:bg-[#F5F3F0]"
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B271F]" />
                    <span>{pred.text.text}</span>
                  </button>
                </li>
              );
            })}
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

      {isLoading && (
        <p className="text-[11px] text-[#59605A]">Searching Lucknow &amp; nearby addresses...</p>
      )}

      {GOOGLE_MAPS_API_KEY && (
        <div className="space-y-1.5">
          <div className={`${mapHeightClass} w-full overflow-hidden rounded-lg border border-[#DCD6CC]`}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={LUCKNOW_SHOP_COORDS}
              defaultZoom={13}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onClick={(e) => {
                const ll = e.detail.latLng;
                if (!ll) return;
                const picked = {
                  lat: Number(ll.lat.toFixed(6)),
                  lng: Number(ll.lng.toFixed(6)),
                };
                setMapCenter(picked);
                setShowSuggestions(false);
                void reverseGeocodeCoords(picked);
              }}
            >
              <MapCameraSync target={mapCenter} />

              {/* Showroom Pin */}
              <AdvancedMarker
                position={LUCKNOW_SHOP_COORDS}
                title="Idrisian Bros Shop (Dandaiya Bazaar)"
              >
                <Pin background="#474D48" borderColor="#141916" glyphColor="#FFFFFF" scale={0.85} />
              </AdvancedMarker>

              {/* Customer Selected Pin */}
              {coordsValue && (
                <AdvancedMarker
                  position={coordsValue}
                  draggable
                  title="Your Home Visit Pin (drag to adjust)"
                  onDragEnd={(e) => {
                    const ll = e.latLng;
                    if (!ll) return;
                    const moved = {
                      lat: Number(ll.lat().toFixed(6)),
                      lng: Number(ll.lng().toFixed(6)),
                    };
                    setMapCenter(moved);
                    void reverseGeocodeCoords(moved);
                  }}
                >
                  <Pin background="#1B271F" borderColor="#111914" glyphColor="#FFFFFF" scale={1.15} />
                </AdvancedMarker>
              )}
            </GoogleMap>
          </div>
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
      )}

      {geoStatus && <p className="text-[11px] text-amber-700">{geoStatus}</p>}
    </div>
  );
};

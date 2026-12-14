import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface OsmLocationMapProps {
  lat?: number;
  lng?: number;
  interactive?: boolean;
  height?: number;
  onPick?: (lat: number, lng: number, label?: string) => void;
}

const DEFAULT_CENTER: [number, number] = [21.0285, 105.8542]; // Hà Nội

interface PlaceSuggestion {
  lat: number;
  lng: number;
  label: string;
}

async function searchPlaces(
  q: string,
  biasLat: number,
  biasLng: number,
  signal: AbortSignal
): Promise<PlaceSuggestion[]> {
  try {
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5&lat=${biasLat}&lon=${biasLng}`,
      { signal }
    );
    if (photonRes.ok) {
      const data = (await photonRes.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: Record<string, string | undefined>;
        }>;
      };
      const results: PlaceSuggestion[] = [];
      for (const f of data.features || []) {
        const coords = f.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const p = f.properties || {};
        const streetLine = p.housenumber
          ? p.street
            ? `${p.housenumber} ${p.street}`
            : p.housenumber
          : p.street;
        const parts = [p.name, streetLine, p.district, p.city || p.county, p.state, p.country]
          .filter((x): x is string => Boolean(x && x.trim()));
        const uniqueParts = Array.from(new Set(parts));
        results.push({
          lat: Number(coords[1].toFixed(6)),
          lng: Number(coords[0].toFixed(6)),
          label: uniqueParts.join(', ') || `${coords[1].toFixed(5)}, ${coords[0].toFixed(5)}`,
        });
      }
      if (results.length > 0) return results;
    }
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') throw err;
  }

  const nomRes = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=vn&q=${encodeURIComponent(q)}`,
    { signal }
  );
  const list = (await nomRes.json()) as Array<{ lat: string; lon: string; display_name?: string }>;
  return list.map((item) => ({
    lat: Number(parseFloat(item.lat).toFixed(6)),
    lng: Number(parseFloat(item.lon).toFixed(6)),
    label: item.display_name || `${item.lat}, ${item.lon}`,
  }));
}

export const OsmLocationMap: React.FC<OsmLocationMapProps> = ({
  lat,
  lng,
  interactive = false,
  height = 170,
  onPick,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceSuggestion[]>([]);
  const [searchMessage, setSearchMessage] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const skipNextAutoSearchRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current) return;
    const center: [number, number] =
      lat != null && lng != null ? [lat, lng] : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center,
      zoom: lat != null && lng != null ? 15 : 13,
      attributionControl: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    if (lat != null && lng != null) {
      markerRef.current = L.circleMarker(center, {
        radius: 8,
        color: '#1A73E8',
        fillColor: '#8AB4F8',
        fillOpacity: 0.9,
        weight: 2,
      }).addTo(map);
    }

    if (interactive && onPick) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        const pickedLat = Number(e.latlng.lat.toFixed(6));
        const pickedLng = Number(e.latlng.lng.toFixed(6));
        if (markerRef.current) {
          markerRef.current.setLatLng([pickedLat, pickedLng]);
        } else {
          markerRef.current = L.circleMarker([pickedLat, pickedLng], {
            radius: 8,
            color: '#1A73E8',
            fillColor: '#8AB4F8',
            fillOpacity: 0.9,
            weight: 2,
          }).addTo(map);
        }
        onPick(pickedLat, pickedLng);
      });
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || lat == null || lng == null) return;
    map.setView([lat, lng], Math.max(map.getZoom(), 14));
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      markerRef.current = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#1A73E8',
        fillColor: '#8AB4F8',
        fillOpacity: 0.9,
        weight: 2,
      }).addTo(map);
    }
  }, [lat, lng]);

  useEffect(() => {
    if (!interactive) return;
    if (skipNextAutoSearchRef.current) {
      skipNextAutoSearchRef.current = false;
      return;
    }
    const q = searchQuery.trim();
    if (q.length < 3) {
      abortRef.current?.abort();
      setSearchResults([]);
      setSearchMessage('');
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setSearching(true);
      setSearchMessage('');
      try {
        const biasLat = lat ?? DEFAULT_CENTER[0];
        const biasLng = lng ?? DEFAULT_CENTER[1];
        const results = await searchPlaces(q, biasLat, biasLng, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setSearchResults(results);
        if (results.length === 0) setSearchMessage('Không tìm thấy địa điểm phù hợp.');
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setSearchMessage('Không thể tìm kiếm địa điểm lúc này.');
        }
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [interactive, searchQuery, lat, lng]);

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSearching(true);
    setSearchMessage('');
    try {
      const biasLat = lat ?? DEFAULT_CENTER[0];
      const biasLng = lng ?? DEFAULT_CENTER[1];
      const results = await searchPlaces(q, biasLat, biasLng, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (results.length > 0) {
        onPick?.(results[0].lat, results[0].lng, results[0].label);
        setSearchResults(results);
      } else {
        setSearchResults([]);
        setSearchMessage('Không tìm thấy địa điểm phù hợp.');
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        setSearchMessage('Không thể tìm kiếm địa điểm lúc này.');
      }
    } finally {
      if (!ctrl.signal.aborted) setSearching(false);
    }
  };

  return (
    <div className="space-y-1.5">
      {interactive && (
        <>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder="Tìm địa điểm trên bản đồ (OSM)..."
              className="flex-1 bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
            />
            <button
              type="button"
              disabled={searching}
              onClick={() => void handleSearch()}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--google-blue-primary)] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {searching ? '...' : 'Tìm'}
            </button>
          </div>
          {searchMessage && (
            <p className="text-xs text-[var(--google-amber)]">{searchMessage}</p>
          )}
          {searchResults.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-container-high)] divide-y divide-[var(--border-grid)]">
              {searchResults.map((item, idx) => (
                <button
                  key={`${item.lat}-${item.lng}-${idx}`}
                  type="button"
                  onClick={() => {
                    skipNextAutoSearchRef.current = true;
                    onPick?.(item.lat, item.lng, item.label);
                    setSearchQuery(item.label);
                    setSearchResults([]);
                    setSearchMessage('');
                  }}
                  className="w-full text-left px-2.5 py-1.5 text-[11px] text-[var(--text-primary)] hover:bg-[var(--google-blue)]/15 truncate cursor-pointer"
                  title={item.label}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full rounded-xl overflow-hidden border border-[var(--border-grid)] z-0"
      />
    </div>
  );
};

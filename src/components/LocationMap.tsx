import { useEffect, useId, useRef, useState } from 'react';
import { ExternalLink, Loader2, MapPin } from 'lucide-react';
import { geocodeLocation, type GeocodedLocation } from '../utils/geocodeLocation';
import { reverseGeocodeAddress } from '../utils/reverseGeocode';

interface Props {
  locationText: string;
  city?: string;
  selectable?: boolean;
  onSelectLocation?: (address: string) => void;
}

interface YMapEvent {
  get: (key: string) => unknown;
}

interface YGeoObject {
  getAddressLine?: () => string;
  getPremise?: () => string;
  getPremiseNumber?: () => string;
  getThoroughfare?: () => string;
  getLocalities?: () => string[];
}

interface YGeoCollection {
  get: (index: number) => YGeoObject | null;
}

interface YGeocodeResult {
  geoObjects: YGeoCollection;
}

interface YMapInstance {
  destroy: () => void;
  events: {
    add: (eventName: string, handler: (e: YMapEvent) => void) => void;
  };
  geoObjects: {
    add: (obj: YPlacemarkInstance) => void;
  };
}

interface YPlacemarkInstance {
  geometry: {
    getCoordinates: () => [number, number] | null;
    setCoordinates: (coords: [number, number]) => void;
  };
  properties: {
    set: (key: string, value: string) => void;
  };
  events: {
    add: (eventName: string, handler: () => void) => void;
  };
}

interface YMapsApi {
  ready: (cb: () => void) => void;
  geocode: (
    request: [number, number] | string,
    options?: { kind?: 'house' | 'street' | 'metro' | 'district' | 'locality'; results?: number },
  ) => Promise<YGeocodeResult>;
  Map: new (
    container: HTMLElement,
    state: { center: [number, number]; zoom: number; controls?: string[] },
  ) => YMapInstance;
  Placemark: new (
    geometry: [number, number],
    properties?: { balloonContent?: string; hintContent?: string },
    options?: Record<string, unknown>,
  ) => YPlacemarkInstance;
}

declare global {
  interface Window {
    ymaps?: YMapsApi;
  }
}

const YMAPS_SCRIPT_ID = 'plus-odin-ymaps-v21';
const DEFAULT_CENTER: [number, number] = [55.755864, 37.617698];
let ymapsLoadPromise: Promise<YMapsApi | null> | null = null;

function loadYandexMapsApi(apiKey: string): Promise<YMapsApi | null> {
  if (!apiKey) return Promise.resolve(null);
  if (window.ymaps) return Promise.resolve(window.ymaps);
  if (ymapsLoadPromise) return ymapsLoadPromise;

  ymapsLoadPromise = new Promise<YMapsApi | null>((resolve) => {
    const existing = document.getElementById(YMAPS_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(window.ymaps ?? null), { once: true });
      existing.addEventListener('error', () => resolve(null), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = YMAPS_SCRIPT_ID;
    script.src =
      `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(apiKey)}` +
      `&lang=ru_RU`;
    script.async = true;

    script.onload = () => {
      if (!window.ymaps) {
        resolve(null);
        return;
      }
      window.ymaps.ready(() => resolve(window.ymaps ?? null));
    };
    script.onerror = () => {
      ymapsLoadPromise = null;
      resolve(null);
    };

    document.head.appendChild(script);
  });

  return ymapsLoadPromise;
}

function buildYandexEmbedUrl(lat: number, lon: number): string {
  return (
    `https://yandex.ru/map-widget/v1/?ll=${lon.toFixed(6)}%2C${lat.toFixed(6)}` +
    `&z=16&l=map`
  );
}

function buildYandexExternalUrl(query: string): string {
  return `https://yandex.ru/maps/?text=${encodeURIComponent(query)}`;
}

function formatYandexGeo(res: YGeocodeResult): string | null {
  const first = res.geoObjects.get(0);
  if (!first) return null;
  const street = first.getThoroughfare?.()?.trim();
  const num = first.getPremiseNumber?.()?.trim() || first.getPremise?.()?.trim();
  const loc = first.getLocalities?.()?.[0]?.trim();
  if (street && num) return [loc, `${street}, ${num}`].filter(Boolean).join(', ').slice(0, 200);
  const line = first.getAddressLine?.()?.replace(/^Россия,\s*/i, '').trim();
  return line ? line.slice(0, 200) : null;
}

async function resolveAddressByCoords(
  ymaps: YMapsApi | null,
  picked: [number, number],
): Promise<string> {
  if (ymaps?.geocode) {
    try {
      const r = await ymaps.geocode(picked, { kind: 'house', results: 1 });
      const addr = formatYandexGeo(r);
      if (addr) return addr;
    } catch {
      // переходим на Nominatim
    }
  }
  return reverseGeocodeAddress(picked[0], picked[1]);
}

export function LocationMap({
  locationText,
  city,
  selectable = false,
  onSelectLocation,
}: Props) {
  const trimmed = locationText.trim();
  const containerId = useId().replace(/:/g, '');
  const apiKey = (import.meta.env.VITE_YANDEX_MAPS_API_KEY as string | undefined)?.trim() ?? '';

  const [coords, setCoords] = useState<GeocodedLocation | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(trimmed));
  const [jsMapReady, setJsMapReady] = useState<boolean>(false);

  const skipNextGeocodeRef = useRef(false);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  useEffect(() => {
    if (skipNextGeocodeRef.current) {
      skipNextGeocodeRef.current = false;
      setLoading(false);
      return;
    }

    const query = trimmed || (selectable ? city?.trim() ?? '' : '');
    if (!query) {
      setCoords(
        selectable
          ? { lat: DEFAULT_CENTER[0], lon: DEFAULT_CENTER[1], label: city?.trim() || 'Выберите точку на карте' }
          : null,
      );
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    geocodeLocation(query, city, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res) {
          setCoords(
            !trimmed && selectable
              ? { ...res, label: city?.trim() || 'Выберите точку на карте' }
              : res,
          );
        } else if (selectable) {
          setCoords({
            lat: DEFAULT_CENTER[0],
            lon: DEFAULT_CENTER[1],
            label: trimmed || city?.trim() || 'Выберите точку на карте',
          });
        } else {
          setCoords(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCoords(
            selectable
              ? {
                  lat: DEFAULT_CENTER[0],
                  lon: DEFAULT_CENTER[1],
                  label: trimmed || city?.trim() || 'Выберите точку на карте',
                }
              : null,
          );
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [trimmed, city, selectable]);

  useEffect(() => {
    if (!coords) {
      setJsMapReady(false);
      return;
    }

    let cancelled = false;
    let mapInstance: YMapInstance | null = null;

    const initWithApi = (ymaps: YMapsApi | null) => {
      if (cancelled) return;
      const container = document.getElementById(containerId);
      if (!container || !ymaps?.Map) {
        setJsMapReady(false);
        return;
      }

      container.innerHTML = '';
      try {
        mapInstance = new ymaps.Map(container, {
          center: [coords.lat, coords.lon],
          zoom: trimmed ? 16 : 12,
          controls: ['zoomControl'],
        });

        let placemark: YPlacemarkInstance | null = null;

        const handlePick = async (picked: [number, number]) => {
          if (!placemark) {
            placemark = new ymaps.Placemark(
              picked,
              { hintContent: 'Выбранная точка', balloonContent: 'Выбранная точка' },
              { preset: 'islands#blackDotIcon', draggable: selectable },
            );
            mapInstance?.geoObjects.add(placemark);
            if (selectable) {
              placemark.events.add('dragend', () => {
                const updated = placemark?.geometry.getCoordinates();
                if (updated) void handlePick(updated);
              });
            }
          } else {
            placemark.geometry.setCoordinates(picked);
          }

          const address = await resolveAddressByCoords(window.ymaps ?? ymaps, picked);
          if (cancelled) return;

          placemark.properties.set('hintContent', address);
          placemark.properties.set('balloonContent', address);
          setCoords({ lat: picked[0], lon: picked[1], label: address });

          if (onSelectRef.current) {
            skipNextGeocodeRef.current = true;
            onSelectRef.current(address);
          }
        };

        if (trimmed || !selectable) {
          placemark = new ymaps.Placemark(
            [coords.lat, coords.lon],
            { hintContent: coords.label, balloonContent: coords.label },
            { preset: 'islands#blackDotIcon', draggable: selectable },
          );
          mapInstance.geoObjects.add(placemark);
          if (selectable) {
            placemark.events.add('dragend', () => {
              const updated = placemark?.geometry.getCoordinates();
              if (updated) void handlePick(updated);
            });
          }
        }

        if (selectable) {
          mapInstance.events.add('click', (e) => {
            const rawCoords = e.get('coords');
            if (Array.isArray(rawCoords) && rawCoords.length >= 2) {
              const lat = Number(rawCoords[0]);
              const lon = Number(rawCoords[1]);
              if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
                void handlePick([lat, lon]);
              }
            }
          });
        }

        setJsMapReady(true);
      } catch {
        setJsMapReady(false);
      }
    };

    if (window.ymaps?.Map) {
      initWithApi(window.ymaps);
    } else if (apiKey) {
      void loadYandexMapsApi(apiKey).then(initWithApi);
    } else {
      setJsMapReady(false);
    }

    return () => {
      cancelled = true;
      if (mapInstance) {
        try {
          mapInstance.destroy();
        } catch {
          // ignore cleanup error
        }
      }
    };
  }, [coords, apiKey, containerId, selectable, trimmed]);

  if (!trimmed && !selectable) return null;

  const captionText =
    coords?.label ||
    trimmed ||
    (selectable ? 'Нажмите на карту, чтобы поставить метку' : '');
  const mapQuery =
    trimmed ||
    (coords ? `${coords.lat.toFixed(6)},${coords.lon.toFixed(6)}` : city?.trim() || '');
  const formattedQuery =
    mapQuery.includes(',') || !city?.trim() ? mapQuery : `${city.trim()}, ${mapQuery}`;
  const externalUrl = buildYandexExternalUrl(formattedQuery);

  return (
    <div className="location-map-box">
      <div className="location-map-top">
        <div className="location-map-caption">
          <MapPin size={15} className="picker-muted-icon" />
          <span>{captionText}</span>
        </div>

        <a
          href={externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="location-map-link"
        >
          <span>Открыть в Яндекс Картах</span>
          <ExternalLink size={13} />
        </a>
      </div>

      {loading ? (
        <div className="location-map-placeholder">
          <Loader2 size={18} className="spin" />
          <span>Загружаем карту...</span>
        </div>
      ) : coords ? (
        <div className="location-map-frame-wrap">
          <div
            id={containerId}
            className="location-map-frame"
            style={{ display: jsMapReady ? 'block' : 'none' }}
          />
          {!jsMapReady && (
            <iframe
              title={`Яндекс Карта: ${captionText}`}
              src={buildYandexEmbedUrl(coords.lat, coords.lon)}
              className="location-map-frame"
              loading="lazy"
            />
          )}
        </div>
      ) : (
        <div className="location-map-placeholder">
          <span>Точный фрагмент карты не загрузился — откройте локацию по кнопке выше.</span>
        </div>
      )}
    </div>
  );
}
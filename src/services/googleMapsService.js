import { encodeGeohash, getDistanceKm } from '../lib/geohash';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
export const isGoogleMapsConfigured = Boolean(GOOGLE_MAPS_API_KEY.trim());

let mapsLoaderPromise = null;
let warnedMissingKey = false;

function loadGoogleMapsSdk() {
  if (!isGoogleMapsConfigured) {
    if (!warnedMissingKey) {
      warnedMissingKey = true;
      console.warn(
        '[NagarLens] VITE_GOOGLE_MAPS_API_KEY is not configured in .env. Using verified municipal dataset & routing fallback.'
      );
    }
    return Promise.resolve(null);
  }

  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.google?.maps?.places) return Promise.resolve(window.google.maps);
  if (mapsLoaderPromise) return mapsLoaderPromise;

  mapsLoaderPromise = new Promise((resolve) => {
    const timer = setTimeout(() => {
      console.warn('[NagarLens] Google Maps JS SDK load timeout. Using fallback.');
      resolve(window.google?.maps || null);
    }, 4000);

    const finish = (val) => {
      clearTimeout(timer);
      resolve(val);
    };

    const existing = document.querySelector('script[data-nagarlens-gmaps="true"]');
    if (existing) {
      if (existing.dataset.loaded === 'true' || window.google?.maps) {
        finish(window.google?.maps || null);
        return;
      }
      existing.addEventListener('load', () => finish(window.google?.maps || null), { once: true });
      existing.addEventListener('error', () => finish(null), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      GOOGLE_MAPS_API_KEY.trim()
    )}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.nagarlensGmaps = 'true';

    script.onload = () => {
      script.dataset.loaded = 'true';
      finish(window.google?.maps || null);
    };
    script.onerror = () => {
      console.warn('[NagarLens] Google Maps JS SDK failed to load (check key or network). Using local fallback.');
      finish(null);
    };
    document.head.appendChild(script);
  });

  return mapsLoaderPromise;
}

function runPlacesNearbySearch(service, request) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve([]), 4000);
    try {
      service.nearbySearch(request, (results, status) => {
        clearTimeout(timer);
        if (
          status === window.google.maps.places.PlacesServiceStatus.OK &&
          Array.isArray(results)
        ) {
          resolve(results);
        } else {
          if (
            status !== window.google.maps.places.PlacesServiceStatus.ZERO_RESULTS
          ) {
            console.warn(`[NagarLens] Google Places search status: ${status}`);
          }
          resolve([]);
        }
      });
    } catch (err) {
      clearTimeout(timer);
      console.warn('[NagarLens] Google Places search error:', err);
      resolve([]);
    }
  });
}

/**
 * Fetch nearby public washrooms/toilets and parking lots using Google Maps Places API.
 * Gracefully falls back to [] when VITE_GOOGLE_MAPS_API_KEY is missing or quota-limited.
 */
export async function fetchNearbyAmenities({ lat, lng, city, state, municipalityName }) {
  try {
    const maps = await loadGoogleMapsSdk();
    if (!maps?.places) return [];

    const div = document.createElement('div');
    const service = new maps.places.PlacesService(div);
    const location = new maps.LatLng(lat, lng);

    const [parkingResults, toiletResults] = await Promise.all([
      runPlacesNearbySearch(service, {
        location,
        radius: 4500,
        type: 'parking',
      }),
      runPlacesNearbySearch(service, {
        location,
        radius: 4500,
        keyword: 'public toilet OR sulabh OR washroom',
      }),
    ]);

    const mapPlace = (place, amenityType) => {
      const pLat = place.geometry?.location?.lat?.();
      const pLng = place.geometry?.location?.lng?.();
      if (typeof pLat !== 'number' || typeof pLng !== 'number') return null;

      return {
        id: `gp-${amenityType}-${place.place_id}`,
        type: amenityType,
        source: 'google_places',
        name: place.name,
        city: city || 'Kolkata',
        state: state || 'West Bengal',
        ward: place.vicinity || municipalityName || city,
        lat: pLat,
        lng: pLng,
        geohash: encodeGeohash(pLat, pLng),
        rateLabel:
          amenityType === 'parking'
            ? 'Google Places · Verify Official Municipal Slab'
            : 'Google Places · Public Washroom',
        hours:
          place.opening_hours?.isOpen?.() === true
            ? 'Open Now'
            : 'Hours via Google Maps',
        verifiedBy: 'Google Maps Places',
        wheelchairAccessible: true,
        cleanlinessScore: place.rating || 4.0,
      };
    };

    const mappedParking = parkingResults
      .slice(0, 12)
      .map((p) => mapPlace(p, 'parking'))
      .filter(Boolean);

    const mappedToilets = toiletResults
      .slice(0, 12)
      .map((p) => mapPlace(p, 'washroom'))
      .filter(Boolean);

    return [...mappedParking, ...mappedToilets];
  } catch (err) {
    console.warn('[NagarLens] Failed to fetch Google Places amenities:', err);
    return [];
  }
}

async function fetchApiRoadRoute({ originLat, originLng, destLat, destLng }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch('/api/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ originLat, originLng, destLat, destLng }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data?.path) || data.path.length < 2) return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchDirectOsrmRoute({ originLat, originLng, destLat, destLng, googleMapsUrl }) {
  const queryBase = async (base) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    try {
      const res = await fetch(
        `${base}/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson&steps=true`,
        { signal: controller.signal }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const route = data?.routes?.[0];
      const coords = route?.geometry?.coordinates;
      if (!route || !Array.isArray(coords) || coords.length < 2) throw new Error('No route');

      const path = coords.map(([lng, lat]) => [lat, lng]);
      const distKm = route.distance / 1000;
      const mins = Math.max(1, Math.round(route.duration / 60));
      const steps = (route.legs?.[0]?.steps || [])
        .map((s) => ({
          instruction: [s?.maneuver?.type, s?.name ? `onto ${s.name}` : ''].filter(Boolean).join(' '),
          distanceText:
            s.distance >= 1000 ? `${(s.distance / 1000).toFixed(1)} km` : `${Math.round(s.distance || 0)} m`,
        }))
        .filter((s) => s.instruction);

      return {
        path,
        distanceText: `${distKm.toFixed(2)} km`,
        durationText: mins >= 60 ? `${Math.floor(mins / 60)} hr ${mins % 60} min drive` : `${mins} min drive`,
        steps,
        source: 'osrm_road',
        googleMapsUrl,
      };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await Promise.any([
      queryBase('https://routing.openstreetmap.de/routed-car'),
      queryBase('https://router.project-osrm.org'),
    ]);
  } catch {
    return null;
  }
}

/**
 * Calculate road-following route polyline, distance, ETA, and turn-by-turn road steps.
 * Uses Google DirectionsService -> Server /api/route (OSM/OSRM race) -> Direct OSRM -> Haversine fallback.
 */
export async function calculateRoute({ originLat, originLng, destLat, destLng }) {
  const oLat = Number(originLat);
  const oLng = Number(originLng);
  const dLat = Number(destLat);
  const dLng = Number(destLng);
  const distKm = getDistanceKm([oLat, oLng], [dLat, dLng]);
  const estMinutes = Math.max(2, Math.round((distKm / 22) * 60));
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${oLat},${oLng}&destination=${dLat},${dLng}&travelmode=driving`;
  const fallbackResult = {
    path: [
      [oLat, oLng],
      [dLat, dLng],
    ],
    distanceText: `${distKm.toFixed(2)} km`,
    durationText: `~${estMinutes} min drive`,
    steps: [],
    source: 'gps_direct',
    googleMapsUrl,
  };

  try {
    const maps = await loadGoogleMapsSdk();
    if (maps?.DirectionsService) {
      const directionsService = new maps.DirectionsService();
      const googleRoute = await new Promise((resolve) => {
        const timer = setTimeout(() => resolve(null), 4000);
        try {
          directionsService.route(
            {
              origin: { lat: oLat, lng: oLng },
              destination: { lat: dLat, lng: dLng },
              travelMode: maps.TravelMode.DRIVING,
            },
            (result, status) => {
              clearTimeout(timer);
              if (status === maps.DirectionsStatus.OK && result?.routes?.[0]) {
                const route = result.routes[0];
                const leg = route.legs?.[0];
                const path = (route.overview_path || []).map((pt) => [pt.lat(), pt.lng()]);
                const steps = (leg?.steps || []).map((s) => ({
                  instruction: String(s.instructions || '').replace(/<[^>]+>/g, ''),
                  distanceText: s.distance?.text || '',
                }));
                resolve({
                  path: path.length >= 2 ? path : fallbackResult.path,
                  distanceText: leg?.distance?.text || fallbackResult.distanceText,
                  durationText: leg?.duration?.text || fallbackResult.durationText,
                  steps,
                  source: 'google_directions',
                  googleMapsUrl,
                });
              } else {
                resolve(null);
              }
            }
          );
        } catch {
          clearTimeout(timer);
          resolve(null);
        }
      });
      if (googleRoute) return googleRoute;
    }

    const apiRoute = await fetchApiRoadRoute({
      originLat: oLat,
      originLng: oLng,
      destLat: dLat,
      destLng: dLng,
    });
    if (apiRoute) return apiRoute;

    const directRoute = await fetchDirectOsrmRoute({
      originLat: oLat,
      originLng: oLng,
      destLat: dLat,
      destLng: dLng,
      googleMapsUrl,
    });
    if (directRoute) return directRoute;

    return fallbackResult;
  } catch {
    return fallbackResult;
  }
}

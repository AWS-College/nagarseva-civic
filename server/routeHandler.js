/**
 * Server-side road routing handler for POST /api/route.
 * Races OpenStreetMap / OSRM car routing engines (with full geometry + turn-by-turn road steps)
 * so road-following routes load reliably without CORS/timeout issues.
 */

const ROUTE_TIMEOUT_MS = 8000;

function formatStepInstruction(step) {
  const type = step?.maneuver?.type || 'continue';
  const mod = step?.maneuver?.modifier ? `${step.maneuver.modifier} ` : '';
  const road = step?.name ? `onto ${step.name}` : step?.ref ? `onto ${step.ref}` : '';
  const distMeters = Math.round(Number(step?.distance) || 0);
  const distLabel = distMeters >= 1000 ? `${(distMeters / 1000).toFixed(1)} km` : `${distMeters} m`;

  let verb = 'Continue';
  if (type === 'depart') verb = 'Head';
  else if (type === 'arrive') verb = 'Arrive at destination';
  else if (type === 'turn') verb = `Turn ${mod}`.trim();
  else if (type === 'merge') verb = `Merge ${mod}`.trim();
  else if (type === 'fork') verb = `Keep ${mod}`.trim();
  else if (type === 'roundabout' || type === 'rotary') verb = 'Take roundabout';
  else if (type === 'on ramp' || type === 'off ramp') verb = `Take ramp ${mod}`.trim();

  const text = [verb, road].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return { instruction: text, distanceText: distLabel };
}

async function queryOsrmBase(baseUrl, { originLat, originLng, destLat, destLng }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ROUTE_TIMEOUT_MS);

  try {
    const url = `${baseUrl}/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const route = data?.routes?.[0];
    const coords = route?.geometry?.coordinates;
    if (!route || !Array.isArray(coords) || coords.length < 2) {
      throw new Error('No road route found');
    }

    const path = coords.map(([lng, lat]) => [lat, lng]);
    const distKm = route.distance / 1000;
    const mins = Math.max(1, Math.round(route.duration / 60));
    const rawSteps = route.legs?.[0]?.steps || [];
    const steps = rawSteps
      .map(formatStepInstruction)
      .filter((s) => s.instruction);

    return {
      path,
      distanceText: `${distKm.toFixed(2)} km`,
      durationText: mins >= 60 ? `${Math.floor(mins / 60)} hr ${mins % 60} min drive` : `${mins} min drive`,
      steps,
      source: baseUrl.includes('openstreetmap.de') ? 'osm_road' : 'osrm_road',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function handleRouteRequest({ originLat, originLng, destLat, destLng }) {
  const oLat = Number(originLat);
  const oLng = Number(originLng);
  const dLat = Number(destLat);
  const dLng = Number(destLng);

  if (![oLat, oLng, dLat, dLng].every(Number.isFinite)) {
    throw new Error('Invalid route coordinates');
  }

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${oLat},${oLng}&destination=${dLat},${dLng}&travelmode=driving`;

  const route = await Promise.any([
    queryOsrmBase('https://routing.openstreetmap.de/routed-car', {
      originLat: oLat,
      originLng: oLng,
      destLat: dLat,
      destLng: dLng,
    }),
    queryOsrmBase('https://router.project-osrm.org', {
      originLat: oLat,
      originLng: oLng,
      destLat: dLat,
      destLng: dLng,
    }),
  ]);

  return {
    ...route,
    googleMapsUrl,
  };
}

import { geohashForLocation, distanceBetween, geohashQueryBounds } from 'geofire-common';

/**
 * Compute a Firestore-compatible geohash for [lat, lng].
 */
export function encodeGeohash(lat, lng) {
  return geohashForLocation([Number(lat), Number(lng)]);
}

/**
 * Compute distance in kilometers between two [lat, lng] coordinates.
 */
export function getDistanceKm(coordA, coordB) {
  return distanceBetween(coordA, coordB);
}

/**
 * Generate geohash query bounds for a center and radius in meters.
 */
export function getNearbyGeohashBounds(center, radiusInMeters = 5000) {
  return geohashQueryBounds(center, radiusInMeters);
}

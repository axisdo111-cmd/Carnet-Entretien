/**
 * Calculs géographiques purs (sans dépendance native), utilisables partout et testables.
 */

/** Rayon moyen de la Terre, en mètres. */
const EARTH_RADIUS_M = 6_371_000;

/** Convertit des degrés en radians. */
function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Distance à vol d'oiseau entre deux points (formule de haversine).
 *
 * @returns La distance en mètres.
 */
export function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

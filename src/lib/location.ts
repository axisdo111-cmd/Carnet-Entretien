/**
 * Géolocalisation du téléphone : position actuelle, adresse approchée et lien vers l'app de cartes.
 */
import * as Location from 'expo-location';
import { Platform } from 'react-native';

/** Coordonnées GPS en degrés décimaux. */
export interface GeoPosition {
  latitude: number;
  longitude: number;
}

/** Attente maximale d'une position GPS précise. */
const GPS_TIMEOUT_MS = 15_000;
/** Attente maximale de la recherche d'adresse (réseau). */
const GEOCODE_TIMEOUT_MS = 8_000;
/** Âge maximal accepté pour la dernière position connue, en repli. */
const LAST_KNOWN_MAX_AGE_MS = 10 * 60_000;

/**
 * Position actuelle du téléphone.
 *
 * Sans signal GPS (parking couvert, station abritée), la position précise peut ne jamais
 * arriver : l'attente est bornée, puis on se rabat sur la dernière position connue.
 *
 * @throws Error avec un message en français : permission refusée, localisation désactivée
 *         ou position introuvable.
 */
export async function locateNow(): Promise<GeoPosition> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new Error('Permission de localisation refusée.');
  if (!(await Location.hasServicesEnabledAsync())) {
    throw new Error('La localisation du téléphone est désactivée.');
  }
  const pos =
    (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), GPS_TIMEOUT_MS).catch(
      () => null,
    )) ?? (await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS }));
  if (!pos) throw new Error('Position introuvable (pas de signal GPS). Réessayez à découvert.');
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
}

/**
 * Adresse approximative d'une position (« 12 rue …, 75001 Paris »).
 *
 * @returns L'adresse, ou `null` si hors ligne, service indisponible ou délai dépassé.
 */
export async function addressOf({ latitude, longitude }: GeoPosition): Promise<string | null> {
  try {
    const [a] = await withTimeout(Location.reverseGeocodeAsync({ latitude, longitude }), GEOCODE_TIMEOUT_MS);
    if (!a) return null;
    const street = [a.streetNumber, a.street].filter(Boolean).join(' ');
    return [street || a.name, [a.postalCode, a.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null;
  } catch {
    return null;
  }
}

/**
 * Lien ouvrant une position dans l'app de cartes : Google Maps (lien `geo:`) sur Android,
 * Plans sur iOS.
 *
 * @param label Nom affiché sur le repère (nom de la station), facultatif.
 */
export function mapsUrl(lat: number, lon: number, label?: string | null): string {
  if (Platform.OS === 'ios') {
    return `maps:?ll=${lat},${lon}&q=${encodeURIComponent(label || `${lat},${lon}`)}`;
  }
  const q = `${lat},${lon}${label ? `(${encodeURIComponent(label)})` : ''}`;
  return `geo:${lat},${lon}?q=${q}`;
}

/**
 * Rejette une promesse qui ne se résout pas dans le délai imparti.
 *
 * @throws Error('timeout') une fois le délai écoulé.
 */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

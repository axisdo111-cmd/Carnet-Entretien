import * as Location from 'expo-location';
import { Platform } from 'react-native';

export interface GeoPosition {
  latitude: number;
  longitude: number;
}

/** Position actuelle. Lève une erreur explicite en français. */
export async function locateNow(): Promise<GeoPosition> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new Error('Permission de localisation refusée.');
  if (!(await Location.hasServicesEnabledAsync())) {
    throw new Error('La localisation du téléphone est désactivée.');
  }
  // Sans signal GPS (parking couvert, station abritée), la position précise peut ne jamais
  // arriver : on borne l'attente puis on se rabat sur la dernière position connue.
  const pos =
    (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), 15_000).catch(
      () => null,
    )) ?? (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 }));
  if (!pos) throw new Error('Position introuvable (pas de signal GPS). Réessayez à découvert.');
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
}

/** Adresse approximative d'une position, ou null (hors ligne, service indisponible, délai dépassé). */
export async function addressOf({ latitude, longitude }: GeoPosition): Promise<string | null> {
  try {
    const [a] = await withTimeout(Location.reverseGeocodeAsync({ latitude, longitude }), 8_000);
    if (!a) return null;
    const street = [a.streetNumber, a.street].filter(Boolean).join(' ');
    return [street || a.name, [a.postalCode, a.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null;
  } catch {
    return null;
  }
}

/** Lien ouvrant la position dans l'app de cartes (Google Maps sur Android, Plans sur iOS). */
export function mapsUrl(lat: number, lon: number, label?: string | null): string {
  if (Platform.OS === 'ios') {
    return `maps:?ll=${lat},${lon}&q=${encodeURIComponent(label || `${lat},${lon}`)}`;
  }
  const q = `${lat},${lon}${label ? `(${encodeURIComponent(label)})` : ''}`;
  return `geo:${lat},${lon}?q=${q}`;
}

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

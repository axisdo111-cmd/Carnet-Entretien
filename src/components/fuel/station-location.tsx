/**
 * Fiche de position de la station : état de la localisation et actions (localiser, carte, effacer).
 */
import { ActivityIndicator, Linking } from 'react-native';

import { Button, Card, Row, T } from '@/components/ui';
import { Paper } from '@/constants/theme';
import { mapsUrl, type GeoPosition } from '@/lib/location';

/**
 * Affiche la position relevée (adresse et coordonnées), la localisation en cours,
 * ou la raison de son absence.
 *
 * @param stationName Nom affiché sur le repère quand on ouvre la carte.
 * @param onLocate    Relance la localisation.
 * @param onClear     Retire la position du plein.
 */
export function StationLocation({
  coords,
  address,
  locating,
  error,
  stationName,
  onLocate,
  onClear,
}: {
  coords: GeoPosition | null;
  address: string | null;
  locating: boolean;
  error: string | null;
  stationName: string;
  onLocate: () => void;
  onClear: () => void;
}) {
  return (
    <Card>
      {locating ? (
        <Row>
          <ActivityIndicator color={Paper.primary} />
          <T variant="muted">Localisation en cours…</T>
        </Row>
      ) : coords ? (
        <>
          <T variant="ink">{address ?? 'Position relevée'}</T>
          <T variant="small">
            {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
          </T>
        </>
      ) : (
        <T variant="muted">{error ?? 'Position non enregistrée.'}</T>
      )}
      <Row>
        <Button title={coords ? 'Localiser' : 'Me localiser'} variant="secondary" onPress={onLocate} disabled={locating} style={{ flex: 1 }} />
        {coords ? (
          <Button
            title="Carte"
            variant="secondary"
            onPress={() => Linking.openURL(mapsUrl(coords.latitude, coords.longitude, stationName))}
            style={{ flex: 1 }}
          />
        ) : null}
        {coords ? <Button title="Effacer" variant="danger" onPress={onClear} /> : null}
      </Row>
    </Card>
  );
}

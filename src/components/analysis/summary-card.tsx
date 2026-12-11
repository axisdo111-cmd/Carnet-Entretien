/**
 * Fiche « Bilan » de l'écran d'analyse : tous les indicateurs de la sélection sur la période.
 */
import { View } from 'react-native';

import { Card, InfoLine, T } from '@/components/ui';
import { Fonts, Paper, Spacing } from '@/constants/theme';
import type { Summary } from '@/lib/analytics';
import { formatCo2, formatDate, formatEuro, formatKm, formatNumber } from '@/lib/format';

/** Formate un nombre facultatif, ou « — » s'il manque. */
function orDash(v: number | null, format: (v: number) => string): string {
  return v != null ? format(v) : '—';
}

/**
 * Registre des indicateurs : distance, carburant, consommation, prix moyen, coûts au km,
 * distance par litre et par euro, dépenses, CO₂ et total. Signale en orange les interruptions
 * d'historique exclues des calculs.
 *
 * @param unit  Unité de quantité (« L » ou « kWh »).
 * @param names Identifiant → nom de véhicule, pour nommer les interruptions.
 */
export function SummaryCard({ s, unit, names }: { s: Summary; unit: string; names: Map<number, string> }) {
  const plural = s.gaps.length > 1 ? 's' : '';
  return (
    <Card>
      <T style={{ fontFamily: Fonts.title, fontSize: 22 }}>Bilan</T>
      <InfoLine label="Distance" value={formatKm(s.distance)} />
      <InfoLine label={`Carburant (${unit})`} value={formatNumber(s.quantity, 0)} />
      <InfoLine label="Consommation" value={orDash(s.consumption, (v) => `${formatNumber(v, 2)} ${unit}/100 km`)} />
      <InfoLine label="Prix moyen" value={orDash(s.avgPrice, (v) => `${formatNumber(v, 3)} €/${unit}`)} />
      <InfoLine label="Carburant / km" value={orDash(s.fuelCostPerKm, (v) => `${formatNumber(v, 3)} €`)} />
      <InfoLine label="Coût total / km" value={orDash(s.totalCostPerKm, (v) => `${formatNumber(v, 3)} €`)} />
      <InfoLine label={`Distance / ${unit}`} value={orDash(s.kmPerUnit, (v) => `${formatNumber(v, 1)} km`)} />
      <InfoLine label="Distance / €" value={orDash(s.kmPerEuro, (v) => `${formatNumber(v, 1)} km`)} />
      <InfoLine label="Dépense carburant" value={formatEuro(s.fuelCost)} />
      <InfoLine label="Entretien & réparations" value={formatEuro(s.otherCost)} />
      <InfoLine label="CO₂ émis" value={`${formatCo2(s.co2)}${s.co2PerKm != null ? ` · ${formatNumber(s.co2PerKm, 0)} g/km` : ''}`} />
      <View style={{ height: 1.5, backgroundColor: Paper.text, opacity: 0.6, marginTop: 4 }} />
      <InfoLine label="TOTAL" value={<T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{formatEuro(s.totalCost)}</T>} />
      {s.gaps.length ? (
        <T variant="muted" style={{ color: Paper.warning, marginTop: Spacing.sm }}>
          {`Historique incomplet : ${s.gaps.length} interruption${plural} (pleins non saisis), exclue${plural} des calculs — `}
          {s.gaps.map((g) => `${names.get(g.vehicleId) ?? ''} ${formatDate(g.date)} : ${formatKm(g.distance)}`).join(' ; ')}
        </T>
      ) : null}
    </Card>
  );
}

/**
 * Comparaison entre véhicules (quand « Tous » est sélectionné) : un bloc par véhicule avec
 * ses principaux indicateurs.
 */
export function VehicleComparison({ rows }: { rows: { v: { id: number; name: string }; s: Summary }[] }) {
  return (
    <Card>
      <T style={{ fontFamily: Fonts.title, fontSize: 22 }}>Par véhicule</T>
      {rows.map(({ v, s }) => (
        <View key={v.id} style={{ marginTop: Spacing.sm }}>
          <T variant="subtitle">{v.name}</T>
          <InfoLine label="Distance" value={formatKm(s.distance)} />
          <InfoLine label="Consommation" value={orDash(s.consumption, (x) => `${formatNumber(x, 2)} L/100`)} />
          <InfoLine label="Carburant / km" value={orDash(s.fuelCostPerKm, (x) => `${formatNumber(x, 3)} €`)} />
          <InfoLine
            label="Distance / L · / €"
            value={`${orDash(s.kmPerUnit, (x) => formatNumber(x, 1))} km · ${orDash(s.kmPerEuro, (x) => formatNumber(x, 1))} km`}
          />
          <InfoLine label="Dépenses" value={formatEuro(s.totalCost)} />
          <InfoLine label="CO₂" value={formatCo2(s.co2)} />
        </View>
      ))}
    </Card>
  );
}

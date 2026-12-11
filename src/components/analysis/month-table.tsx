/**
 * Vue « Liste » de l'analyse : une fiche par mois, du plus récent au plus ancien.
 */
import { monthLabel } from '@/components/analysis/time-chart';
import { Card, EmptyState, InfoLine, Row, T } from '@/components/ui';
import { Fonts } from '@/constants/theme';
import type { MonthRow } from '@/lib/analytics';
import { formatCo2, formatEuro, formatKm, formatNumber } from '@/lib/format';

/**
 * Fiches mensuelles : total dépensé, distance, carburant, entretien, consommation, prix moyen, CO₂.
 * Les mois sans plein ni dépense sont omis.
 *
 * @param rows Mois dans l'ordre chronologique (tels que renvoyés par `monthly`).
 * @param unit Unité de quantité (« L » ou « kWh »).
 */
export function MonthTable({ rows, unit }: { rows: MonthRow[]; unit: string }) {
  const sorted = [...rows].reverse().filter((r) => r.fills > 0 || r.otherCost > 0);
  if (sorted.length === 0) return <EmptyState title="Aucun mois renseigné" />;
  return (
    <>
      {sorted.map((r) => (
        <Card key={r.month}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontFamily: Fonts.title, fontSize: 19 }}>{monthLabel(r.month)}</T>
            <T variant="ink" style={{ fontWeight: '700', fontSize: 18 }}>{formatEuro(r.fuelCost + r.otherCost)}</T>
          </Row>
          <InfoLine label="Distance" value={formatKm(r.distance)} />
          <InfoLine label="Carburant" value={`${formatNumber(r.quantity, 1)} ${unit} · ${formatEuro(r.fuelCost)}`} />
          {r.otherCost ? <InfoLine label="Entretien & réparations" value={formatEuro(r.otherCost)} /> : null}
          <InfoLine label="Consommation" value={r.consumption != null ? `${formatNumber(r.consumption, 2)} ${unit}/100` : '—'} />
          <InfoLine label="Prix moyen" value={r.avgPrice != null ? `${formatNumber(r.avgPrice, 3)} €/${unit}` : '—'} />
          <InfoLine label="CO₂" value={formatCo2(r.co2)} />
        </Card>
      ))}
    </>
  );
}

/**
 * Récapitulatif affiché après la validation d'un plein.
 */
import { View } from 'react-native';

import { Card, InfoLine, T } from '@/components/ui';
import { Fonts, Paper, Spacing } from '@/constants/theme';
import { formatDate, formatEuro, formatKm, formatNumber } from '@/lib/format';

/** Résultat d'un plein enregistré. */
export interface FillSummary {
  date: string;
  total: number;
  quantity: number;
  /** Prix payé par unité (€/L ou €/kWh). */
  unitPrice: number;
  /** Distance depuis le plein précédent, ou `null` pour le premier plein. */
  distance: number | null;
  /** Consommation du segment plein à plein, ou `null` si elle n'est pas encore calculable. */
  consumption: number | null;
  fullTank: boolean;
}

/** Explique pourquoi une valeur manque, ou d'où vient la distance. */
function explanation(s: FillSummary): string {
  if (s.distance == null) return 'Premier plein noté : la distance sera calculée au prochain.';
  if (!s.fullTank) return 'Plein partiel : la consommation sera calculée au prochain plein complet.';
  if (s.consumption == null) return 'Consommation calculée à partir de deux pleins complets.';
  return 'Distance depuis le plein précédent.';
}

/**
 * Fiche de résultat : montant et volume saisis, puis distance parcourue, prix unitaire
 * et consommation mis en évidence.
 *
 * @param title Titre de la fiche (« Plein enregistré » ou « Plein modifié »).
 * @param unit  Unité de quantité (« L » ou « kWh »).
 */
export function FillSummaryCard({ summary: s, unit, title }: { summary: FillSummary; unit: string; title: string }) {
  const emphasis = { fontWeight: '700' as const, fontSize: 19 };
  return (
    <Card>
      <T style={{ fontFamily: Fonts.title, fontSize: 22 }}>{title}</T>
      <InfoLine label="Date" value={formatDate(s.date)} />
      <InfoLine label="Montant" value={formatEuro(s.total)} />
      <InfoLine label="Volume" value={`${formatNumber(s.quantity, 2)} ${unit}`} />
      <View style={{ height: 1.5, backgroundColor: Paper.text, opacity: 0.6, marginTop: 4 }} />
      <InfoLine label="Distance parcourue" value={<T variant="ink" style={emphasis}>{s.distance != null ? formatKm(s.distance) : '—'}</T>} />
      <InfoLine
        label={`Prix au ${unit === 'L' ? 'litre' : unit}`}
        value={<T variant="ink" style={emphasis}>{`${formatNumber(s.unitPrice, 3)} €/${unit}`}</T>}
      />
      {s.consumption != null ? <InfoLine label="Consommation" value={`${formatNumber(s.consumption, 1)} ${unit}/100 km`} /> : null}
      <T variant="muted" style={{ marginTop: Spacing.sm }}>
        {explanation(s)}
      </T>
    </Card>
  );
}

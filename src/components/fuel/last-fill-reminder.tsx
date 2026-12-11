/**
 * Rappel du plein précédent, en tête du formulaire de plein.
 */
import { Card, T } from '@/components/ui';
import { Fonts, Paper } from '@/constants/theme';
import { formatDate, formatEuro, formatKm, formatNumber } from '@/lib/format';
import type { FuelEntry } from '@/lib/types';

/**
 * Fiche « dernier plein » : kilométrage en évidence, puis date, volume et montant.
 *
 * @param fill        Plein à rappeler.
 * @param unit        Unité de quantité (« L » ou « kWh »).
 * @param editing     En correction, la fiche s'intitule « plein précédent ».
 * @param lastMileage Kilométrage connu le plus élevé ; signalé s'il dépasse celui du plein
 *                    (un entretien a été noté depuis, par exemple).
 */
export function LastFillReminder({
  fill,
  unit,
  editing,
  lastMileage,
}: {
  fill: FuelEntry;
  unit: string;
  editing: boolean;
  lastMileage: number | null;
}) {
  const newerMileage = !editing && lastMileage != null && lastMileage > fill.mileage;
  return (
    <Card>
      <T style={{ fontFamily: Fonts.typewriter, fontSize: 12, color: Paper.textSecondary, letterSpacing: 1 }}>
        {editing ? 'PLEIN PRÉCÉDENT' : 'RAPPEL · DERNIER PLEIN'}
      </T>
      <T variant="ink" style={{ fontSize: 19, fontWeight: '700' }}>
        {formatKm(fill.mileage)}
      </T>
      <T variant="muted">
        le {formatDate(fill.date)} · {formatNumber(fill.quantity, 2)} {unit} · {formatEuro(fill.total_price)}
        {newerMileage ? `\nDernier kilométrage connu : ${formatKm(lastMileage)}` : ''}
      </T>
    </Card>
  );
}

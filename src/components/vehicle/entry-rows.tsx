/**
 * Fiches de l'historique d'un véhicule (intercalaires Pleins, Entretiens, Pannes) :
 * - la fiche complète, compacte, que l'on touche pour la corriger ;
 * - son bandeau « date · dépense », visible sous la fiche de tête du Rolodex.
 */
import { type ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Card, Row, StampBadge, T } from '@/components/ui';
import { Fonts, Paper } from '@/constants/theme';
import { fuelLabel, operationLabel, quantityUnit } from '@/lib/constants';
import { formatDate, formatEuro, formatKm, formatNumber } from '@/lib/format';
import type { FuelEntry, MaintenanceEntry, RepairWithTotal } from '@/lib/types';

/** Fiche compacte cliquable : le toucher ouvre la saisie pour la corriger. */
function EditableCard({ onPress, label, children }: { onPress: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Ouvre la saisie pour la corriger"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card compact>{children}</Card>
    </Pressable>
  );
}

/** En-tête commun d'une fiche : date (et kilométrage) à gauche, montant à droite. */
function CardHead({ left, right }: { left: string; right: ReactNode }) {
  return (
    <Row style={styles.between}>
      <T variant="small" style={styles.head}>{left}</T>
      {typeof right === 'string' ? <T variant="ink" style={styles.amount}>{right}</T> : right}
    </Row>
  );
}

/**
 * Plein : date et montant, quantité et prix unitaire, consommation du segment
 * quand elle est calculable, puis kilométrage et station.
 *
 * @param consumption Consommation (L/100 km) du plein, si c'est la fin d'un segment plein à plein.
 */
export function FuelRow({ e, consumption, onPress }: { e: FuelEntry; consumption?: number; onPress: () => void }) {
  const unit = quantityUnit(e.fuel_type);
  return (
    <EditableCard onPress={onPress} label={`Plein du ${formatDate(e.date)}, ${formatEuro(e.total_price)}`}>
      <CardHead left={formatDate(e.date)} right={formatEuro(e.total_price)} />
      <Row style={styles.between}>
        <T variant="ink" numberOfLines={1} style={[styles.tight, { flex: 1 }]}>
          {formatNumber(e.quantity)} {unit} {fuelLabel(e.fuel_type)} · {formatNumber(e.unit_price, 3)} €/{unit}
        </T>
        {consumption != null ? (
          <T variant="ink" numberOfLines={1} style={[styles.tight, { fontWeight: '700' }]}>
            {formatNumber(consumption, 1)} {unit}/100
          </T>
        ) : null}
      </Row>
      <Row style={styles.between}>
        <T variant="muted" numberOfLines={1} style={[styles.tight, { flex: 1 }]}>
          {formatKm(e.mileage)}
          {e.station_name || e.address ? ` · ${e.station_name ?? e.address}` : ''}
        </T>
        {e.full_tank ? null : <StampBadge text="Partiel" color={Paper.warning} rotate={3} />}
      </Row>
    </EditableCard>
  );
}

/** Entretien : date, kilométrage, coût, opérations cochées (en une ligne), garage et prochaine échéance. */
export function MaintenanceRow({ e, onPress }: { e: MaintenanceEntry; onPress: () => void }) {
  const ops = (JSON.parse(e.operations) as string[]).map(operationLabel);
  const footer = [
    e.garage,
    e.next_due_mileage ? `prochain à ${formatKm(e.next_due_mileage)}` : null,
    e.next_due_date ? `avant le ${formatDate(e.next_due_date)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <EditableCard onPress={onPress} label={`Entretien du ${formatDate(e.date)}, ${formatEuro(e.cost)}`}>
      <CardHead left={`${formatDate(e.date)} · ${formatKm(e.mileage)}`} right={formatEuro(e.cost)} />
      {ops.length ? <T variant="ink" style={styles.tight}>✓ {ops.join(' · ')}</T> : null}
      {footer ? <T variant="muted" style={styles.tight}>{footer}</T> : null}
    </EditableCard>
  );
}

/** Coût total d'une réparation : main-d'œuvre + pièces. */
function repairTotal(r: RepairWithTotal): number {
  return (r.labor_cost ?? 0) + r.parts_total;
}

/** Panne / réparation : date, statut, intitulé, total, diagnostic et garage. */
export function RepairRow({ r, onPress }: { r: RepairWithTotal; onPress: () => void }) {
  const repaired = r.status === 'repare';
  return (
    <EditableCard onPress={onPress} label={`Panne du ${formatDate(r.date)} : ${r.title}, ${formatEuro(repairTotal(r))}`}>
      <CardHead
        left={`${formatDate(r.date)} · ${formatKm(r.mileage)}`}
        right={
          <StampBadge
            text={repaired ? 'Réparé' : 'En cours'}
            color={repaired ? Paper.success : Paper.danger}
            rotate={repaired ? -4 : 3}
          />
        }
      />
      <Row style={styles.between}>
        <T variant="subtitle" style={[styles.tight, { flex: 1 }]} numberOfLines={1}>{r.title}</T>
        <T variant="ink" style={styles.amount}>{formatEuro(repairTotal(r))}</T>
      </Row>
      {r.diagnosis || r.garage ? (
        <T variant="muted" style={styles.tight} numberOfLines={2}>
          {[r.diagnosis, r.garage].filter(Boolean).join(' · ')}
        </T>
      ) : null}
    </EditableCard>
  );
}

/** Contenu d'un bandeau : la date et la dépense, et un intitulé facultatif entre les deux. */
export interface StripContent {
  date: string;
  amount: number | null;
  title?: string;
}

/** Bandeau d'un plein. */
export const fuelStrip = (e: FuelEntry): StripContent => ({ date: e.date, amount: e.total_price });

/** Bandeau d'un entretien. */
export const maintenanceStrip = (e: MaintenanceEntry): StripContent => ({ date: e.date, amount: e.cost });

/** Bandeau d'une panne : on y ajoute son intitulé, plus parlant que la date seule. */
export const repairStrip = (r: RepairWithTotal): StripContent => ({ date: r.date, amount: repairTotal(r), title: r.title });

/** Ligne « date · intitulé · dépense » d'un bandeau du Rolodex. */
export function EntryStrip({ date, amount, title }: StripContent) {
  return (
    <Row style={[styles.between, { gap: 8 }]}>
      <T variant="small" style={styles.head}>{formatDate(date)}</T>
      {title ? <T variant="muted" numberOfLines={1} style={[styles.tight, { flex: 1, fontSize: 14 }]}>{title}</T> : null}
      <T variant="ink" style={[styles.tight, { fontWeight: '700', fontSize: 16 }]}>{formatEuro(amount)}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  /** Interligne resserré : Kalam prévoit beaucoup d'espace au-dessus des lettres. */
  tight: { lineHeight: 22 },
  head: { fontSize: 13, color: Paper.text, fontFamily: Fonts.typewriter },
  amount: { fontWeight: '700', fontSize: 18, lineHeight: 24 },
});

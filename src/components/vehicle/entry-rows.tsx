/**
 * Lignes de l'historique d'un véhicule (onglets Pleins, Entretiens, Pannes) :
 * chaque ligne est une fiche que l'on touche pour la corriger.
 */
import { type ReactNode } from 'react';
import { Pressable } from 'react-native';

import { Card, Row, StampBadge, T } from '@/components/ui';
import { Fonts, Paper } from '@/constants/theme';
import { fuelLabel, operationLabel, quantityUnit } from '@/lib/constants';
import { formatDate, formatEuro, formatKm, formatNumber } from '@/lib/format';
import type { FuelEntry, MaintenanceEntry, RepairWithTotal } from '@/lib/types';

/** Fiche cliquable, avec la mention « ✎ MODIFIER » en bas à droite. */
function EditableCard({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityHint="Ouvre la saisie pour la corriger"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card>
        {children}
        <T style={{ fontFamily: Fonts.typewriter, fontSize: 11, color: Paper.textSecondary, alignSelf: 'flex-end', letterSpacing: 1 }}>
          ✎ MODIFIER
        </T>
      </Card>
    </Pressable>
  );
}

/**
 * Plein : date, montant, quantité et prix unitaire, kilométrage et station,
 * consommation du segment quand elle est calculable.
 *
 * @param consumption Consommation (L/100 km) du plein, si c'est la fin d'un segment plein à plein.
 */
export function FuelRow({ e, consumption, onPress }: { e: FuelEntry; consumption?: number; onPress: () => void }) {
  const unit = quantityUnit(e.fuel_type);
  return (
    <EditableCard onPress={onPress}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" style={{ fontSize: 13, color: Paper.text }}>{formatDate(e.date)}</T>
        <T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{formatEuro(e.total_price)}</T>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="ink">
          {formatNumber(e.quantity)} {unit} {fuelLabel(e.fuel_type)} · {formatNumber(e.unit_price, 3)} €/{unit}
        </T>
        {e.full_tank ? null : <StampBadge text="Partiel" color={Paper.warning} rotate={3} />}
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="muted" numberOfLines={1} style={{ flex: 1 }}>
          {formatKm(e.mileage)}
          {e.station_name || e.address ? ` · ${e.station_name ?? e.address}` : ''}
        </T>
        {consumption != null ? (
          <T variant="ink" style={{ fontWeight: '700' }}>
            {formatNumber(consumption, 1)} {unit}/100
          </T>
        ) : null}
      </Row>
    </EditableCard>
  );
}

/** Entretien : date, kilométrage, coût, opérations cochées, garage et prochaine échéance. */
export function MaintenanceRow({ e, onPress }: { e: MaintenanceEntry; onPress: () => void }) {
  const ops = (JSON.parse(e.operations) as string[]).map(operationLabel);
  return (
    <EditableCard onPress={onPress}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" style={{ fontSize: 13, color: Paper.text }}>
          {formatDate(e.date)} · {formatKm(e.mileage)}
        </T>
        <T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{formatEuro(e.cost)}</T>
      </Row>
      {ops.map((op) => (
        <T key={op} variant="ink">✓ {op}</T>
      ))}
      <T variant="muted">
        {e.garage ? e.garage : ''}
        {e.next_due_mileage ? `${e.garage ? ' · ' : ''}prochain à ${formatKm(e.next_due_mileage)}` : ''}
        {e.next_due_date ? ` · avant le ${formatDate(e.next_due_date)}` : ''}
      </T>
    </EditableCard>
  );
}

/** Panne / réparation : date, statut, intitulé, total (main-d'œuvre + pièces), diagnostic, garage. */
export function RepairRow({ r, onPress }: { r: RepairWithTotal; onPress: () => void }) {
  const total = (r.labor_cost ?? 0) + r.parts_total;
  const repaired = r.status === 'repare';
  return (
    <EditableCard onPress={onPress}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" style={{ fontSize: 13, color: Paper.text }}>
          {formatDate(r.date)} · {formatKm(r.mileage)}
        </T>
        <StampBadge
          text={repaired ? 'Réparé' : 'En cours'}
          color={repaired ? Paper.success : Paper.danger}
          rotate={repaired ? -4 : 3}
        />
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="subtitle" style={{ flex: 1 }} numberOfLines={1}>{r.title}</T>
        <T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{formatEuro(total)}</T>
      </Row>
      {r.diagnosis ? <T variant="ink" numberOfLines={2}>{r.diagnosis}</T> : null}
      {r.garage ? <T variant="muted">{r.garage}</T> : null}
    </EditableCard>
  );
}

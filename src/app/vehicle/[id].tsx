import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChartIcon, PlusIcon, PumpIcon } from '@/components/icons';
import {
  Card,
  EmptyState,
  Fab,
  IconButton,
  InfoLine,
  Loading,
  PaperPage,
  Row,
  SectionTitle,
  StampBadge,
  T,
  TapedPhoto,
} from '@/components/ui';
import { Fonts, MarginInset, Paper, Radius, Spacing, useTheme } from '@/constants/theme';
import {
  getLastMileage,
  getVehicle,
  lastOperations,
  listFuel,
  listMaintenance,
  listRepairs,
} from '@/db/repo';
import { useFocusData } from '@/hooks/use-focus-data';
import { fuelLabel, operationLabel, quantityUnit, USAGES } from '@/lib/constants';
import { formatDate, formatEuro, formatKm, formatNumber, fromIsoDate } from '@/lib/format';
import { computeConsumption, detectGaps } from '@/lib/stats';
import type { FuelEntry, MaintenanceEntry, RepairWithTotal } from '@/lib/types';

type Tab = 'fuel' | 'maintenance' | 'repairs';

const TABS: { value: Tab; label: string; fab: string }[] = [
  { value: 'fuel', label: 'Pleins', fab: 'Plein' },
  { value: 'maintenance', label: 'Entretiens', fab: 'Entretien' },
  { value: 'repairs', label: 'Pannes', fab: 'Panne' },
];

type ListEntry =
  | (FuelEntry & { kind: 'fuel' })
  | (MaintenanceEntry & { kind: 'maintenance' })
  | (RepairWithTotal & { kind: 'repairs' });

const EMPTY: Record<Tab, { title: string; hint: string }> = {
  fuel: { title: 'Aucun plein', hint: 'Ajoutez vos pleins pour suivre la consommation et le budget carburant.' },
  maintenance: { title: 'Aucun entretien', hint: "Vidange, filtres, freins… gardez l'historique complet." },
  repairs: { title: 'Aucune panne', hint: 'Notez pannes, diagnostics, pièces changées et coûts.' },
};

const Gap = () => <View style={{ height: Spacing.lg }} />;

/** Opérations dont on affiche toujours le dernier remplacement. */
const TRACKED_OPS = ['vidange', 'filtre_huile', 'filtre_air', 'filtre_habitacle', 'filtre_gazole', 'filtre_essence'];

export default function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(id);
  const db = useSQLiteContext();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('fuel');

  const { data, error } = useFocusData(
    useCallback(async () => {
      const [vehicle, fuel, maintenance, repairs, lastMileage, lastOps] = await Promise.all([
        getVehicle(db, vehicleId),
        listFuel(db, vehicleId),
        listMaintenance(db, vehicleId),
        listRepairs(db, vehicleId),
        getLastMileage(db, vehicleId),
        lastOperations(db, vehicleId),
      ]);
      return { vehicle, fuel, maintenance, repairs, lastMileage, lastOps };
    }, [db, vehicleId]),
  );

  if (error) return <PaperPage><EmptyState title="Lecture impossible" hint={error.message} /></PaperPage>;
  if (!data) return <Loading />;
  const { vehicle: v, fuel, maintenance, repairs, lastMileage, lastOps } = data;
  if (!v) return <EmptyState title="Véhicule introuvable" />;

  const unit = quantityUnit(v.fuel_type);
  const consumption = computeConsumption(fuel, new Set(detectGaps(fuel).map((g) => g.entryId)));
  const consumptionById = new Map(consumption.segments.map((s) => [s.entryId, s.consumption]));
  const fuelCost = fuel.reduce((s, e) => s + e.total_price, 0);
  const maintenanceCost = maintenance.reduce((s, e) => s + (e.cost ?? 0), 0);
  const repairCost = repairs.reduce((s, r) => s + (r.labor_cost ?? 0) + r.parts_total, 0);
  const totalCost = fuelCost + maintenanceCost + repairCost;
  const firstMileage = Math.min(
    ...[v.initial_mileage, ...fuel.map((e) => e.mileage), ...maintenance.map((e) => e.mileage), ...repairs.map((r) => r.mileage)].filter(
      (x): x is number => x != null,
    ),
  );
  const distance = lastMileage != null && Number.isFinite(firstMileage) ? lastMileage - firstMileage : 0;

  const dueAlerts = computeDueAlerts(maintenance, lastMileage);
  const openRepairs = repairs.filter((r) => r.status === 'en_cours').length;
  const currentTab = TABS.find((t) => t.value === tab)!;
  const entries: ListEntry[] =
    tab === 'fuel'
      ? fuel.map((e) => ({ ...e, kind: 'fuel' as const }))
      : tab === 'maintenance'
        ? maintenance.map((e) => ({ ...e, kind: 'maintenance' as const }))
        : repairs.map((r) => ({ ...r, kind: 'repairs' as const }));

  const openForm = (kind: Tab, entryId?: number) => {
    const pathname = kind === 'fuel' ? '/fuel-form' : kind === 'maintenance' ? '/maintenance-form' : '/repair-form';
    router.push({ pathname, params: entryId ? { vehicleId: String(vehicleId), id: String(entryId) } : { vehicleId: String(vehicleId) } });
  };

  return (
    <PaperPage>
      <Stack.Screen
        options={{
          title: v.name,
          headerRight: () => (
            <Pressable
              hitSlop={10}
              onPress={() => router.push({ pathname: '/vehicle-form', params: { id: String(vehicleId) } })}>
              <T style={{ fontFamily: Fonts.typewriter, fontSize: 14, color: c.ink, letterSpacing: 1 }}>MODIFIER</T>
            </Pressable>
          ),
        }}
      />
      <FlatList<ListEntry>
        data={entries}
        keyExtractor={(item) => `${item.kind}-${item.id}`}
        initialNumToRender={8}
        windowSize={7}
        contentContainerStyle={{
          paddingLeft: MarginInset,
          paddingRight: Spacing.lg,
          paddingTop: Spacing.lg,
          paddingBottom: insets.bottom + 110,
        }}
        ItemSeparatorComponent={Gap}
        ListHeaderComponent={
          <View style={{ gap: Spacing.lg, marginBottom: Spacing.lg }}>
            {/* Identité */}
            {v.photo_uri ? <TapedPhoto uri={v.photo_uri} width="88%" height={200} rotate={-1.5} /> : null}
            <Card>
              <View style={{ gap: 2 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <T variant="title" style={{ flex: 1 }}>{[v.brand, v.model].filter(Boolean).join(' ') || v.name}</T>
                  {v.usage === 'pro' ? <StampBadge text="Pro" rotate={-6} /> : null}
                </Row>
                <InfoLine label="Immatriculation" value={v.plate ?? '—'} />
                <InfoLine label="VIN" value={v.vin ?? '—'} />
                <InfoLine label="Carburant" value={fuelLabel(v.fuel_type)} />
                {v.year ? <InfoLine label="Année" value={String(v.year)} /> : null}
                {v.first_registration ? <InfoLine label="1re mise en circulation" value={formatDate(v.first_registration)} /> : null}
                <InfoLine label="Usage" value={USAGES.find((u) => u.value === v.usage)?.label ?? v.usage} />
                <InfoLine label="Kilométrage actuel" value={formatKm(lastMileage)} />
              </View>
            </Card>

            {/* Accès rapides */}
            <Row style={{ gap: Spacing.sm }}>
              <IconButton
                label="Analyse du véhicule"
                icon={(col) => <ChartIcon color={col} />}
                style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/analysis', params: { vehicleId: String(vehicleId) } })}
              />
              <IconButton
                label="Registre carburant"
                icon={(col) => <PumpIcon color={col} />}
                style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/fuel-list', params: { vehicleId: String(vehicleId) } })}
              />
              <IconButton
                label="Ajouter un plein"
                variant="primary"
                icon={(col) => <PlusIcon color={col} />}
                style={{ flex: 1 }}
                onPress={() => openForm('fuel')}
              />
            </Row>

            {/* Alertes */}
            {dueAlerts.length > 0 || openRepairs > 0 ? (
              <Card style={{ transform: [{ rotate: '0.6deg' }] }}>
                <T style={{ fontFamily: Fonts.typewriter, fontSize: 13, color: c.danger, letterSpacing: 1 }}>À NE PAS OUBLIER</T>
                {dueAlerts.map((a, i) => (
                  <T key={i} style={{ color: a.overdue ? c.danger : c.warning }}>
                    {a.overdue ? '⚠️ En retard : ' : '⏰ Bientôt : '}
                    {a.label}
                  </T>
                ))}
                {openRepairs > 0 ? (
                  <T style={{ color: c.warning }}>🔧 {openRepairs} réparation(s) en cours</T>
                ) : null}
              </Card>
            ) : null}

            {/* Statistiques */}
            <Card>
              <T style={{ fontFamily: Fonts.title, fontSize: 21 }}>Relevé</T>
              <InfoLine
                label="Conso. moyenne"
                value={consumption.average != null ? `${formatNumber(consumption.average, 1)} ${unit}/100 km` : '—'}
              />
              <InfoLine label="Carburant" value={formatEuro(fuelCost)} />
              <InfoLine label="Entretiens" value={formatEuro(maintenanceCost)} />
              <InfoLine label="Réparations" value={formatEuro(repairCost)} />
              <InfoLine label="Distance suivie" value={formatKm(distance)} />
              <InfoLine label="Coût au km" value={distance > 0 ? `${formatNumber(totalCost / distance, 3)} €` : '—'} />
              <View style={{ height: 1.5, backgroundColor: c.text, opacity: 0.6, marginTop: 4 }} />
              <InfoLine label="TOTAL" value={<T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{formatEuro(totalCost)}</T>} />
            </Card>

            {/* Derniers filtres / vidange */}
            {lastOps.size > 0 ? (
              <Card>
                <T style={{ fontFamily: Fonts.title, fontSize: 21 }}>Derniers remplacements</T>
                {TRACKED_OPS.filter((op) => lastOps.has(op)).map((op) => {
                  const o = lastOps.get(op)!;
                  return (
                    <InfoLine
                      key={op}
                      label={operationLabel(op)}
                      value={`${formatDate(o.date)} · ${formatKm(o.mileage)}${lastMileage != null ? ` (il y a ${formatKm(lastMileage - o.mileage)})` : ''}`}
                    />
                  );
                })}
              </Card>
            ) : null}

            {/* Onglets */}
            <View style={styles.segment}>
              {TABS.map((t, i) => {
                const on = t.value === tab;
                const count = t.value === 'fuel' ? fuel.length : t.value === 'maintenance' ? maintenance.length : repairs.length;
                return (
                  <Pressable
                    key={t.value}
                    onPress={() => setTab(t.value)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={[
                      styles.segmentItem,
                      { backgroundColor: Paper.tabs[i], marginTop: on ? 0 : 6, opacity: on ? 1 : 0.75 },
                    ]}>
                    <T style={{ fontFamily: on ? Fonts.handBold : Fonts.hand, fontSize: 16, color: c.text }}>
                      {t.label} ({count})
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState title={EMPTY[tab].title} hint={EMPTY[tab].hint} />}
        ListFooterComponent={
          v.notes ? (
            <View style={{ marginTop: Spacing.lg, gap: Spacing.sm }}>
              <SectionTitle>Notes</SectionTitle>
              <T variant="muted">{v.notes}</T>
            </View>
          ) : undefined
        }
        renderItem={({ item }) =>
          item.kind === 'fuel' ? (
            <FuelRow e={item} consumption={consumptionById.get(item.id)} onPress={() => openForm('fuel', item.id)} />
          ) : item.kind === 'maintenance' ? (
            <MaintenanceRow e={item} onPress={() => openForm('maintenance', item.id)} />
          ) : (
            <RepairRow r={item} onPress={() => openForm('repairs', item.id)} />
          )
        }
      />

      <Fab label={currentTab.fab} onPress={() => openForm(tab)} />
    </PaperPage>
  );
}

// ---------- Échéances ----------

function computeDueAlerts(entries: MaintenanceEntry[], lastMileage: number | null) {
  const alerts: { label: string; overdue: boolean }[] = [];
  const today = new Date();
  const seen = new Set<string>();
  // Seule l'échéance la plus récente de chaque combinaison d'opérations compte.
  for (const e of entries) {
    const key = e.operations;
    if (seen.has(key)) continue;
    seen.add(key);
    const ops = (JSON.parse(e.operations) as string[]).map(operationLabel).join(', ');
    if (e.next_due_mileage != null && lastMileage != null) {
      const remaining = e.next_due_mileage - lastMileage;
      if (remaining <= 1000) {
        alerts.push({
          label: `${ops} à ${formatKm(e.next_due_mileage)}${remaining > 0 ? ` (dans ${formatKm(remaining)})` : ''}`,
          overdue: remaining <= 0,
        });
        continue;
      }
    }
    if (e.next_due_date) {
      const days = Math.round((fromIsoDate(e.next_due_date).getTime() - today.getTime()) / 86_400_000);
      if (days <= 30) {
        alerts.push({ label: `${ops} le ${formatDate(e.next_due_date)}`, overdue: days < 0 });
      }
    }
  }
  return alerts;
}

// ---------- Lignes ----------

/** Entrée de registre : une fiche cliquable. */
function ListItem({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityHint="Ouvre la saisie pour la corriger" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card>
        {children}
        <T style={{ fontFamily: Fonts.typewriter, fontSize: 11, color: Paper.textSecondary, alignSelf: 'flex-end', letterSpacing: 1 }}>
          ✎ MODIFIER
        </T>
      </Card>
    </Pressable>
  );
}

function FuelRow({ e, consumption, onPress }: { e: FuelEntry; consumption?: number; onPress: () => void }) {
  const unit = quantityUnit(e.fuel_type);
  return (
    <ListItem onPress={onPress}>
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
    </ListItem>
  );
}

function MaintenanceRow({ e, onPress }: { e: MaintenanceEntry; onPress: () => void }) {
  const ops = (JSON.parse(e.operations) as string[]).map(operationLabel);
  return (
    <ListItem onPress={onPress}>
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
    </ListItem>
  );
}

function RepairRow({ r, onPress }: { r: RepairWithTotal; onPress: () => void }) {
  const total = (r.labor_cost ?? 0) + r.parts_total;
  return (
    <ListItem onPress={onPress}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" style={{ fontSize: 13, color: Paper.text }}>
          {formatDate(r.date)} · {formatKm(r.mileage)}
        </T>
        <StampBadge
          text={r.status === 'repare' ? 'Réparé' : 'En cours'}
          color={r.status === 'repare' ? Paper.success : Paper.danger}
          rotate={r.status === 'repare' ? -4 : 3}
        />
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="subtitle" style={{ flex: 1 }} numberOfLines={1}>{r.title}</T>
        <T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{formatEuro(total)}</T>
      </Row>
      {r.diagnosis ? <T variant="ink" numberOfLines={2}>{r.diagnosis}</T> : null}
      {r.garage ? <T variant="muted">{r.garage}</T> : null}
    </ListItem>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', gap: 4, marginTop: Spacing.sm, alignItems: 'flex-end' },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomLeftRadius: Radius,
    borderBottomRightRadius: Radius,
    elevation: 1,
  },
});

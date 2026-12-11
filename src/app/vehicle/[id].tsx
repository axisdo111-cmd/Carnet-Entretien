/**
 * Écran « fiche véhicule » : identité, accès rapides (analyse, carburant, ajout), échéances,
 * relevé des coûts, derniers remplacements et historique en trois intercalaires.
 *
 * L'historique de chaque intercalaire est un Rolodex : la fiche la plus récente en tête,
 * les bandeaux des suivantes en dessous ; on glisse vers le haut pour remonter le temps.
 * Seules ces trois fiches sont dessinées, ce qui garde l'écran fluide avec des centaines de pleins.
 */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Card,
  ChartIcon,
  EmptyState,
  Fab,
  IconButton,
  InfoLine,
  Loading,
  PaperPage,
  PlusIcon,
  PumpIcon,
  Rolodex,
  Row,
  SectionTitle,
  StampBadge,
  T,
  TapedPhoto,
} from '@/components/ui';
import {
  EntryStrip,
  fuelStrip,
  FuelRow,
  maintenanceStrip,
  MaintenanceRow,
  repairStrip,
  RepairRow,
} from '@/components/vehicle/entry-rows';
import { TabDividers } from '@/components/vehicle/tab-dividers';
import { Fonts, MarginInset, Spacing, useTheme } from '@/constants/theme';
import { getLastMileage, getVehicle, lastOperations, listFuel, listMaintenance, listRepairs } from '@/db';
import { useFocusData } from '@/hooks/use-focus-data';
import { fuelLabel, operationLabel, quantityUnit, USAGES } from '@/lib/constants';
import { computeDueAlerts } from '@/lib/due-alerts';
import { formatDate, formatEuro, formatKm, formatNumber } from '@/lib/format';
import { computeConsumption, detectGaps } from '@/lib/stats';
import type { FuelEntry, MaintenanceEntry, RepairWithTotal } from '@/lib/types';

/** Intercalaire affiché. */
type Tab = 'fuel' | 'maintenance' | 'repairs';

/** Libellé de l'intercalaire, du tampon d'ajout et d'une fiche (compteur du Rolodex). */
const TABS: { value: Tab; label: string; fab: string; noun: string }[] = [
  { value: 'fuel', label: 'Pleins', fab: 'Plein', noun: 'Plein' },
  { value: 'maintenance', label: 'Entretiens', fab: 'Entretien', noun: 'Entretien' },
  { value: 'repairs', label: 'Pannes', fab: 'Panne', noun: 'Panne' },
];

/** Message affiché quand l'intercalaire est vide. */
const EMPTY: Record<Tab, { title: string; hint: string }> = {
  fuel: { title: 'Aucun plein', hint: 'Ajoutez vos pleins pour suivre la consommation et le budget carburant.' },
  maintenance: { title: 'Aucun entretien', hint: "Vidange, filtres, freins… gardez l'historique complet." },
  repairs: { title: 'Aucune panne', hint: 'Notez pannes, diagnostics, pièces changées et coûts.' },
};

/** Formulaire de saisie de chaque type d'élément. */
const FORM_PATH: Record<Tab, '/fuel-form' | '/maintenance-form' | '/repair-form'> = {
  fuel: '/fuel-form',
  maintenance: '/maintenance-form',
  repairs: '/repair-form',
};

/** Opérations dont on affiche toujours le dernier remplacement. */
const TRACKED_OPS = ['vidange', 'filtre_huile', 'filtre_air', 'filtre_habitacle', 'filtre_gazole', 'filtre_essence'];

/** Élément de l'historique, étiqueté par son type pour choisir la bonne fiche. */
type ListEntry =
  | (FuelEntry & { kind: 'fuel' })
  | (MaintenanceEntry & { kind: 'maintenance' })
  | (RepairWithTotal & { kind: 'repairs' });

/** Clé unique d'un élément de l'historique, tous types confondus. */
const entryKey = (item: ListEntry) => `${item.kind}-${item.id}`;

/** Bandeau « date · dépense » d'un élément, sous la fiche de tête du Rolodex. */
function renderStrip(item: ListEntry) {
  const content = item.kind === 'fuel' ? fuelStrip(item) : item.kind === 'maintenance' ? maintenanceStrip(item) : repairStrip(item);
  return <EntryStrip {...content} />;
}

/** Écran de la fiche d'un véhicule (route `/vehicle/[id]`). */
export default function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(id);
  const db = useSQLiteContext();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('fuel');

  // Rechargé à chaque retour sur l'écran (après un ajout ou une correction).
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

  // --- Relevé ---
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
  const counts: Record<Tab, number> = { fuel: fuel.length, maintenance: maintenance.length, repairs: repairs.length };

  /** Ouvre le formulaire du type donné : en création, ou en correction si `entryId` est fourni. */
  const openForm = (kind: Tab, entryId?: number) => {
    const params = entryId ? { vehicleId: String(vehicleId), id: String(entryId) } : { vehicleId: String(vehicleId) };
    router.push({ pathname: FORM_PATH[kind], params });
  };

  return (
    <PaperPage>
      <Stack.Screen
        options={{
          title: v.name,
          headerRight: () => (
            <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/vehicle-form', params: { id: String(vehicleId) } })}>
              <T style={{ fontFamily: Fonts.typewriter, fontSize: 14, color: c.ink, letterSpacing: 1 }}>MODIFIER</T>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={{
          paddingLeft: MarginInset,
          paddingRight: Spacing.lg,
          paddingTop: Spacing.lg,
          paddingBottom: insets.bottom + 110,
          gap: Spacing.lg,
        }}>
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

        {/* Échéances et réparations en cours */}
        {dueAlerts.length > 0 || openRepairs > 0 ? (
          <Card style={{ transform: [{ rotate: '0.6deg' }] }}>
            <T style={{ fontFamily: Fonts.typewriter, fontSize: 13, color: c.danger, letterSpacing: 1 }}>À NE PAS OUBLIER</T>
            {dueAlerts.map((a, i) => (
              <T key={i} style={{ color: a.overdue ? c.danger : c.warning }}>
                {a.overdue ? '⚠️ En retard : ' : '⏰ Bientôt : '}
                {a.label}
              </T>
            ))}
            {openRepairs > 0 ? <T style={{ color: c.warning }}>🔧 {openRepairs} réparation(s) en cours</T> : null}
          </Card>
        ) : null}

        {/* Relevé des coûts */}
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

        <TabDividers tabs={TABS.map((t) => ({ value: t.value, label: t.label, count: counts[t.value] }))} value={tab} onChange={setTab} />

        {entries.length ? (
          <Rolodex<ListEntry>
            key={tab}
            items={entries}
            keyOf={entryKey}
            noun={currentTab.noun}
            renderStrip={renderStrip}
            renderCard={(item) =>
              item.kind === 'fuel' ? (
                <FuelRow e={item} consumption={consumptionById.get(item.id)} onPress={() => openForm('fuel', item.id)} />
              ) : item.kind === 'maintenance' ? (
                <MaintenanceRow e={item} onPress={() => openForm('maintenance', item.id)} />
              ) : (
                <RepairRow r={item} onPress={() => openForm('repairs', item.id)} />
              )
            }
          />
        ) : (
          <EmptyState title={EMPTY[tab].title} hint={EMPTY[tab].hint} />
        )}

        {v.notes ? (
          <View style={{ gap: Spacing.sm }}>
            <SectionTitle>Notes</SectionTitle>
            <T variant="muted">{v.notes}</T>
          </View>
        ) : null}
      </ScrollView>

      <Fab label={currentTab.fab} onPress={() => openForm(tab)} />
    </PaperPage>
  );
}

/**
 * Écran « Analyse & bilan » (route `/analysis`, paramètre facultatif `vehicleId`).
 *
 * Pour tous les véhicules ou un seul, sur 12 mois, 24 mois, 5 ans ou tout l'historique :
 * bilan chiffré, comparaison entre véhicules, graphiques mensuels ou liste, et extraction CSV.
 * Les calculs sont faits en mémoire par `lib/analytics`.
 */
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { ChartCard } from '@/components/analysis/chart-card';
import { MonthTable } from '@/components/analysis/month-table';
import { SummaryCard, VehicleComparison } from '@/components/analysis/summary-card';
import { SERIES_COLORS, TimeChart } from '@/components/analysis/time-chart';
import { Button, ChipSelect, EmptyState, FormScreen, Loading, SectionTitle, T } from '@/components/ui';
import { loadAnalysisData } from '@/db';
import { useFocusData } from '@/hooks/use-focus-data';
import {
  CO2_NOTE,
  exportHistoryCsv,
  exportMonthlyCsv,
  forVehicle,
  monthly,
  periodStart,
  summarize,
  type AnalysisInput,
} from '@/lib/analytics';
import { operationLabel, quantityUnit } from '@/lib/constants';
import { formatNumber, todayIso } from '@/lib/format';
import { csvName, shareCsv } from '@/lib/share';

/** Valeur du sélecteur de véhicule qui signifie « tous les véhicules ». */
const ALL = 'all';

/** Périodes proposées, en nombre de mois (« all » : tout l'historique). */
const PERIODS = [
  { value: '12', label: '12 mois' },
  { value: '24', label: '24 mois' },
  { value: '60', label: '5 ans' },
  { value: 'all', label: 'Tout' },
] as const;
type Period = (typeof PERIODS)[number]['value'];

/** Modes d'affichage du détail mensuel. */
const VIEWS = [
  { value: 'charts', label: 'Graphiques' },
  { value: 'list', label: 'Liste' },
] as const;

/** Montant arrondi à l'euro, pour les graduations et lectures du graphique des dépenses. */
const euro0 = (v: number) => `${formatNumber(v, 0)} €`;

/** Écran d'analyse. */
export default function AnalysisScreen() {
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const db = useSQLiteContext();
  const [target, setTarget] = useState<string>(params.vehicleId ?? ALL);
  const [period, setPeriod] = useState<Period>('12');
  const [view, setView] = useState<'charts' | 'list'>('charts');
  const [exporting, setExporting] = useState<string | null>(null);

  // Toutes les données, rechargées au retour sur l'écran ; le filtrage se fait en mémoire.
  const { data, error } = useFocusData(useCallback(() => loadAnalysisData(db), [db]));

  /** Données restreintes au véhicule choisi (ou toutes). */
  const scoped: AnalysisInput | null = useMemo(() => {
    if (!data) return null;
    return target === ALL ? data : forVehicle(data, Number(target));
  }, [data, target]);

  /** Premier mois inclus (« aaaa-mm »), ou `null` pour tout l'historique. */
  const from = period === 'all' ? null : periodStart(Number(period));
  const months = useMemo(() => (scoped ? monthly(scoped, from) : []), [scoped, from]);
  const summary = useMemo(() => (scoped ? summarize(scoped, from) : null), [scoped, from]);
  /** Bilan de chaque véhicule ayant de l'activité sur la période (comparaison). */
  const perVehicle = useMemo(
    () =>
      data && target === ALL
        ? data.vehicles
            .map((v) => ({ v, s: summarize(forVehicle(data, v.id), from) }))
            .filter((x) => x.s.fills > 0 || x.s.totalCost > 0)
        : [],
    [data, target, from],
  );

  if (error) return <EmptyState title="Lecture impossible" hint={error.message} />;
  if (!data || !scoped || !summary) return <Loading />;

  const vehicleName = target === ALL ? 'tous-vehicules' : (data.vehicles.find((v) => String(v.id) === target)?.name ?? 'vehicule');
  const unit = target === ALL ? 'L' : quantityUnit(scoped.vehicles[0]?.fuel_type ?? 'gazole');
  const periodLabel = PERIODS.find((p) => p.value === period)!.label;

  /**
   * Génère le CSV demandé et ouvre le menu de partage d'Android.
   *
   * @param kind `history` : historique complet réimportable ; `monthly` : bilan mensuel de la période.
   */
  const doExport = async (kind: 'history' | 'monthly') => {
    setExporting(kind);
    try {
      if (kind === 'history') {
        await shareCsv(csvName('carnet', vehicleName, todayIso()), exportHistoryCsv(scoped, operationLabel), 'Exporter l’historique');
      } else {
        await shareCsv(csvName('bilan-mensuel', vehicleName, periodLabel, todayIso()), exportMonthlyCsv(months), 'Exporter le bilan mensuel');
      }
    } catch (e) {
      Alert.alert('Export impossible', String(e));
    } finally {
      setExporting(null);
    }
  };

  /** Mois en abscisse des graphiques. */
  const m = months.map((r) => r.month);

  return (
    <FormScreen>
      <Stack.Screen options={{ title: 'Analyse' }} />

      <ChipSelect
        label="Véhicule"
        options={[{ value: ALL, label: 'Tous' }, ...data.vehicles.map((v) => ({ value: String(v.id), label: v.name }))]}
        value={target}
        onChange={setTarget}
      />
      <ChipSelect label="Période" options={[...PERIODS]} value={period} onChange={setPeriod} />

      {summary.fills === 0 && summary.totalCost === 0 ? (
        <EmptyState title="Rien à analyser" hint="Aucun plein ni dépense sur cette période." />
      ) : (
        <>
          <SummaryCard s={summary} unit={unit} names={new Map(data.vehicles.map((v) => [v.id, v.name]))} />

          {target === ALL && perVehicle.length > 1 ? <VehicleComparison rows={perVehicle} /> : null}

          <ChipSelect options={[...VIEWS]} value={view} onChange={setView} />

          {view === 'charts' ? (
            <>
              <ChartCard title="Dépenses par mois (€)">
                <TimeChart
                  months={m}
                  kind="bar"
                  series={[
                    { name: 'Carburant', color: SERIES_COLORS[0] },
                    { name: 'Entretien & réparations', color: SERIES_COLORS[1] },
                  ]}
                  values={[months.map((r) => r.fuelCost), months.map((r) => r.otherCost)]}
                  format={euro0}
                />
              </ChartCard>
              <ChartCard title="Kilomètres parcourus par mois (km)">
                <TimeChart
                  months={m}
                  kind="bar"
                  series={[{ name: 'Distance', color: SERIES_COLORS[0] }]}
                  values={[months.map((r) => r.distance)]}
                  format={(v) => `${formatNumber(v, 0)} km`}
                />
              </ChartCard>
              <ChartCard title={`Consommation moyenne par mois (${unit}/100 km)`}>
                <TimeChart
                  months={m}
                  kind="line"
                  series={[{ name: 'Consommation', color: SERIES_COLORS[0] }]}
                  values={[months.map((r) => r.consumption)]}
                  format={(v) => formatNumber(v, 1)}
                />
              </ChartCard>
              <ChartCard title={`Prix moyen payé (€/${unit})`}>
                <TimeChart
                  months={m}
                  kind="line"
                  series={[{ name: 'Prix', color: SERIES_COLORS[0] }]}
                  values={[months.map((r) => r.avgPrice)]}
                  format={(v) => formatNumber(v, 3)}
                />
              </ChartCard>
              <ChartCard title="CO₂ émis par mois (kg)" note={CO2_NOTE}>
                <TimeChart
                  months={m}
                  kind="bar"
                  series={[{ name: 'CO₂', color: SERIES_COLORS[0] }]}
                  values={[months.map((r) => r.co2)]}
                  format={(v) => `${formatNumber(v, 0)} kg`}
                />
              </ChartCard>
            </>
          ) : (
            <MonthTable rows={months} unit={unit} />
          )}
        </>
      )}

      <SectionTitle>Extraction</SectionTitle>
      <T variant="muted">
        {target === ALL ? 'Tous les véhicules' : `Véhicule « ${vehicleName} »`} — fichiers CSV lisibles par Excel ou
        LibreOffice. L’historique complet peut être réimporté dans Carnet Auto.
      </T>
      <Button title="Historique complet (CSV)" onPress={() => doExport('history')} loading={exporting === 'history'} />
      <Button
        title={`Bilan mensuel · ${periodLabel} (CSV)`}
        variant="secondary"
        onPress={() => doExport('monthly')}
        loading={exporting === 'monthly'}
        disabled={months.length === 0}
      />
    </FormScreen>
  );
}

import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { SERIES_COLORS, TimeChart, monthLabel } from '@/components/charts';
import { Button, Card, ChipSelect, EmptyState, FormScreen, InfoLine, Loading, Row, SectionTitle, T } from '@/components/ui';
import { Fonts, Paper, Spacing } from '@/constants/theme';
import { loadAnalysisData } from '@/db/repo';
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
  type MonthRow,
  type Summary,
} from '@/lib/analytics';
import { operationLabel, quantityUnit } from '@/lib/constants';
import { formatDate, formatEuro, formatKm, formatNumber, todayIso } from '@/lib/format';
import { csvName, shareCsv } from '@/lib/share';

const ALL = 'all';

const PERIODS = [
  { value: '12', label: '12 mois' },
  { value: '24', label: '24 mois' },
  { value: '60', label: '5 ans' },
  { value: 'all', label: 'Tout' },
] as const;
type Period = (typeof PERIODS)[number]['value'];

const VIEWS = [
  { value: 'charts', label: 'Graphiques' },
  { value: 'list', label: 'Liste' },
] as const;

const euro0 = (v: number) => `${formatNumber(v, 0)} €`;

function formatCo2(kg: number): string {
  return kg >= 1000 ? `${formatNumber(kg / 1000, 2)} t` : `${formatNumber(kg, 0)} kg`;
}

export default function AnalysisScreen() {
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const db = useSQLiteContext();
  const [target, setTarget] = useState<string>(params.vehicleId ?? ALL);
  const [period, setPeriod] = useState<Period>('12');
  const [view, setView] = useState<'charts' | 'list'>('charts');
  const [exporting, setExporting] = useState<string | null>(null);

  const { data, error } = useFocusData(useCallback(() => loadAnalysisData(db), [db]));

  const scoped: AnalysisInput | null = useMemo(() => {
    if (!data) return null;
    return target === ALL ? data : forVehicle(data, Number(target));
  }, [data, target]);

  const from = period === 'all' ? null : periodStart(Number(period));
  const months = useMemo(() => (scoped ? monthly(scoped, from) : []), [scoped, from]);
  const summary = useMemo(() => (scoped ? summarize(scoped, from) : null), [scoped, from]);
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

          {target === ALL && perVehicle.length > 1 ? <Comparison rows={perVehicle} /> : null}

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

function SummaryCard({ s, unit, names }: { s: Summary; unit: string; names: Map<number, string> }) {
  return (
    <Card>
      <T style={{ fontFamily: Fonts.title, fontSize: 22 }}>Bilan</T>
      <InfoLine label="Distance" value={formatKm(s.distance)} />
      <InfoLine label={`Carburant (${unit})`} value={formatNumber(s.quantity, 0)} />
      <InfoLine label="Consommation" value={s.consumption != null ? `${formatNumber(s.consumption, 2)} ${unit}/100 km` : '—'} />
      <InfoLine label={`Prix moyen`} value={s.avgPrice != null ? `${formatNumber(s.avgPrice, 3)} €/${unit}` : '—'} />
      <InfoLine label="Carburant / km" value={s.fuelCostPerKm != null ? `${formatNumber(s.fuelCostPerKm, 3)} €` : '—'} />
      <InfoLine label="Coût total / km" value={s.totalCostPerKm != null ? `${formatNumber(s.totalCostPerKm, 3)} €` : '—'} />
      <InfoLine label={`Distance / ${unit}`} value={s.kmPerUnit != null ? `${formatNumber(s.kmPerUnit, 1)} km` : '—'} />
      <InfoLine label="Distance / €" value={s.kmPerEuro != null ? `${formatNumber(s.kmPerEuro, 1)} km` : '—'} />
      <InfoLine label="Dépense carburant" value={formatEuro(s.fuelCost)} />
      <InfoLine label="Entretien & réparations" value={formatEuro(s.otherCost)} />
      <InfoLine label="CO₂ émis" value={`${formatCo2(s.co2)}${s.co2PerKm != null ? ` · ${formatNumber(s.co2PerKm, 0)} g/km` : ''}`} />
      <View style={{ height: 1.5, backgroundColor: Paper.text, opacity: 0.6, marginTop: 4 }} />
      <InfoLine label="TOTAL" value={<T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{formatEuro(s.totalCost)}</T>} />
      {s.gaps.length ? (
        <T variant="muted" style={{ color: Paper.warning, marginTop: Spacing.sm }}>
          {`Historique incomplet : ${s.gaps.length} interruption${s.gaps.length > 1 ? 's' : ''} (pleins non saisis), exclue${s.gaps.length > 1 ? 's' : ''} des calculs — `}
          {s.gaps
            .map((g) => `${names.get(g.vehicleId) ?? ''} ${formatDate(g.date)} : ${formatKm(g.distance)}`)
            .join(' ; ')}
        </T>
      ) : null}
    </Card>
  );
}

function Comparison({ rows }: { rows: { v: { id: number; name: string }; s: Summary }[] }) {
  return (
    <Card>
      <T style={{ fontFamily: Fonts.title, fontSize: 22 }}>Par véhicule</T>
      {rows.map(({ v, s }) => (
        <View key={v.id} style={{ marginTop: Spacing.sm }}>
          <T variant="subtitle">{v.name}</T>
          <InfoLine label="Distance" value={formatKm(s.distance)} />
          <InfoLine label="Consommation" value={s.consumption != null ? `${formatNumber(s.consumption, 2)} L/100` : '—'} />
          <InfoLine label="Carburant / km" value={s.fuelCostPerKm != null ? `${formatNumber(s.fuelCostPerKm, 3)} €` : '—'} />
          <InfoLine label="Distance / L · / €" value={`${s.kmPerUnit != null ? formatNumber(s.kmPerUnit, 1) : '—'} km · ${s.kmPerEuro != null ? formatNumber(s.kmPerEuro, 1) : '—'} km`} />
          <InfoLine label="Dépenses" value={formatEuro(s.totalCost)} />
          <InfoLine label="CO₂" value={formatCo2(s.co2)} />
        </View>
      ))}
    </Card>
  );
}

function ChartCard({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <Card>
      <T style={{ fontFamily: Fonts.title, fontSize: 20 }}>{title}</T>
      {children}
      {note ? <Text style={{ fontFamily: Fonts.hand, fontSize: 13, color: Paper.textSecondary, marginTop: 4 }}>{note}</Text> : null}
    </Card>
  );
}

/** Vue liste : un mois par ligne, du plus récent au plus ancien. */
function MonthTable({ rows, unit }: { rows: MonthRow[]; unit: string }) {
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
          <InfoLine label={`Carburant`} value={`${formatNumber(r.quantity, 1)} ${unit} · ${formatEuro(r.fuelCost)}`} />
          {r.otherCost ? <InfoLine label="Entretien & réparations" value={formatEuro(r.otherCost)} /> : null}
          <InfoLine label="Consommation" value={r.consumption != null ? `${formatNumber(r.consumption, 2)} ${unit}/100` : '—'} />
          <InfoLine label="Prix moyen" value={r.avgPrice != null ? `${formatNumber(r.avgPrice, 3)} €/${unit}` : '—'} />
          <InfoLine label="CO₂" value={formatCo2(r.co2)} />
        </Card>
      ))}
    </>
  );
}

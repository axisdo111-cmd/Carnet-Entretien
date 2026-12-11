/**
 * Écran d'import d'un historique CSV (route `/import`, en modale).
 *
 * 1. choix du fichier ; 2. aperçu par véhicule du fichier, avec destination à choisir
 * (véhicule existant ou nouveau) ; 3. import, doublons ignorés, et bilan.
 */
import { File } from 'expo-file-system';
import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { Button, Card, ChipSelect, FormScreen, InfoLine, SectionTitle, T } from '@/components/ui';
import { Fonts, Paper, Spacing } from '@/constants/theme';
import { importRows, listVehicles, type ImportReport, type ImportTarget, type VehicleSummary } from '@/db';
import { FUEL_TYPES } from '@/lib/constants';
import { groupByVehicle, parseCsv, type ParseResult, type VehicleGroup } from '@/lib/csv-import';
import { readText } from '@/lib/files';
import { formatDate, formatKm } from '@/lib/format';
import type { FuelType } from '@/lib/types';

/** Valeur de destination qui signifie « créer un nouveau véhicule ». */
const NEW = 'new';

/** Destination choisie pour un véhicule du fichier. */
interface Choice {
  /** id du véhicule existant, ou NEW */
  target: string;
  /** Carburant du véhicule à créer. */
  fuel: FuelType;
}

/** Écran d'import CSV. */
export default function ImportScreen() {
  const db = useSQLiteContext();
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [groups, setGroups] = useState<VehicleGroup[]>([]);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);

  useEffect(() => {
    listVehicles(db).then(setVehicles);
  }, [db]);

  /**
   * Ouvre le sélecteur de fichiers, lit et analyse le CSV, puis propose pour chaque véhicule
   * du fichier le véhicule existant de même nom, ou à défaut d'en créer un.
   */
  const pick = async () => {
    let picked: File;
    try {
      const res = await File.pickFileAsync({
        mimeTypes: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', '*/*'],
      });
      if (res.canceled || !res.result) return;
      picked = res.result;
    } catch (e) {
      Alert.alert('Sélection impossible', String(e));
      return;
    }
    try {
      const file = picked;
      const text = await file.text().catch(() => readText(file.uri));
      const result = parseCsv(text);
      const gs = groupByVehicle(result.rows);
      // Le sélecteur Android renvoie parfois un identifiant (« document:33 ») au lieu du nom.
      setFileName(/\.(csv|txt)$/i.test(picked.name) ? picked.name : 'Fichier sélectionné');
      setParsed(result);
      setGroups(gs);
      setReport(null);
      // Association automatique par nom identique (casse ignorée), sinon création.
      const initial: Record<string, Choice> = {};
      for (const g of gs) {
        const same = vehicles.find((v) => v.name.trim().toLowerCase() === g.name.trim().toLowerCase());
        initial[g.name] = { target: same ? String(same.id) : NEW, fuel: same?.fuel_type ?? 'gazole' };
      }
      setChoices(initial);
    } catch (e) {
      Alert.alert('Lecture impossible', String(e));
    }
  };

  /** Importe les lignes vers les destinations choisies et affiche le bilan. */
  const run = async () => {
    if (!parsed) return;
    setBusy(true);
    try {
      const targets = new Map<string, ImportTarget>();
      for (const g of groups) {
        const c = choices[g.name];
        targets.set(g.name, c.target === NEW ? { create: { name: g.name, fuel_type: c.fuel } } : { vehicleId: Number(c.target) });
      }
      const r = await importRows(db, parsed.rows, targets);
      setReport(r);
      setParsed(null);
      setVehicles(await listVehicles(db));
    } catch (e) {
      Alert.alert("Échec de l'import", `Aucune donnée n'a été enregistrée.\n\n${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const vehicleOptions = [
    { value: NEW, label: 'Nouveau véhicule' },
    ...vehicles.map((v) => ({ value: String(v.id), label: v.name })),
  ];

  return (
    <FormScreen>
      <Stack.Screen options={{ title: 'Importer un CSV' }} />

      <T variant="muted">
        {"Reprenez l'historique d'un autre carnet : fichier CSV avec au minimum les colonnes Date et Kilométrage, " +
          'et pour les pleins Volume, Prix et/ou Dépense. Les lignes déjà présentes sont ignorées.'}
      </T>
      <Button title={fileName ? 'Choisir un autre fichier' : 'Choisir le fichier CSV'} variant={fileName ? 'secondary' : 'primary'} onPress={pick} />

      {report ? (
        <Card style={{ transform: [{ rotate: '-0.5deg' }] }}>
          <T style={{ fontFamily: Fonts.title, fontSize: 22 }}>Import terminé</T>
          <InfoLine label="Véhicules créés" value={String(report.vehiclesCreated)} />
          <InfoLine label="Pleins ajoutés" value={String(report.fuelAdded)} />
          {report.otherAdded ? <InfoLine label="Autres dépenses" value={String(report.otherAdded)} /> : null}
          <InfoLine label="Doublons ignorés" value={String(report.duplicates)} />
          <Button title="Retour au carnet" onPress={() => router.back()} style={{ marginTop: Spacing.sm }} />
        </Card>
      ) : null}

      {parsed ? (
        <>
          <Card>
            <T style={{ fontFamily: Fonts.title, fontSize: 21 }} numberOfLines={1}>{fileName}</T>
            <InfoLine label="Lignes lues" value={String(parsed.rows.length)} />
            <InfoLine label="Véhicules" value={String(groups.length)} />
            {parsed.errors.length ? (
              <InfoLine label="Lignes rejetées" value={<T variant="ink" style={{ color: Paper.danger }}>{String(parsed.errors.length)}</T>} />
            ) : null}
            {parsed.errors.slice(0, 5).map((e) => (
              <T key={e.line} variant="muted" style={{ color: Paper.danger }}>
                Ligne {e.line} : {e.message}
              </T>
            ))}
          </Card>

          {groups.map((g) => {
            const c = choices[g.name];
            if (!c) return null;
            return (
              <Card key={g.name}>
                <T style={{ fontFamily: Fonts.title, fontSize: 22 }}>« {g.name} »</T>
                <InfoLine label="Pleins" value={String(g.fuelCount)} />
                {g.otherCount ? <InfoLine label="Autres dépenses" value={String(g.otherCount)} /> : null}
                <InfoLine label="Période" value={`${formatDate(g.firstDate)} → ${formatDate(g.lastDate)}`} />
                <InfoLine label="Compteur" value={`${formatKm(g.minMileage)} → ${formatKm(g.maxMileage)}`} />
                <View style={{ height: Spacing.sm }} />
                <ChipSelect
                  label="Enregistrer dans"
                  options={vehicleOptions}
                  value={c.target}
                  onChange={(target) => setChoices((s) => ({ ...s, [g.name]: { ...c, target } }))}
                />
                {c.target === NEW ? (
                  <ChipSelect
                    label="Carburant du nouveau véhicule"
                    options={FUEL_TYPES}
                    value={c.fuel}
                    onChange={(fuel) => setChoices((s) => ({ ...s, [g.name]: { ...c, fuel } }))}
                  />
                ) : null}
              </Card>
            );
          })}

          {groups.length ? (
            <>
              <SectionTitle>Confirmation</SectionTitle>
              <Button
                title={`Importer ${parsed.rows.length} ligne${parsed.rows.length > 1 ? 's' : ''}`}
                onPress={run}
                loading={busy}
              />
            </>
          ) : null}
        </>
      ) : null}
    </FormScreen>
  );
}

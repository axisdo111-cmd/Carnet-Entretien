/**
 * Écran de saisie ou de correction d'une panne et de sa réparation (route `/repair-form`, en modale).
 *
 * Paramètres : `vehicleId` (obligatoire) et `id` (présent en correction).
 * Symptômes, diagnostic, travaux, garage, main-d'œuvre, pièces changées (avec total) et statut.
 */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable } from 'react-native';

import {
  Button,
  Card,
  ChipSelect,
  DateField,
  Field,
  FormScreen,
  InfoLine,
  Loading,
  Row,
  SectionTitle,
  T,
} from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { deleteRepair, getLastMileage, getRepair, getVehicle, listParts, saveRepair } from '@/db';
import { REPAIR_STATUSES } from '@/lib/constants';
import { formatEuro, numberToInput, parseNumber, todayIso } from '@/lib/format';
import type { RepairStatus, Vehicle } from '@/lib/types';

/** Pièce en cours de saisie : valeurs gardées en texte jusqu'à l'enregistrement. */
interface PartDraft {
  /** Clé stable pour React (les pièces n'ont pas encore d'identifiant en base). */
  key: number;
  name: string;
  reference: string;
  quantity: string;
  unitPrice: string;
}

/** Compteur des clés de pièces. */
let partKey = 0;
/** Nouvelle ligne de pièce vide (quantité 1). */
const emptyPart = (): PartDraft => ({ key: ++partKey, name: '', reference: '', quantity: '1', unitPrice: '' });

/** Écran de saisie d'une réparation. */
export default function RepairFormScreen() {
  const params = useLocalSearchParams<{ vehicleId: string; id?: string }>();
  const vehicleId = Number(params.vehicleId);
  const editId = params.id ? Number(params.id) : undefined;
  const db = useSQLiteContext();
  const c = useTheme();

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [lastMileage, setLastMileage] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [date, setDate] = useState<string | null>(todayIso());
  const [mileage, setMileage] = useState('');
  const [title, setTitle] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [workDone, setWorkDone] = useState('');
  const [garage, setGarage] = useState('');
  const [laborCost, setLaborCost] = useState('');
  const [status, setStatus] = useState<RepairStatus>('en_cours');
  const [notes, setNotes] = useState('');
  const [parts, setParts] = useState<PartDraft[]>([]);

  useEffect(() => {
    (async () => {
      setVehicle(await getVehicle(db, vehicleId));
      if (editId) {
        const r = await getRepair(db, editId);
        if (r) {
          setDate(r.date);
          setMileage(String(r.mileage));
          setTitle(r.title);
          setSymptoms(r.symptoms ?? '');
          setDiagnosis(r.diagnosis ?? '');
          setWorkDone(r.work_done ?? '');
          setGarage(r.garage ?? '');
          setLaborCost(numberToInput(r.labor_cost));
          setStatus(r.status);
          setNotes(r.notes ?? '');
          const ps = await listParts(db, editId);
          setParts(
            ps.map((p) => ({
              key: ++partKey,
              name: p.name,
              reference: p.reference ?? '',
              quantity: numberToInput(p.quantity),
              unitPrice: numberToInput(p.unit_price),
            })),
          );
        }
      } else {
        setLastMileage(await getLastMileage(db, vehicleId));
      }
    })();
  }, [db, vehicleId, editId]);

  if (!vehicle) return <Loading />;

  const m = parseNumber(mileage);
  const validParts = parts.filter((p) => p.name.trim());
  const partsTotal = validParts.reduce(
    (s, p) => s + (parseNumber(p.quantity) ?? 1) * (parseNumber(p.unitPrice) ?? 0),
    0,
  );
  const labor = parseNumber(laborCost) ?? 0;

  const errors = {
    date: !date ? 'Date obligatoire.' : null,
    mileage: m == null ? 'Kilométrage obligatoire.' : null,
    title: !title.trim() ? 'Décrivez la panne en quelques mots.' : null,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  /** Modifie un ou plusieurs champs d'une pièce. */
  const updatePart = (key: number, patch: Partial<PartDraft>) =>
    setParts((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  /** Valide puis enregistre la réparation et ses pièces, et revient à la fiche véhicule. */
  const onSave = async () => {
    setSubmitted(true);
    if (hasErrors) return;
    setSaving(true);
    try {
      await saveRepair(
        db,
        {
          vehicle_id: vehicleId,
          date: date!,
          mileage: m!,
          title: title.trim(),
          symptoms: symptoms.trim() || null,
          diagnosis: diagnosis.trim() || null,
          work_done: workDone.trim() || null,
          garage: garage.trim() || null,
          labor_cost: parseNumber(laborCost),
          status,
          notes: notes.trim() || null,
        },
        validParts.map((p) => ({
          name: p.name.trim(),
          reference: p.reference.trim() || null,
          quantity: parseNumber(p.quantity) ?? 1,
          unit_price: parseNumber(p.unitPrice) ?? 0,
        })),
        editId,
      );
      router.back();
    } catch (e) {
      Alert.alert('Erreur', String(e));
      setSaving(false);
    }
  };

  /** Demande confirmation puis supprime la réparation et ses pièces. */
  const onDelete = () =>
    Alert.alert('Supprimer cette réparation ?', 'Les pièces associées seront aussi supprimées.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deleteRepair(db, editId!);
          router.back();
        },
      },
    ]);

  return (
    <FormScreen>
      <Stack.Screen options={{ title: editId ? 'Modifier la réparation' : `Panne · ${vehicle.name}` }} />

      <Row style={{ alignItems: 'flex-start' }}>
        <DateField label="Date *" value={date} onChange={setDate} />
        <Field
          label="Kilométrage *"
          value={mileage}
          onChangeText={(x) => setMileage(x.replace(/\D/g, ''))}
          keyboardType="number-pad"
          suffix="km"
          placeholder={lastMileage != null ? String(lastMileage) : undefined}
          error={submitted ? errors.mileage : null}
        />
      </Row>

      <SectionTitle>Panne</SectionTitle>
      <Field label="Intitulé *" value={title} onChangeText={setTitle} placeholder="Voyant moteur, bruit au freinage…" autoCapitalize="sentences" error={submitted ? errors.title : null} />
      <Field label="Symptômes constatés" value={symptoms} onChangeText={setSymptoms} multiline autoCapitalize="sentences" />
      <Field label="Diagnostic / code défaut" value={diagnosis} onChangeText={setDiagnosis} multiline autoCapitalize="sentences" placeholder="P0401, vanne EGR encrassée…" />
      <ChipSelect label="État" options={REPAIR_STATUSES} value={status} onChange={setStatus} />

      <SectionTitle>Réparation</SectionTitle>
      <Field label="Travaux effectués" value={workDone} onChangeText={setWorkDone} multiline autoCapitalize="sentences" />
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label="Garage" value={garage} onChangeText={setGarage} autoCapitalize="words" />
        <Field label="Main-d'œuvre" value={laborCost} onChangeText={setLaborCost} keyboardType="decimal-pad" suffix="€" />
      </Row>

      <SectionTitle>Pièces changées</SectionTitle>
      {parts.map((p, i) => (
        <Card key={p.key}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="subtitle">Pièce {i + 1}</T>
            <Pressable hitSlop={10} onPress={() => setParts((l) => l.filter((x) => x.key !== p.key))}>
              <T style={{ color: c.danger, fontWeight: '600' }}>Retirer</T>
            </Pressable>
          </Row>
          <Field label="Désignation" value={p.name} onChangeText={(x) => updatePart(p.key, { name: x })} placeholder="Plaquettes AV" autoCapitalize="sentences" />
          <Field label="Référence" value={p.reference} onChangeText={(x) => updatePart(p.key, { reference: x })} autoCapitalize="characters" />
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label="Quantité" value={p.quantity} onChangeText={(x) => updatePart(p.key, { quantity: x })} keyboardType="decimal-pad" />
            <Field label="Prix unitaire" value={p.unitPrice} onChangeText={(x) => updatePart(p.key, { unitPrice: x })} keyboardType="decimal-pad" suffix="€" />
          </Row>
        </Card>
      ))}
      <Button title="＋ Ajouter une pièce" variant="secondary" onPress={() => setParts((l) => [...l, emptyPart()])} />

      <Card>
        <InfoLine label="Pièces" value={formatEuro(partsTotal)} />
        <InfoLine label="Main-d'œuvre" value={formatEuro(labor)} />
        <InfoLine label="Total" value={<T style={{ fontWeight: '700' }}>{formatEuro(partsTotal + labor)}</T>} />
      </Card>

      <Field label="Notes" value={notes} onChangeText={setNotes} multiline autoCapitalize="sentences" placeholder="Garantie, facture n°…" />

      <Button title={editId ? 'Enregistrer' : 'Ajouter la réparation'} onPress={onSave} loading={saving} />
      {editId ? <Button title="Supprimer" variant="danger" onPress={onDelete} /> : null}
    </FormScreen>
  );
}

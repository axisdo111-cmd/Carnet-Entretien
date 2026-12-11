import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Button, ChipSelect, DateField, Field, FormScreen, Loading, Row, SectionTitle, T } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { deleteMaintenance, getLastMileage, getMaintenance, getVehicle, saveMaintenance } from '@/db/repo';
import { MAINTENANCE_OPERATIONS } from '@/lib/constants';
import { formatKm, numberToInput, parseNumber, todayIso } from '@/lib/format';
import type { FuelType, Vehicle } from '@/lib/types';

/** Masque les filtres sans objet pour la motorisation (ex. filtre à gazole sur une essence). */
function operationsFor(fuel: FuelType) {
  return MAINTENANCE_OPERATIONS.filter((o) => {
    if (fuel === 'electrique') {
      return !['vidange', 'filtre_huile', 'filtre_air', 'filtre_gazole', 'filtre_essence', 'bougies', 'courroie'].includes(o.value);
    }
    if (o.value === 'filtre_gazole') return fuel === 'gazole' || fuel === 'hybride_gazole';
    if (o.value === 'filtre_essence' || o.value === 'bougies') return fuel !== 'gazole' && fuel !== 'hybride_gazole';
    return true;
  });
}

export default function MaintenanceFormScreen() {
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
  const [operations, setOperations] = useState<string[]>([]);
  const [garage, setGarage] = useState('');
  const [cost, setCost] = useState('');
  const [nextMileage, setNextMileage] = useState('');
  const [nextDate, setNextDate] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    (async () => {
      setVehicle(await getVehicle(db, vehicleId));
      if (editId) {
        const e = await getMaintenance(db, editId);
        if (e) {
          setDate(e.date);
          setMileage(String(e.mileage));
          setOperations(JSON.parse(e.operations));
          setGarage(e.garage ?? '');
          setCost(numberToInput(e.cost));
          setNextMileage(e.next_due_mileage != null ? String(e.next_due_mileage) : '');
          setNextDate(e.next_due_date);
          setNotes(e.notes ?? '');
        }
      } else {
        setLastMileage(await getLastMileage(db, vehicleId));
      }
    })();
  }, [db, vehicleId, editId]);

  if (!vehicle) return <Loading />;

  const m = parseNumber(mileage);
  const errors = {
    date: !date ? 'Date obligatoire.' : null,
    mileage: m == null ? 'Kilométrage obligatoire.' : null,
    operations: operations.length === 0 ? 'Sélectionnez au moins une opération.' : null,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const toggle = (op: string) =>
    setOperations((list) => (list.includes(op) ? list.filter((x) => x !== op) : [...list, op]));

  const onSave = async () => {
    setSubmitted(true);
    if (hasErrors) return;
    setSaving(true);
    try {
      await saveMaintenance(
        db,
        {
          vehicle_id: vehicleId,
          date: date!,
          mileage: m!,
          operations: JSON.stringify(operations),
          garage: garage.trim() || null,
          cost: parseNumber(cost),
          next_due_mileage: parseNumber(nextMileage),
          next_due_date: nextDate,
          notes: notes.trim() || null,
        },
        editId,
      );
      router.back();
    } catch (e) {
      Alert.alert('Erreur', String(e));
      setSaving(false);
    }
  };

  const onDelete = () =>
    Alert.alert('Supprimer cet entretien ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deleteMaintenance(db, editId!);
          router.back();
        },
      },
    ]);

  return (
    <FormScreen>
      <Stack.Screen options={{ title: editId ? "Modifier l'entretien" : `Entretien · ${vehicle.name}` }} />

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
      {lastMileage != null && !editId ? <T variant="small">Dernier kilométrage connu : {formatKm(lastMileage)}</T> : null}

      <SectionTitle>Opérations réalisées *</SectionTitle>
      <ChipSelect options={operationsFor(vehicle.fuel_type)} value={operations} onChange={toggle} />
      {submitted && errors.operations ? <T style={{ color: c.danger }}>{errors.operations}</T> : null}

      <SectionTitle>Prestataire & coût</SectionTitle>
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label="Garage / lieu" value={garage} onChangeText={setGarage} placeholder="Moi-même, Norauto…" autoCapitalize="words" />
        <Field label="Coût total" value={cost} onChangeText={setCost} keyboardType="decimal-pad" suffix="€" />
      </Row>

      <SectionTitle>Prochaine échéance (facultatif)</SectionTitle>
      <Row style={{ alignItems: 'flex-start' }}>
        <Field
          label="À kilométrage"
          value={nextMileage}
          onChangeText={(x) => setNextMileage(x.replace(/\D/g, ''))}
          keyboardType="number-pad"
          suffix="km"
          placeholder={m != null ? String(m + 15000) : undefined}
        />
        <DateField label="Ou à date" value={nextDate} onChange={setNextDate} optional />
      </Row>

      <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Références huile / filtres, remarques…" autoCapitalize="sentences" />

      <Button title={editId ? 'Enregistrer' : "Ajouter l'entretien"} onPress={onSave} loading={saving} />
      {editId ? <Button title="Supprimer" variant="danger" onPress={onDelete} /> : null}
    </FormScreen>
  );
}

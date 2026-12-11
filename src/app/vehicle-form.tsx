/**
 * Écran de création ou de modification d'un véhicule (route `/vehicle-form`, en modale).
 *
 * Paramètre : `id` (présent en modification). Photo, identité, carburant, usage, réservoir,
 * kilométrage initial, date de 1re mise en circulation et notes.
 */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button, ChipSelect, DateField, Field, FormScreen, Loading, Row, SectionTitle, T, TapedPhoto } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { deleteVehicle, getVehicle, saveVehicle } from '@/db';
import { FUEL_TYPES, USAGES } from '@/lib/constants';
import { numberToInput, parseNumber } from '@/lib/format';
import { deletePhoto, pickVehiclePhoto } from '@/lib/photo';
import type { FuelType, VehicleUsage } from '@/lib/types';

/** Format d'un VIN : 17 caractères, sans I, O ni Q (norme ISO 3779). */
const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;

/** Écran de saisie d'un véhicule. */
export default function VehicleFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editId = id ? Number(id) : undefined;
  const db = useSQLiteContext();

  const [loaded, setLoaded] = useState(!editId);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [plate, setPlate] = useState('');
  const [vin, setVin] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('gazole');
  const [usage, setUsage] = useState<VehicleUsage>('perso');
  const [tank, setTank] = useState('');
  const [initialMileage, setInitialMileage] = useState('');
  const [firstRegistration, setFirstRegistration] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [originalPhoto, setOriginalPhoto] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!editId) return;
    getVehicle(db, editId).then((v) => {
      if (v) {
        setName(v.name);
        setBrand(v.brand ?? '');
        setModel(v.model ?? '');
        setYear(v.year ? String(v.year) : '');
        setPlate(v.plate ?? '');
        setVin(v.vin ?? '');
        setFuelType(v.fuel_type);
        setUsage(v.usage);
        setTank(numberToInput(v.tank_capacity));
        setInitialMileage(v.initial_mileage != null ? String(v.initial_mileage) : '');
        setFirstRegistration(v.first_registration);
        setPhoto(v.photo_uri);
        setOriginalPhoto(v.photo_uri);
        setNotes(v.notes ?? '');
      }
      setLoaded(true);
    });
  }, [db, editId]);

  if (!loaded) return <Loading />;

  const vinClean = vin.trim().toUpperCase();
  const errors = {
    name: !name.trim() ? 'Nom obligatoire (ex. « Clio de Julie », « Utilitaire 1 »).' : null,
    vin: vinClean && !VIN_RE.test(vinClean) ? 'Un VIN comporte 17 caractères (sans I, O ni Q).' : null,
    year: year && (Number(year) < 1900 || Number(year) > 2100) ? 'Année invalide.' : null,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  /** Propose appareil photo ou galerie ; l'ancienne photo est supprimée si elle est remplacée. */
  const choosePhoto = async () => {
    const uri = await pickVehiclePhoto();
    if (uri) {
      if (photo && photo !== originalPhoto) deletePhoto(photo);
      setPhoto(uri);
    }
  };

  /** Valide puis enregistre le véhicule et revient à l'écran précédent. */
  const onSave = async () => {
    setSubmitted(true);
    if (hasErrors) return;
    setSaving(true);
    try {
      const newId = await saveVehicle(
        db,
        {
          name: name.trim(),
          brand: brand.trim() || null,
          model: model.trim() || null,
          year: year ? Number(year) : null,
          plate: plate.trim().toUpperCase() || null,
          vin: vinClean || null,
          fuel_type: fuelType,
          usage,
          tank_capacity: parseNumber(tank),
          initial_mileage: parseNumber(initialMileage),
          first_registration: firstRegistration,
          photo_uri: photo,
          notes: notes.trim() || null,
        },
        editId,
      );
      if (originalPhoto && originalPhoto !== photo) deletePhoto(originalPhoto);
      if (editId) router.back();
      else router.replace({ pathname: '/vehicle/[id]', params: { id: String(newId) } });
    } catch (e) {
      Alert.alert('Erreur', String(e));
      setSaving(false);
    }
  };

  /** Demande confirmation puis supprime le véhicule, tout son historique et sa photo. */
  const onDelete = () => {
    Alert.alert(
      'Supprimer ce véhicule ?',
      'Tous ses pleins, entretiens et réparations seront définitivement supprimés.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            await deleteVehicle(db, editId!);
            deletePhoto(originalPhoto);
            router.dismissTo('/');
          },
        },
      ],
    );
  };

  return (
    <FormScreen>
      <Stack.Screen options={{ title: editId ? 'Modifier le véhicule' : 'Nouveau véhicule' }} />

      <Pressable onPress={choosePhoto} accessibilityRole="button" accessibilityLabel="Choisir la photo du véhicule">
        <TapedPhoto
          uri={photo}
          width="88%"
          height={190}
          placeholder={
            <View style={{ alignItems: 'center', gap: Spacing.xs }}>
              <T style={{ fontSize: 40 }}>📷</T>
              <T variant="muted">Coller une photo ici</T>
            </View>
          }
        />
      </Pressable>
      {photo ? (
        <Row style={{ justifyContent: 'flex-end' }}>
          <Button title="Changer la photo" variant="secondary" onPress={choosePhoto} />
          <Button
            title="Retirer"
            variant="danger"
            onPress={() => {
              if (photo !== originalPhoto) deletePhoto(photo);
              setPhoto(null);
            }}
          />
        </Row>
      ) : null}

      <SectionTitle>Identification</SectionTitle>
      <Field label="Nom *" value={name} onChangeText={setName} placeholder="Ma voiture" error={submitted ? errors.name : null} autoCapitalize="sentences" />
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label="Marque" value={brand} onChangeText={setBrand} placeholder="Peugeot" autoCapitalize="words" />
        <Field label="Modèle" value={model} onChangeText={setModel} placeholder="308" autoCapitalize="words" />
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label="Immatriculation" value={plate} onChangeText={(t) => setPlate(t.toUpperCase())} placeholder="AB-123-CD" autoCapitalize="characters" />
        <Field label="Année" value={year} onChangeText={(t) => setYear(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="2020" error={errors.year} />
      </Row>
      <Field
        label="Numéro VIN (case E de la carte grise)"
        value={vin}
        onChangeText={(t) => setVin(t.toUpperCase())}
        placeholder="VF3XXXXXXXXXXXXXX"
        autoCapitalize="characters"
        error={errors.vin}
        hint={vinClean ? `${vinClean.length}/17 caractères` : null}
      />
      <DateField label="Date de 1re mise en circulation" value={firstRegistration} onChange={setFirstRegistration} optional />

      <SectionTitle>Motorisation & usage</SectionTitle>
      <ChipSelect label="Carburant" options={FUEL_TYPES} value={fuelType} onChange={setFuelType} />
      <ChipSelect label="Usage" options={USAGES} value={usage} onChange={setUsage} />
      <Row style={{ alignItems: 'flex-start' }}>
        <Field
          label={fuelType === 'electrique' ? 'Capacité batterie' : 'Réservoir'}
          value={tank}
          onChangeText={setTank}
          keyboardType="decimal-pad"
          suffix={fuelType === 'electrique' ? 'kWh' : 'L'}
        />
        <Field label="Kilométrage initial" value={initialMileage} onChangeText={(t) => setInitialMileage(t.replace(/\D/g, ''))} keyboardType="number-pad" suffix="km" />
      </Row>

      <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Assurance, pneus, code radio…" autoCapitalize="sentences" />

      <Button title={editId ? 'Enregistrer' : 'Ajouter le véhicule'} onPress={onSave} loading={saving} />
      {editId ? <Button title="Supprimer le véhicule" variant="danger" onPress={onDelete} /> : null}
    </FormScreen>
  );
}

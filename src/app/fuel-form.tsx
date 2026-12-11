/**
 * Écran de saisie ou de correction d'un plein (route `/fuel-form`, en modale).
 *
 * Paramètres : `vehicleId` (obligatoire) et `id` (présent en correction).
 *
 * Déroulé :
 * 1. rappel du dernier plein, puis date, kilométrage, montant total, volume, complet / partiel ;
 * 2. la station est localisée automatiquement pour un nouveau plein ;
 * 3. après « Valider », un récapitulatif affiche la distance parcourue, le prix au litre et
 *    la consommation ; « Corriger cette saisie » rouvre le plein en correction.
 */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { FillSummaryCard, type FillSummary } from '@/components/fuel/fill-summary';
import { FullTankToggle } from '@/components/fuel/full-tank-toggle';
import { LastFillReminder } from '@/components/fuel/last-fill-reminder';
import { StationLocation } from '@/components/fuel/station-location';
import { Button, ChipSelect, DateField, Field, FormScreen, Loading, Row, SectionTitle, T } from '@/components/ui';
import { deleteFuel, findNearbyStation, getFuel, getLastMileage, getVehicle, listFuel, saveFuel } from '@/db';
import { defaultFuelFor, FUEL_TYPES, fuelChoicesFor, fuelLabel, quantityUnit } from '@/lib/constants';
import { formatKm, formatNumber, numberToInput, parseNumber, round, todayIso } from '@/lib/format';
import { addressOf, locateNow, type GeoPosition } from '@/lib/location';
import { computeConsumption, detectGaps, previousFill } from '@/lib/stats';
import type { FuelEntry, FuelType, Vehicle } from '@/lib/types';

/** Tolérance avant de signaler un volume supérieur au réservoir (+5 %). */
const TANK_TOLERANCE = 1.05;

/** Écran de saisie d'un plein. */
export default function FuelFormScreen() {
  const params = useLocalSearchParams<{ vehicleId: string; id?: string }>();
  const vehicleId = Number(params.vehicleId);
  const editId = params.id ? Number(params.id) : undefined;
  const db = useSQLiteContext();

  // --- Contexte chargé depuis la base ---
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [lastMileage, setLastMileage] = useState<number | null>(null);
  const [history, setHistory] = useState<FuelEntry[]>([]);

  // --- État de l'envoi ---
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [summary, setSummary] = useState<FillSummary | null>(null);
  /** Identifiant du plein qui vient d'être créé, pour pouvoir le corriger aussitôt. */
  const savedIdRef = useRef<number | null>(null);

  // --- Champs du formulaire (saisis comme texte, convertis à l'enregistrement) ---
  const [date, setDate] = useState<string | null>(todayIso());
  const [mileage, setMileage] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('gazole');
  const [quantity, setQuantity] = useState('');
  const [total, setTotal] = useState('');
  const [fullTank, setFullTank] = useState(true);
  const [stationName, setStationName] = useState('');
  const [notes, setNotes] = useState('');

  // --- Localisation de la station ---
  const [coords, setCoords] = useState<GeoPosition | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  /**
   * Relève la position, puis cherche l'adresse (plus lente, réseau).
   *
   * @param prefillStation Propose le nom d'une station connue à proximité si le champ est vide.
   */
  const locate = useCallback(
    async (prefillStation: boolean) => {
      setLocating(true);
      setLocError(null);
      try {
        const geo = await locateNow();
        setCoords(geo);
        setAddress(null);
        setLocating(false);
        if (prefillStation) {
          const known = await findNearbyStation(db, geo.latitude, geo.longitude);
          if (known) setStationName((s) => s || known);
        }
        setAddress(await addressOf(geo));
      } catch (e) {
        setLocError(e instanceof Error ? e.message : String(e));
        setLocating(false);
      }
    },
    [db],
  );

  // Chargement initial : véhicule, historique, et soit le plein à corriger, soit une localisation.
  useEffect(() => {
    (async () => {
      const [v, fuel] = await Promise.all([getVehicle(db, vehicleId), listFuel(db, vehicleId)]);
      setVehicle(v);
      setHistory(fuel);
      if (editId) {
        const e = await getFuel(db, editId);
        if (e) {
          setDate(e.date);
          setMileage(String(e.mileage));
          setFuelType(e.fuel_type);
          setQuantity(numberToInput(e.quantity));
          setTotal(numberToInput(e.total_price));
          setFullTank(e.full_tank === 1);
          setStationName(e.station_name ?? '');
          setAddress(e.address);
          setCoords(e.latitude != null && e.longitude != null ? { latitude: e.latitude, longitude: e.longitude } : null);
          setNotes(e.notes ?? '');
        }
      } else {
        if (v) setFuelType(defaultFuelFor(v.fuel_type));
        setLastMileage(await getLastMileage(db, vehicleId));
        locate(true);
      }
    })();
  }, [db, vehicleId, editId, locate]);

  if (!vehicle) return <Loading />;

  // --- Valeurs dérivées ---
  const unit = quantityUnit(fuelType);
  const q = parseNumber(quantity);
  const t = parseNumber(total);
  const m = parseNumber(mileage);
  /** Plein juste avant celui-ci : base de la distance parcourue. */
  const previous = previousFill(history, m, editId);
  /** Plein rappelé en tête : le dernier connu (création) ou le précédent (correction). */
  const reminder = editId ? previous : previousFill(history, null);

  const errors = {
    date: !date ? 'Date obligatoire.' : null,
    mileage: m == null ? 'Kilométrage obligatoire.' : null,
    quantity: !q || q <= 0 ? 'Volume obligatoire.' : null,
    price: t == null || t < 0 ? 'Montant obligatoire.' : null,
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const mileageWarning =
    !editId && m != null && lastMileage != null && m < lastMileage
      ? `Inférieur au dernier kilométrage connu (${formatKm(lastMileage)}).`
      : null;
  const capacityWarning =
    q && vehicle.tank_capacity && q > vehicle.tank_capacity * TANK_TOLERANCE
      ? `Supérieur à la capacité du réservoir (${formatNumber(vehicle.tank_capacity)} ${unit}).`
      : null;

  // Carburants proposés : ceux du type de véhicule, plus celui du plein s'il diffère.
  const choices = fuelChoicesFor(vehicle.fuel_type);
  if (!choices.includes(fuelType)) choices.push(fuelType);
  const fuelOptions = FUEL_TYPES.filter((f) => choices.includes(f.value));

  /** Valide, enregistre le plein, puis calcule et affiche le récapitulatif. */
  const onSave = async () => {
    setSubmitted(true);
    if (hasErrors) return;
    setSaving(true);
    try {
      const unitPrice = round(t! / q!, 3);
      const newId = await saveFuel(
        db,
        {
          vehicle_id: vehicleId,
          date: date!,
          mileage: m!,
          fuel_type: fuelType,
          quantity: q!,
          total_price: t!,
          unit_price: unitPrice,
          full_tank: fullTank ? 1 : 0,
          station_name: stationName.trim() || null,
          address,
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
          notes: notes.trim() || null,
        },
        editId,
      );
      const id = editId ?? newId;
      savedIdRef.current = id;

      // Consommation recalculée sur l'historique à jour (le plein peut clore un segment).
      const fuel = await listFuel(db, vehicleId);
      const breaks = new Set(detectGaps(fuel).map((g) => g.entryId));
      const segment = computeConsumption(fuel, breaks).segments.find((x) => x.entryId === id);
      setSummary({
        date: date!,
        total: t!,
        quantity: q!,
        unitPrice,
        distance: previous ? m! - previous.mileage : null,
        consumption: segment?.consumption ?? null,
        fullTank,
      });
    } catch (e) {
      Alert.alert('Erreur', String(e));
    } finally {
      setSaving(false);
    }
  };

  /** Repasse en correction sur le plein qui vient d'être enregistré. */
  const onCorrect = () => {
    setSummary(null);
    setSubmitted(false);
    if (!editId && savedIdRef.current) router.setParams({ id: String(savedIdRef.current) });
  };

  /** Demande confirmation puis supprime le plein en cours de correction. */
  const onDelete = () =>
    Alert.alert('Supprimer ce plein ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deleteFuel(db, editId!);
          router.back();
        },
      },
    ]);

  // --- Récapitulatif après validation ---
  if (summary) {
    const title = editId ? 'Plein modifié' : 'Plein enregistré';
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <FillSummaryCard summary={summary} unit={unit} title={title} />
        <Button title="Terminer" onPress={() => router.back()} />
        <Button title="Corriger cette saisie" variant="secondary" onPress={onCorrect} />
      </FormScreen>
    );
  }

  // --- Formulaire ---
  return (
    <FormScreen>
      <Stack.Screen options={{ title: editId ? 'Modifier le plein' : `Plein · ${vehicle.name}` }} />

      {reminder ? <LastFillReminder fill={reminder} unit={unit} editing={!!editId} lastMileage={lastMileage} /> : null}

      <Row style={{ alignItems: 'flex-start' }}>
        <DateField label="Date *" value={date} onChange={setDate} />
        <Field
          label="Kilométrage *"
          value={mileage}
          onChangeText={(x) => setMileage(x.replace(/\D/g, ''))}
          keyboardType="number-pad"
          suffix="km"
          placeholder={reminder ? String(reminder.mileage) : lastMileage != null ? String(lastMileage) : undefined}
          error={submitted ? errors.mileage : null}
          hint={mileageWarning}
        />
      </Row>

      <Row style={{ alignItems: 'flex-start' }}>
        <Field
          label="Montant total *"
          value={total}
          onChangeText={setTotal}
          keyboardType="decimal-pad"
          suffix="€"
          error={submitted ? errors.price : null}
        />
        <Field
          label={`Volume * (${unit})`}
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="decimal-pad"
          suffix={unit}
          error={submitted ? errors.quantity : null}
          hint={capacityWarning}
        />
      </Row>

      <FullTankToggle value={fullTank} onChange={setFullTank} />
      <T variant="small">Les pleins complets servent au calcul de la consommation.</T>

      {fuelOptions.length > 1 ? (
        <ChipSelect label={`Carburant (véhicule : ${fuelLabel(vehicle.fuel_type)})`} options={fuelOptions} value={fuelType} onChange={setFuelType} />
      ) : null}

      <SectionTitle>Station</SectionTitle>
      <Field label="Nom de la station" value={stationName} onChangeText={setStationName} placeholder="TotalEnergies, Leclerc…" autoCapitalize="words" />
      <StationLocation
        coords={coords}
        address={address}
        locating={locating}
        error={locError}
        stationName={stationName}
        onLocate={() => locate(!stationName)}
        onClear={() => {
          setCoords(null);
          setAddress(null);
        }}
      />

      <Field label="Notes" value={notes} onChangeText={setNotes} multiline autoCapitalize="sentences" />

      <Button title="Valider" onPress={onSave} loading={saving} />
      {editId ? <Button title="Supprimer" variant="danger" onPress={onDelete} /> : null}
    </FormScreen>
  );
}

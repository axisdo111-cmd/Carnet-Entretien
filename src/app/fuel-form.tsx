import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  ChipSelect,
  DateField,
  Field,
  FormScreen,
  Loading,
  InfoLine,
  Row,
  SectionTitle,
  T,
} from '@/components/ui';
import { Fonts, Spacing, useTheme } from '@/constants/theme';
import { deleteFuel, findNearbyStation, getFuel, getLastMileage, getVehicle, listFuel, saveFuel } from '@/db/repo';
import { defaultFuelFor, FUEL_TYPES, fuelChoicesFor, fuelLabel, quantityUnit } from '@/lib/constants';
import { formatDate, formatEuro, formatKm, formatNumber, numberToInput, parseNumber, round, todayIso } from '@/lib/format';
import { addressOf, locateNow, mapsUrl } from '@/lib/location';
import { computeConsumption, detectGaps } from '@/lib/stats';
import type { FuelEntry, FuelType, Vehicle } from '@/lib/types';

/** Récapitulatif affiché après la validation. */
interface SavedSummary {
  distance: number | null;
  unitPrice: number;
  total: number;
  quantity: number;
  consumption: number | null;
  fullTank: boolean;
}

export default function FuelFormScreen() {
  const params = useLocalSearchParams<{ vehicleId: string; id?: string }>();
  const vehicleId = Number(params.vehicleId);
  const editId = params.id ? Number(params.id) : undefined;
  const db = useSQLiteContext();
  const c = useTheme();

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [lastMileage, setLastMileage] = useState<number | null>(null);
  const [history, setHistory] = useState<FuelEntry[]>([]);
  const [saved, setSaved] = useState<SavedSummary | null>(null);
  const savedIdRef = useRef<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [date, setDate] = useState<string | null>(todayIso());
  const [mileage, setMileage] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('gazole');
  const [quantity, setQuantity] = useState('');
  const [total, setTotal] = useState('');
  const [fullTank, setFullTank] = useState(true);
  const [stationName, setStationName] = useState('');
  const [address, setAddress] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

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

  const unitLabel = quantityUnit(fuelType);
  const q = parseNumber(quantity);
  const t = parseNumber(total);
  const m = parseNumber(mileage);

  // Plein précédent (par kilométrage), hors celui qu'on modifie : sert au rappel et à la distance parcourue.
  const others = history.filter((e) => e.id !== editId);
  const previous =
    m != null
      ? others.filter((e) => e.mileage < m).sort((a, b) => b.mileage - a.mileage)[0]
      : [...others].sort((a, b) => b.mileage - a.mileage)[0];
  const reminder = editId ? previous : [...others].sort((a, b) => b.mileage - a.mileage)[0];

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
    q && vehicle.tank_capacity && q > vehicle.tank_capacity * 1.05
      ? `Supérieur à la capacité du réservoir (${formatNumber(vehicle.tank_capacity)} ${unitLabel}).`
      : null;

  const choices = fuelChoicesFor(vehicle.fuel_type);
  if (!choices.includes(fuelType)) choices.push(fuelType);
  const fuelOptions = FUEL_TYPES.filter((f) => choices.includes(f.value));

  const onSave = async () => {
    setSubmitted(true);
    if (hasErrors) return;
    setSaving(true);
    try {
      const unitPrice = round(t! / q!, 3);
      const savedId = await saveFuel(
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
      const fuel = await listFuel(db, vehicleId);
      const id = editId ?? savedId;
      savedIdRef.current = id;
      const seg = computeConsumption(fuel, new Set(detectGaps(fuel).map((g) => g.entryId))).segments.find((x) => x.entryId === id);
      setSaved({
        distance: previous ? m! - previous.mileage : null,
        unitPrice,
        total: t!,
        quantity: q!,
        consumption: seg?.consumption ?? null,
        fullTank,
      });
      setSaving(false);
    } catch (e) {
      Alert.alert('Erreur', String(e));
      setSaving(false);
    }
  };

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

  if (saved) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: editId ? 'Plein modifié' : 'Plein enregistré' }} />
        <Card>
          <T style={{ fontFamily: Fonts.title, fontSize: 22 }}>{editId ? 'Plein modifié' : 'Plein enregistré'}</T>
          <InfoLine label="Date" value={formatDate(date)} />
          <InfoLine label="Montant" value={formatEuro(saved.total)} />
          <InfoLine label="Volume" value={`${formatNumber(saved.quantity, 2)} ${unitLabel}`} />
          <View style={{ height: 1.5, backgroundColor: c.text, opacity: 0.6, marginTop: 4 }} />
          <InfoLine
            label="Distance parcourue"
            value={<T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{saved.distance != null ? formatKm(saved.distance) : '—'}</T>}
          />
          <InfoLine
            label={`Prix au ${unitLabel === 'L' ? 'litre' : unitLabel}`}
            value={<T variant="ink" style={{ fontWeight: '700', fontSize: 19 }}>{`${formatNumber(saved.unitPrice, 3)} €/${unitLabel}`}</T>}
          />
          {saved.consumption != null ? (
            <InfoLine label="Consommation" value={`${formatNumber(saved.consumption, 1)} ${unitLabel}/100 km`} />
          ) : null}
          <T variant="muted" style={{ marginTop: Spacing.sm }}>
            {saved.distance == null
              ? 'Premier plein noté : la distance sera calculée au prochain.'
              : !saved.fullTank
                ? 'Plein partiel : la consommation sera calculée au prochain plein complet.'
                : saved.consumption == null
                  ? 'Consommation calculée à partir de deux pleins complets.'
                  : 'Distance depuis le plein précédent.'}
          </T>
        </Card>
        <Button title="Terminer" onPress={() => router.back()} />
        <Button
          title="Corriger cette saisie"
          variant="secondary"
          onPress={() => {
            // On repasse en mode modification sur le plein qui vient d'être enregistré.
            setSaved(null);
            setSubmitted(false);
            if (!editId && savedIdRef.current) router.setParams({ id: String(savedIdRef.current) });
          }}
        />
      </FormScreen>
    );
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: editId ? 'Modifier le plein' : `Plein · ${vehicle.name}` }} />

      {reminder ? (
        <Card>
          <T style={{ fontFamily: Fonts.typewriter, fontSize: 12, color: c.textSecondary, letterSpacing: 1 }}>
            {editId ? 'PLEIN PRÉCÉDENT' : 'RAPPEL · DERNIER PLEIN'}
          </T>
          <T variant="ink" style={{ fontSize: 19, fontWeight: '700' }}>
            {formatKm(reminder.mileage)}
          </T>
          <T variant="muted">
            le {formatDate(reminder.date)} · {formatNumber(reminder.quantity, 2)} {unitLabel} · {formatEuro(reminder.total_price)}
            {!editId && lastMileage != null && lastMileage > reminder.mileage ? `\nDernier kilométrage connu : ${formatKm(lastMileage)}` : ''}
          </T>
        </Card>
      ) : null}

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
          label={`Volume * (${unitLabel})`}
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="decimal-pad"
          suffix={unitLabel}
          error={submitted ? errors.quantity : null}
          hint={capacityWarning}
        />
      </Row>

      <View style={styles.toggle} accessibilityRole="radiogroup">
        {[
          { v: true, label: 'Plein complet' },
          { v: false, label: 'Partiel' },
        ].map((o) => {
          const on = fullTank === o.v;
          return (
            <Pressable
              key={o.label}
              onPress={() => setFullTank(o.v)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[
                styles.toggleItem,
                on
                  ? { borderColor: o.v ? c.ink : c.warning, backgroundColor: o.v ? 'rgba(34,64,111,0.08)' : 'rgba(165,101,15,0.10)' }
                  : { borderColor: c.border, borderStyle: 'dashed' },
              ]}>
              <Text style={[styles.toggleText, { color: on ? (o.v ? c.ink : c.warning) : c.textSecondary }]}>
                {on ? '✓ ' : ''}
                {o.label.toUpperCase()}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <T variant="small">Les pleins complets servent au calcul de la consommation.</T>

      {fuelOptions.length > 1 ? (
        <ChipSelect label={`Carburant (véhicule : ${fuelLabel(vehicle.fuel_type)})`} options={fuelOptions} value={fuelType} onChange={setFuelType} />
      ) : null}

      <SectionTitle>Station</SectionTitle>
      <Field label="Nom de la station" value={stationName} onChangeText={setStationName} placeholder="TotalEnergies, Leclerc…" autoCapitalize="words" />
      <Card>
        {locating ? (
          <Row>
            <ActivityIndicator color={c.primary} />
            <T variant="muted">Localisation en cours…</T>
          </Row>
        ) : coords ? (
          <>
            <T variant="ink">{address ?? 'Position relevée'}</T>
            <T variant="small">
              {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
            </T>
          </>
        ) : (
          <T variant="muted">{locError ?? 'Position non enregistrée.'}</T>
        )}
        <Row>
          <Button title={coords ? 'Localiser' : 'Me localiser'} variant="secondary" onPress={() => locate(!stationName)} disabled={locating} style={{ flex: 1 }} />
          {coords ? (
            <Button
              title="Carte"
              variant="secondary"
              onPress={() => Linking.openURL(mapsUrl(coords.latitude, coords.longitude, stationName))}
              style={{ flex: 1 }}
            />
          ) : null}
          {coords ? (
            <Button
              title="Effacer"
              variant="danger"
              onPress={() => {
                setCoords(null);
                setAddress(null);
              }}
            />
          ) : null}
        </Row>
      </Card>

      <Field label="Notes" value={notes} onChangeText={setNotes} multiline autoCapitalize="sentences" />

      <Button title="Valider" onPress={onSave} loading={saving} />
      {editId ? <Button title="Supprimer" variant="danger" onPress={onDelete} /> : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.sm },
  toggleItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 2,
    borderRadius: 4,
  },
  toggleText: { fontFamily: Fonts.typewriter, fontSize: 14, letterSpacing: 1 },
});

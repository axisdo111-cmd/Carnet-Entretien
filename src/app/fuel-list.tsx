/**
 * Écran « registre carburant » (route `/fuel-list`, paramètre `vehicleId`) : un achat par ligne
 * — date, montant payé, prix à la pompe, consommation — à toucher pour corriger.
 */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, Fab, Loading, PaperPage } from '@/components/ui';
import { Fonts, MarginInset, Paper, Spacing } from '@/constants/theme';
import { getVehicle, listFuel } from '@/db';
import { useFocusData } from '@/hooks/use-focus-data';
import { quantityUnit } from '@/lib/constants';
import { formatDate, formatEuro, formatNumber } from '@/lib/format';
import { computeConsumption, detectGaps } from '@/lib/stats';
import type { FuelEntry } from '@/lib/types';

/** Registre des achats de carburant d'un véhicule, du plus récent au plus ancien. */
export default function FuelListScreen() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId: string }>();
  const id = Number(vehicleId);
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();

  const { data, error } = useFocusData(
    useCallback(async () => {
      const [vehicle, fuel] = await Promise.all([getVehicle(db, id), listFuel(db, id)]);
      return { vehicle, fuel };
    }, [db, id]),
  );

  if (error) return <PaperPage><EmptyState title="Lecture impossible" hint={error.message} /></PaperPage>;
  if (!data) return <Loading />;
  const { vehicle, fuel } = data;
  if (!vehicle) return <EmptyState title="Véhicule introuvable" />;

  const unit = quantityUnit(vehicle.fuel_type);
  const conso = computeConsumption(fuel, new Set(detectGaps(fuel).map((g) => g.entryId)));
  const consoById = new Map(conso.segments.map((s) => [s.entryId, s.consumption]));
  const total = fuel.reduce((s, e) => s + e.total_price, 0);
  /** Ouvre le formulaire d'ajout d'un plein. */
  const add = () => router.push({ pathname: '/fuel-form', params: { vehicleId: String(id) } });

  return (
    <PaperPage>
      <Stack.Screen options={{ title: `Carburant · ${vehicle.name}` }} />
      <FlatList<FuelEntry>
        data={fuel}
        keyExtractor={(e) => String(e.id)}
        initialNumToRender={20}
        contentContainerStyle={{ paddingLeft: MarginInset, paddingRight: Spacing.md, paddingTop: Spacing.md, paddingBottom: insets.bottom + 110 }}
        ListHeaderComponent={
          fuel.length ? (
            <View>
              <Text style={styles.summary}>
                {fuel.length} plein{fuel.length > 1 ? 's' : ''} · {formatEuro(total)}
                {conso.average != null ? ` · moyenne ${formatNumber(conso.average, 1)} ${unit}/100 km` : ''}
                {'\n'}✎ Touchez une ligne pour la corriger ou la supprimer.
              </Text>
              <View style={[styles.row, styles.head]}>
                <Text style={[styles.h, styles.cDate]}>Date</Text>
                <Text style={[styles.h, styles.cNum]}>Payé</Text>
                <Text style={[styles.h, styles.cNum]}>€/{unit}</Text>
                <Text style={[styles.h, styles.cNum]}>{unit}/100</Text>
                <Text style={[styles.h, styles.cEdit]} />
              </View>
            </View>
          ) : undefined
        }
        stickyHeaderIndices={fuel.length ? [0] : undefined}
        ListEmptyComponent={<EmptyState title="Aucun achat de carburant" hint="Touchez « + Plein » pour noter le premier." />}
        renderItem={({ item: e }) => {
          const c = consoById.get(e.id);
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/fuel-form', params: { vehicleId: String(id), id: String(e.id) } })}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: Paper.chip }]}
              accessibilityLabel={`Modifier le plein du ${formatDate(e.date)}, ${formatEuro(e.total_price)}`}>
              <Text style={[styles.v, styles.cDate]}>{formatDate(e.date)}</Text>
              <Text style={[styles.v, styles.cNum, { fontFamily: Fonts.handBold }]}>{formatEuro(e.total_price)}</Text>
              <Text style={[styles.v, styles.cNum]}>{formatNumber(e.unit_price, 3)}</Text>
              <Text style={[styles.v, styles.cNum, c == null && { color: Paper.textSecondary }]}>
                {c != null ? formatNumber(c, 1) : e.full_tank ? '—' : 'partiel'}
              </Text>
              <Text style={[styles.h, styles.cEdit]}>✎</Text>
            </Pressable>
          );
        }}
      />
      <Fab label="Plein" onPress={add} />
    </PaperPage>
  );
}

const styles = StyleSheet.create({
  summary: { fontFamily: Fonts.hand, fontSize: 15, color: Paper.textSecondary, marginBottom: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    borderBottomWidth: 1,
    borderBottomColor: Paper.rule,
    gap: 6,
  },
  head: { backgroundColor: Paper.background, borderBottomColor: Paper.border, borderBottomWidth: 1.5 },
  h: { fontFamily: Fonts.typewriter, fontSize: 12, color: Paper.textSecondary },
  v: { fontFamily: Fonts.hand, fontSize: 16, color: Paper.ink },
  cDate: { flex: 1.15 },
  cNum: { flex: 1, textAlign: 'right' },
  cEdit: { width: 18, textAlign: 'right', fontSize: 15 },
});

/**
 * Écran d'accueil (route `/`) : liste des véhicules, accès à l'analyse et à l'import CSV.
 */
import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, EmptyState, Fab, Loading, PaperPage, T } from '@/components/ui';
import { Fonts, MarginInset, Paper, Spacing } from '@/constants/theme';
import { listVehicles } from '@/db';
import { VehicleCard } from '@/components/vehicle/vehicle-card';
import { useFocusData } from '@/hooks/use-focus-data';

/** Liste des véhicules, rechargée à chaque retour sur l'écran. */
export default function VehiclesScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { data, error } = useFocusData(useCallback(() => listVehicles(db), [db]));

  if (error) {
    return (
      <PaperPage>
        <EmptyState title="Lecture impossible" hint={error.message} />
      </PaperPage>
    );
  }
  if (!data) return <Loading />;

  return (
    <PaperPage>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable hitSlop={10} onPress={() => router.push('/import')} accessibilityRole="button">
              <Text style={{ fontFamily: Fonts.typewriter, fontSize: 14, color: Paper.ink, letterSpacing: 1 }}>IMPORTER</Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={data}
        keyExtractor={(v) => String(v.id)}
        contentContainerStyle={{
          paddingLeft: MarginInset,
          paddingRight: Spacing.lg,
          paddingTop: Spacing.lg,
          gap: Spacing.lg,
          paddingBottom: insets.bottom + 110,
        }}
        ListHeaderComponent={
          data.length > 0 ? (
            <T variant="muted" style={{ fontFamily: Fonts.titleItalic, fontSize: 17 }}>
              {data.length} véhicule{data.length > 1 ? 's' : ''} consigné{data.length > 1 ? 's' : ''} dans ce carnet
            </T>
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyState
            title="Carnet vierge"
            hint="Inscrivez votre premier véhicule pour consigner pleins, entretiens et réparations."
          />
        }
        ListFooterComponent={
          <View style={{ gap: Spacing.md, marginTop: Spacing.sm }}>
            {data.length > 0 ? <Button title="Analyse & bilan" onPress={() => router.push('/analysis')} /> : null}
            <Button title="Importer un historique (CSV)" variant="secondary" onPress={() => router.push('/import')} />
          </View>
        }
        renderItem={({ item, index }) => <VehicleCard v={item} index={index} />}
      />
      <Fab label="Véhicule" onPress={() => router.push('/vehicle-form')} />
    </PaperPage>
  );
}

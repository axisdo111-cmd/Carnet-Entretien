import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, Fab, Loading, PaperPage, Row, StampBadge, T, TapedPhoto } from '@/components/ui';
import { Fonts, MarginInset, Paper, Spacing } from '@/constants/theme';
import { listVehicles, type VehicleSummary } from '@/db/repo';
import { useFocusData } from '@/hooks/use-focus-data';
import { fuelLabel } from '@/lib/constants';
import { formatKm } from '@/lib/format';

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

function VehicleCard({ v, index }: { v: VehicleSummary; index: number }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/vehicle/[id]', params: { id: String(v.id) } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
      <Card>
        <Row style={{ alignItems: 'flex-start', gap: Spacing.md }}>
          <View style={{ width: 110 }}>
            <TapedPhoto
              uri={v.photo_uri}
              width={110}
              height={78}
              rotate={index % 2 ? 2 : -2}
              placeholder={<T style={{ fontSize: 30 }}>🚗</T>}
            />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontFamily: Fonts.title, fontSize: 22 }} numberOfLines={1}>
              {v.name}
            </T>
            {v.brand || v.model || v.year ? (
              <T variant="ink" numberOfLines={1}>
                {[v.brand, v.model, v.year].filter(Boolean).join(' ')}
              </T>
            ) : null}
            <T variant="small">
              {v.last_mileage != null ? `${formatKm(v.last_mileage)} au compteur` : 'Kilométrage non renseigné'}
            </T>
          </View>
        </Row>
        <Row style={{ flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.xs }}>
          {v.plate ? <StampBadge text={v.plate} color={Paper.ink} rotate={-1} /> : null}
          <StampBadge text={fuelLabel(v.fuel_type)} color={Paper.textSecondary} rotate={1} />
          {v.usage === 'pro' ? <StampBadge text="Professionnel" color={Paper.danger} rotate={-3} /> : null}
        </Row>
      </Card>
    </Pressable>
  );
}

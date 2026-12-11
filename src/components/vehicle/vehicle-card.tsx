/**
 * Fiche d'un véhicule dans la liste d'accueil, compacte : photo scotchée à gauche ;
 * nom, modèle, kilométrage et tampons à droite.
 */
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Card, Row, StampBadge, T, TapedPhoto } from '@/components/ui';
import { Fonts, Paper, Spacing } from '@/constants/theme';
import type { VehicleSummary } from '@/db';
import { fuelLabel } from '@/lib/constants';
import { formatKm } from '@/lib/format';

/** Dimensions de la photo scotchée : assez petite pour garder une fiche basse. */
const PHOTO_WIDTH = 84;
const PHOTO_HEIGHT = 58;

/**
 * Fiche cliquable qui ouvre la fiche détaillée du véhicule.
 *
 * @param index Rang dans la liste : alterne l'inclinaison de la photo, comme collée à la main.
 */
export function VehicleCard({ v, index }: { v: VehicleSummary; index: number }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/vehicle/[id]', params: { id: String(v.id) } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
      <Card compact>
        <Row style={{ alignItems: 'center', gap: Spacing.md }}>
          <TapedPhoto
            uri={v.photo_uri}
            width={PHOTO_WIDTH}
            height={PHOTO_HEIGHT}
            rotate={index % 2 ? 2 : -2}
            placeholder={<T style={{ fontSize: 24 }}>🚗</T>}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontFamily: Fonts.title, fontSize: 22, lineHeight: 26 }} numberOfLines={1}>
              {v.name}
            </T>
            {v.brand || v.model || v.year ? (
              <T variant="ink" numberOfLines={1} style={{ lineHeight: 22 }}>
                {[v.brand, v.model, v.year].filter(Boolean).join(' ')}
              </T>
            ) : null}
            <T variant="small">
              {v.last_mileage != null ? `${formatKm(v.last_mileage)} au compteur` : 'Kilométrage non renseigné'}
            </T>
            <Row style={{ flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.xs }}>
              {v.plate ? <StampBadge text={v.plate} color={Paper.ink} rotate={-1} /> : null}
              <StampBadge text={fuelLabel(v.fuel_type)} color={Paper.textSecondary} rotate={1} />
              {v.usage === 'pro' ? <StampBadge text="Professionnel" color={Paper.danger} rotate={-3} /> : null}
            </Row>
          </View>
        </Row>
      </Card>
    </Pressable>
  );
}

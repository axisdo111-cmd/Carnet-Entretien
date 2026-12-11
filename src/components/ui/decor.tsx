/**
 * Éléments décoratifs du carnet : tampons encrés et photo scotchée.
 */
import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Fonts, Paper as C } from '@/constants/theme';

/**
 * Petit tampon encré (immatriculation, carburant, statut…), légèrement de travers.
 *
 * @param rotate Inclinaison en degrés.
 */
export function StampBadge({ text, color = C.danger, rotate = -2 }: { text: string; color?: string; rotate?: number }) {
  return (
    <View style={[styles.badge, { borderColor: color, transform: [{ rotate: `${rotate}deg` }] }]}>
      <Text style={{ fontFamily: Fonts.typewriter, fontSize: 11, color, letterSpacing: 0.5 }}>{text.toUpperCase()}</Text>
    </View>
  );
}

/**
 * Photo tirée sur papier et collée par deux morceaux de ruban adhésif.
 *
 * @param uri         Image à afficher ; `null` affiche `placeholder` à la place.
 * @param width       Largeur en points ou en pourcentage du parent.
 * @param placeholder Contenu affiché sans photo (invitation à en ajouter une).
 */
export function TapedPhoto({
  uri,
  width,
  height,
  rotate = -1.5,
  placeholder,
}: {
  uri: string | null;
  width: number | `${number}%`;
  height: number;
  rotate?: number;
  placeholder?: ReactNode;
}) {
  return (
    <View style={{ transform: [{ rotate: `${rotate}deg` }], alignSelf: 'center', width, marginVertical: 6 }}>
      <View style={styles.print}>
        {uri ? (
          <Image source={{ uri }} style={{ width: '100%', height }} contentFit="cover" />
        ) : (
          <View style={{ height, alignItems: 'center', justifyContent: 'center', backgroundColor: C.chip }}>{placeholder}</View>
        )}
      </View>
      <View style={[styles.tape, { left: -10, transform: [{ rotate: '-35deg' }] }]} />
      <View style={[styles.tape, { right: -10, transform: [{ rotate: '35deg' }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderWidth: 1.5, borderRadius: 3, paddingHorizontal: 6, paddingVertical: 1 },
  print: {
    backgroundColor: '#FBF7EC',
    padding: 8,
    paddingBottom: 14,
    elevation: 3,
    shadowColor: '#3A2C1E',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 1, height: 2 },
  },
  tape: { position: 'absolute', top: -6, width: 62, height: 20, backgroundColor: C.tape, elevation: 4 },
});

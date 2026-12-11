/**
 * Boutons façon tampons encreurs : bouton texte, bouton à pictogramme, tampon flottant d'ajout.
 */
import { type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, Paper as C, Spacing } from '@/constants/theme';

/** Fond teinté du bouton principal (encre bleue à 10 %). */
const PRIMARY_FILL = 'rgba(34, 64, 111, 0.10)';

/**
 * Bouton-tampon avec un libellé en capitales.
 *
 * @param variant `primary` (encre bleue, fond teinté), `secondary` (sépia) ou `danger` (rouge).
 * @param loading Remplace le libellé par un indicateur d'activité et désactive le bouton.
 */
export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const color = variant === 'primary' ? C.ink : variant === 'danger' ? C.danger : C.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.stamp,
        {
          borderColor: color,
          backgroundColor: variant === 'primary' ? PRIMARY_FILL : 'transparent',
          opacity: disabled ? 0.45 : pressed ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}>
      {loading ? <ActivityIndicator color={color} /> : <Text style={[styles.stampText, { color }]}>{title}</Text>}
    </Pressable>
  );
}

/**
 * Bouton-tampon à pictogramme. Le libellé n'est pas affiché : il est lu par TalkBack.
 *
 * @param icon  Dessine le pictogramme dans la couleur fournie.
 * @param label Description pour l'accessibilité (« Ajouter un plein »).
 */
export function IconButton({
  icon,
  label,
  onPress,
  variant = 'secondary',
  style,
}: {
  icon: (color: string) => ReactNode;
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
}) {
  const color = variant === 'primary' ? C.ink : C.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.stamp,
        {
          paddingVertical: 8,
          borderColor: color,
          backgroundColor: variant === 'primary' ? PRIMARY_FILL : 'transparent',
          opacity: pressed ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
        style,
      ]}>
      {icon(color)}
    </Pressable>
  );
}

/**
 * Tampon rouge flottant en bas à droite (zone du pouce sur grand écran),
 * pour ajouter un élément à la liste affichée.
 *
 * @param label Ce qui est ajouté (« Plein », « Véhicule »…).
 */
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ajouter : ${label}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        { bottom: insets.bottom + Spacing.lg, transform: [{ rotate: '-3deg' }, { scale: pressed ? 0.95 : 1 }] },
      ]}>
      <View style={styles.fabInner}>
        <Text style={styles.fabText}>＋ {label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stamp: {
    borderRadius: 4,
    borderWidth: 2,
    paddingVertical: 12,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampText: { fontFamily: Fonts.typewriter, fontSize: 15, letterSpacing: 1.2, textTransform: 'uppercase' },
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    backgroundColor: C.danger,
    borderRadius: 6,
    padding: 4,
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  fabInner: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(246, 238, 216, 0.8)',
    borderRadius: 4,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  fabText: { fontFamily: Fonts.typewriter, fontSize: 16, letterSpacing: 1.2, color: C.card, textTransform: 'uppercase' },
});

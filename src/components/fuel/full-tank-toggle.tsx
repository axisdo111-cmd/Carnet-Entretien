/**
 * Choix « plein complet / partiel » en deux gros tampons, faciles à toucher à la pompe.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, Paper, Spacing } from '@/constants/theme';

/** Les deux options proposées. */
const OPTIONS = [
  { full: true, label: 'Plein complet' },
  { full: false, label: 'Partiel' },
] as const;

/**
 * Bascule plein complet / partiel. L'option choisie est encrée (bleu pour complet,
 * orange pour partiel) ; l'autre est en pointillés.
 */
export function FullTankToggle({ value, onChange }: { value: boolean; onChange: (full: boolean) => void }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {OPTIONS.map((o) => {
        const on = value === o.full;
        const color = o.full ? Paper.ink : Paper.warning;
        return (
          <Pressable
            key={o.label}
            onPress={() => onChange(o.full)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[
              styles.item,
              on
                ? { borderColor: color, backgroundColor: o.full ? 'rgba(34,64,111,0.08)' : 'rgba(165,101,15,0.10)' }
                : { borderColor: Paper.border, borderStyle: 'dashed' },
            ]}>
            <Text style={[styles.text, { color: on ? color : Paper.textSecondary }]}>
              {on ? '✓ ' : ''}
              {o.label.toUpperCase()}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.sm },
  item: { flex: 1, alignItems: 'center', paddingVertical: 12, borderWidth: 2, borderRadius: 4 },
  text: { fontFamily: Fonts.typewriter, fontSize: 14, letterSpacing: 1 },
});

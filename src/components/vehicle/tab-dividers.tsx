/**
 * Intercalaires colorés de la fiche véhicule (Pleins, Entretiens, Pannes), façon onglets de classeur.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Fonts, Paper, Radius, Spacing } from '@/constants/theme';

/** Un intercalaire : sa valeur, son libellé et le nombre d'éléments qu'il contient. */
export interface TabDivider<V extends string> {
  value: V;
  label: string;
  count: number;
}

/**
 * Rangée d'intercalaires ; celui qui est sélectionné dépasse et apparaît plus vif.
 * Les couleurs suivent l'ordre de `Paper.tabs`.
 */
export function TabDividers<V extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: TabDivider<V>[];
  value: V;
  onChange: (v: V) => void;
}) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map((t, i) => {
        const on = t.value === value;
        return (
          <Pressable
            key={t.value}
            onPress={() => onChange(t.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.tab, { backgroundColor: Paper.tabs[i % Paper.tabs.length], marginTop: on ? 0 : 6, opacity: on ? 1 : 0.75 }]}>
            <T style={{ fontFamily: on ? Fonts.handBold : Fonts.hand, fontSize: 16, color: Paper.text }}>
              {t.label} ({t.count})
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4, marginTop: Spacing.sm, alignItems: 'flex-end' },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomLeftRadius: Radius,
    borderBottomRightRadius: Radius,
    elevation: 1,
  },
});

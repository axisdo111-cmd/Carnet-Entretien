/**
 * Champs de saisie « écrits sur la ligne » : texte, date, cases à cocher et boutons d'option.
 */
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { Fonts, Paper as C, RuleHeight, Spacing } from '@/constants/theme';
import { formatDate, fromIsoDate, toIsoDate } from '@/lib/format';

import { Rules } from './paper';
import { Label, Row } from './text';

/** Couleur des textes d'exemple (placeholder), sépia pâli. */
const PLACEHOLDER_COLOR = 'rgba(122, 100, 72, 0.55)';

/**
 * Champ texte écrit à l'encre bleue sur une ligne ; réglé comme un cahier s'il est multiligne.
 *
 * @param suffix Unité affichée à droite (« km », « € »…).
 * @param error  Message d'erreur en rouge ; prioritaire sur `hint`.
 * @param hint   Avertissement non bloquant, en orange.
 */
export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  autoCapitalize,
  suffix,
  error,
  hint,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  suffix?: string;
  error?: string | null;
  hint?: string | null;
}) {
  const [focused, setFocused] = useState(false);
  const [height, setHeight] = useState(0);
  return (
    <View style={{ gap: 2, flex: 1 }}>
      <Label>{label}</Label>
      <View
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        style={[
          styles.line,
          { borderBottomColor: error ? C.danger : focused ? C.ink : C.border },
          multiline && { minHeight: RuleHeight * 3 + 6, alignItems: 'flex-start' },
        ]}>
        {multiline ? <Rules height={height} offset={-2} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={PLACEHOLDER_COLOR}
          keyboardType={keyboardType}
          multiline={multiline}
          autoCapitalize={autoCapitalize}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          cursorColor={C.ink}
          selectionColor="rgba(34, 64, 111, 0.3)"
          style={[styles.handInput, multiline && { textAlignVertical: 'top', lineHeight: RuleHeight }]}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/**
 * Sélecteur de date : dialogue natif sur Android, calendrier intégré ailleurs.
 *
 * @param value    Date ISO « aaaa-mm-jj », ou `null` si vide.
 * @param onChange Reçoit la nouvelle date ISO, ou `null` si elle est effacée.
 * @param optional Affiche une croix pour effacer la date.
 */
export function DateField({
  label,
  value,
  onChange,
  optional,
}: {
  label: string;
  value: string | null;
  onChange: (iso: string | null) => void;
  optional?: boolean;
}) {
  const [showIos, setShowIos] = useState(false);
  const current = value ? fromIsoDate(value) : new Date();

  /** Ouvre le dialogue Android, ou bascule le calendrier intégré. */
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(toIsoDate(date));
        },
      });
    } else {
      setShowIos((s) => !s);
    }
  };

  return (
    <View style={{ gap: 2, flex: 1 }}>
      <Label>{label}</Label>
      <Row style={[styles.line, { borderBottomColor: C.border }]}>
        <Pressable onPress={open} style={{ flex: 1 }} accessibilityRole="button">
          <Text style={[styles.handInput, !value && { color: PLACEHOLDER_COLOR }]}>
            {value ? formatDate(value) : 'jj/mm/aaaa'}
          </Text>
        </Pressable>
        {optional && value ? (
          <Pressable onPress={() => onChange(null)} hitSlop={10} accessibilityLabel="Effacer la date">
            <Text style={{ color: C.danger, fontFamily: Fonts.handBold, fontSize: 18 }}>✗</Text>
          </Pressable>
        ) : null}
      </Row>
      {Platform.OS !== 'android' && showIos ? (
        <DateTimePicker
          value={current}
          mode="date"
          display="inline"
          onChange={(_e, date) => {
            if (date) onChange(toIsoDate(date));
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * Case dessinée à la main : carrée (case à cocher, ✓) ou ronde (bouton d'option, ●).
 */
function Box({ checked, round }: { checked: boolean; round?: boolean }) {
  return (
    <View style={[styles.box, round && { borderRadius: 11 }]}>
      {checked ? (
        <Text style={{ fontFamily: Fonts.handBold, fontSize: round ? 16 : 20, color: C.ink, marginTop: round ? -3 : -6 }}>
          {round ? '●' : '✓'}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Liste d'options façon formulaire imprimé.
 *
 * - `value` simple : choix unique, boutons ronds.
 * - `value` tableau : choix multiple, cases carrées ; `onChange` reçoit l'option touchée
 *   et l'appelant l'ajoute ou la retire.
 */
export function ChipSelect<V extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: { value: V; label: string }[];
  value: V | V[];
  onChange: (v: V) => void;
}) {
  const multi = Array.isArray(value);
  const isSelected = (v: V) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={{ gap: Spacing.xs }}>
      {label ? <Label>{label}</Label> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.lg, rowGap: Spacing.sm }}>
        {options.map((o) => {
          const on = isSelected(o.value);
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole={multi ? 'checkbox' : 'radio'}
              accessibilityState={{ checked: on }}
              hitSlop={4}>
              <Row style={{ gap: 6 }}>
                <Box checked={on} round={!multi} />
                <Text style={{ fontFamily: on ? Fonts.handBold : Fonts.hand, fontSize: 16, color: on ? C.ink : C.text }}>
                  {o.label}
                </Text>
              </Row>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1.2, minHeight: 40 },
  handInput: { flex: 1, fontFamily: Fonts.hand, fontSize: 19, color: C.ink, paddingVertical: 4 },
  suffix: { fontFamily: Fonts.typewriter, fontSize: 13, color: C.textSecondary, marginLeft: 4 },
  error: { fontFamily: Fonts.hand, fontSize: 14, color: C.danger },
  hint: { fontFamily: Fonts.hand, fontSize: 14, color: C.warning },
  box: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderColor: C.text,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 252, 240, 0.5)',
  },
});

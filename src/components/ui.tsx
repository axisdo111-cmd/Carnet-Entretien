import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Image as RNImage,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, MarginInset, Paper as C, Radius, RuleHeight, Spacing } from '@/constants/theme';
import { formatDate, fromIsoDate, toIsoDate } from '@/lib/format';

const PAPER = require('@/assets/paper/paper.png');
const SHEET = require('@/assets/paper/sheet.png');

// ---------- Papier ----------

/** Page du carnet : papier jauni + double marge rouge, fixe derrière le contenu. */
export function PaperPage({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flex: 1, backgroundColor: C.background }, style]}>
      <Texture source={PAPER} />
      <View pointerEvents="none" style={[styles.marginLine, { left: MarginInset - 12 }]} />
      <View pointerEvents="none" style={[styles.marginLine, { left: MarginInset - 8 }]} />
      {children}
    </View>
  );
}

/** Texture de papier répétée en mosaïque, en fond absolu. */
function Texture({ source }: { source: number }) {
  return (
    <RNImage
      source={source}
      resizeMode="repeat"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width: undefined, height: undefined }]}
    />
  );
}

/** Lignes bleues horizontales d'une fiche, calculées d'après sa hauteur. */
function Rules({ height, offset = 10 }: { height: number; offset?: number }) {
  const count = Math.max(0, Math.floor((height - offset) / RuleHeight));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{ position: 'absolute', left: 0, right: 0, top: offset + (i + 1) * RuleHeight, height: 1, backgroundColor: C.rule }}
        />
      ))}
    </View>
  );
}

/** Écran de formulaire défilant sur une page de carnet. */
export function FormScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <PaperPage>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingLeft: MarginInset,
            paddingRight: Spacing.lg,
            paddingTop: Spacing.lg,
            paddingBottom: insets.bottom + Spacing.xl * 2,
            gap: Spacing.lg,
          }}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </PaperPage>
  );
}

/**
 * Fiche bristol légèrement ombrée, avec le filet rouge des fiches d'index en haut.
 * Les lignes bleues sont tracées par les lignes de contenu (InfoLine, champs),
 * pour toujours passer sous le texte.
 */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.cardShadow, style]}>
      <View style={styles.card}>
        <Texture source={SHEET} />
        <View pointerEvents="none" style={styles.cardTopRule} />
        {children}
      </View>
    </View>
  );
}

/** Titre de rubrique tapé à la machine, souligné. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <View style={{ marginTop: Spacing.sm }}>
      <Text style={styles.sectionTitle}>{children}</Text>
      <View style={{ height: 1.5, backgroundColor: C.text, opacity: 0.5, width: 64, marginTop: 2 }} />
    </View>
  );
}

type Variant = 'title' | 'subtitle' | 'body' | 'muted' | 'small' | 'ink';

const VARIANTS: Record<Variant, TextStyle> = {
  title: { fontFamily: Fonts.title, fontSize: 26, color: C.text },
  subtitle: { fontFamily: Fonts.handBold, fontSize: 18, color: C.text },
  body: { fontFamily: Fonts.hand, fontSize: 17, color: C.text },
  ink: { fontFamily: Fonts.hand, fontSize: 17, color: C.ink },
  muted: { fontFamily: Fonts.hand, fontSize: 15, color: C.textSecondary },
  small: { fontFamily: Fonts.typewriter, fontSize: 12, color: C.textSecondary },
};

/**
 * Texte du carnet. Les polices manuscrites n'ont pas de gras synthétique fiable sur Android :
 * un `fontWeight` gras est converti vers la variante Kalam Bold.
 */
export function T({
  children,
  variant = 'body',
  style,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: Variant;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const { fontWeight, ...rest } = StyleSheet.flatten([VARIANTS[variant], style]) ?? {};
  const bold = fontWeight === '700' || fontWeight === 'bold' || fontWeight === '600';
  const handwritten = rest.fontFamily === Fonts.hand || rest.fontFamily === Fonts.handLight;
  return (
    <Text style={[rest, bold && handwritten && { fontFamily: Fonts.handBold }]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }, style]}>{children}</View>;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ alignItems: 'center', padding: Spacing.xl, gap: Spacing.sm }}>
      <Text style={{ fontFamily: Fonts.titleItalic, fontSize: 22, color: C.textSecondary }}>{title}</Text>
      {hint ? <T variant="muted" style={{ textAlign: 'center' }}>{hint}</T> : null}
    </View>
  );
}

export function Loading() {
  return (
    <PaperPage style={{ alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={C.ink} size="large" />
    </PaperPage>
  );
}

// ---------- Boutons (tampons encreurs) ----------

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
  const filled = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.stamp,
        {
          borderColor: color,
          backgroundColor: filled ? 'rgba(34, 64, 111, 0.10)' : 'transparent',
          opacity: disabled ? 0.45 : pressed ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={[styles.stampText, { color }]}>{title}</Text>
      )}
    </Pressable>
  );
}

/** Bouton-tampon à pictogramme : le libellé n'est lu que par l'accessibilité (TalkBack). */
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
          backgroundColor: variant === 'primary' ? 'rgba(34, 64, 111, 0.10)' : 'transparent',
          opacity: pressed ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
        style,
      ]}>
      {icon(color)}
    </Pressable>
  );
}

/** Tampon rouge flottant en bas à droite (zone du pouce sur grand écran). */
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

// ---------- Champs (écrits sur la ligne) ----------

function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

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
  const [h, setH] = useState(0);
  return (
    <View style={{ gap: 2, flex: 1 }}>
      <Label>{label}</Label>
      <View
        onLayout={(e) => setH(e.nativeEvent.layout.height)}
        style={[
          styles.line,
          { borderBottomColor: error ? C.danger : focused ? C.ink : C.border },
          multiline && { minHeight: RuleHeight * 3 + 6, alignItems: 'flex-start' },
        ]}>
        {multiline ? <Rules height={h} offset={-2} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="rgba(122, 100, 72, 0.55)"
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

/** Sélecteur de date (dialogue natif Android, composant inline ailleurs). */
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
          <Text style={[styles.handInput, !value && { color: 'rgba(122, 100, 72, 0.55)' }]}>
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

/** Case à cocher dessinée (carrée) ou bouton d'option (rond). */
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

export function SwitchField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="checkbox" accessibilityState={{ checked: value }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Box checked={value} />
        <View style={{ flex: 1 }}>
          <T variant="subtitle">{label}</T>
          {hint ? <T variant="muted">{hint}</T> : null}
        </View>
      </Row>
    </Pressable>
  );
}

/** Choix unique (ronds) ou multiple (cases) façon formulaire imprimé. */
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
  const selected = (v: V) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={{ gap: Spacing.xs }}>
      {label ? <Label>{label}</Label> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.lg, rowGap: Spacing.sm }}>
        {options.map((o) => {
          const on = selected(o.value);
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

/** Ligne « libellé ........ valeur » de registre. */
export function InfoLine({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Row style={styles.infoLine}>
      <Text style={{ fontFamily: Fonts.typewriter, fontSize: 13, color: C.textSecondary }}>{label}</Text>
      <Text numberOfLines={1} ellipsizeMode="clip" style={styles.leader}>
        {' .'.repeat(80)}
      </Text>
      {typeof value === 'string' ? (
        <T variant="ink" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
      ) : (
        value
      )}
    </Row>
  );
}

/** Tampon encré (immatriculation, statut…). */
export function StampBadge({ text, color = C.danger, rotate = -2 }: { text: string; color?: string; rotate?: number }) {
  return (
    <View style={[styles.badge, { borderColor: color, transform: [{ rotate: `${rotate}deg` }] }]}>
      <Text style={{ fontFamily: Fonts.typewriter, fontSize: 11, color, letterSpacing: 0.5 }}>{text.toUpperCase()}</Text>
    </View>
  );
}

/** Photo tirée sur papier et collée par deux morceaux de ruban adhésif. */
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
  marginLine: { position: 'absolute', top: 0, bottom: 0, width: 1.2, backgroundColor: C.margin },
  cardShadow: {
    borderRadius: Radius,
    backgroundColor: C.card,
    elevation: 2,
    shadowColor: '#5A4020',
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 1, height: 2 },
  },
  cardTopRule: { position: 'absolute', left: 0, right: 0, top: 6, height: 1, backgroundColor: C.margin },
  infoLine: {
    alignItems: 'flex-end',
    gap: 4,
    minHeight: RuleHeight,
    borderBottomWidth: 1,
    borderBottomColor: C.rule,
  },
  card: {
    borderRadius: Radius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    padding: Spacing.lg,
    gap: Spacing.xs,
    overflow: 'hidden',
  },
  sectionTitle: {
    fontFamily: Fonts.typewriter,
    fontSize: 14,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: C.text,
  },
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
  label: { fontFamily: Fonts.typewriter, fontSize: 12, color: C.textSecondary, letterSpacing: 0.4 },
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
  leader: { flex: 1, fontFamily: Fonts.typewriter, fontSize: 11, color: C.border, marginBottom: 4 },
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

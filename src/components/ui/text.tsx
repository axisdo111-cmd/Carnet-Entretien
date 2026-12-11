/**
 * Textes et mises en page élémentaires : texte du carnet, titres, lignes de registre, états vides.
 */
import { type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { Fonts, Paper as C, RuleHeight, Spacing } from '@/constants/theme';

/** Styles de texte disponibles. */
export type TextVariant = 'title' | 'subtitle' | 'body' | 'muted' | 'small' | 'ink';

const VARIANTS: Record<TextVariant, TextStyle> = {
  /** Titre imprimé (IM Fell English). */
  title: { fontFamily: Fonts.title, fontSize: 26, color: C.text },
  /** Sous-titre manuscrit gras. */
  subtitle: { fontFamily: Fonts.handBold, fontSize: 18, color: C.text },
  /** Texte manuscrit courant. */
  body: { fontFamily: Fonts.hand, fontSize: 17, color: C.text },
  /** Donnée écrite à l'encre bleue. */
  ink: { fontFamily: Fonts.hand, fontSize: 17, color: C.ink },
  /** Remarque discrète. */
  muted: { fontFamily: Fonts.hand, fontSize: 15, color: C.textSecondary },
  /** Petite mention tapée à la machine. */
  small: { fontFamily: Fonts.typewriter, fontSize: 12, color: C.textSecondary },
};

/**
 * Texte du carnet, dans l'un des styles prédéfinis (`variant`).
 *
 * Les polices manuscrites n'ont pas de gras synthétique fiable sur Android :
 * un `fontWeight` gras est converti vers la variante Kalam Bold.
 */
export function T({
  children,
  variant = 'body',
  style,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: TextVariant;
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

/** Libellé de champ, tapé à la machine au-dessus de la ligne d'écriture. */
export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

/** Titre de rubrique tapé à la machine, en capitales, souligné. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <View style={{ marginTop: Spacing.sm }}>
      <Text style={styles.sectionTitle}>{children}</Text>
      <View style={{ height: 1.5, backgroundColor: C.text, opacity: 0.5, width: 64, marginTop: 2 }} />
    </View>
  );
}

/** Rangée horizontale centrée verticalement, avec un espacement standard. */
export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }, style]}>{children}</View>;
}

/**
 * Message centré quand une liste est vide ou qu'une lecture échoue.
 *
 * @param hint Explication ou action conseillée, facultative.
 */
export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ alignItems: 'center', padding: Spacing.xl, gap: Spacing.sm }}>
      <Text style={{ fontFamily: Fonts.titleItalic, fontSize: 22, color: C.textSecondary }}>{title}</Text>
      {hint ? <T variant="muted" style={{ textAlign: 'center' }}>{hint}</T> : null}
    </View>
  );
}

/**
 * Ligne de registre « libellé ........ valeur », posée sur une ligne bleue.
 *
 * @param value Texte (écrit à l'encre) ou élément déjà mis en forme.
 */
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

const styles = StyleSheet.create({
  label: { fontFamily: Fonts.typewriter, fontSize: 12, color: C.textSecondary, letterSpacing: 0.4 },
  sectionTitle: {
    fontFamily: Fonts.typewriter,
    fontSize: 14,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: C.text,
  },
  infoLine: {
    alignItems: 'flex-end',
    gap: 4,
    minHeight: RuleHeight,
    borderBottomWidth: 1,
    borderBottomColor: C.rule,
  },
  leader: { flex: 1, fontFamily: Fonts.typewriter, fontSize: 11, color: C.border, marginBottom: 4 },
});

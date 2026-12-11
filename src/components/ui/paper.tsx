/**
 * Supports « papier » du carnet : page, fiche bristol, écran de formulaire, chargement.
 */
import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image as RNImage,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MarginInset, Paper as C, Radius, RuleHeight, Spacing } from '@/constants/theme';

/** Texture de la page (papier jauni). */
const PAPER = require('@/assets/paper/paper.png');
/** Texture des fiches (bristol plus clair). */
const SHEET = require('@/assets/paper/sheet.png');

/**
 * Page du carnet : papier jauni et double marge rouge, fixes derrière le contenu.
 * Sert de fond à tous les écrans.
 */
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

/**
 * Texture répétée en mosaïque, en fond absolu de son parent.
 * (`Image` de React Native plutôt qu'`ImageBackground`, déprécié.)
 */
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

/**
 * Lignes bleues horizontales d'un cahier, en nombre adapté à la hauteur disponible.
 *
 * @param height Hauteur de la zone à régler, en points.
 * @param offset Décalage de la première ligne depuis le haut.
 */
export function Rules({ height, offset = 10 }: { height: number; offset?: number }) {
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

/**
 * Écran de formulaire : page de carnet défilante, contenu aligné sur la marge,
 * qui reste accessible quand le clavier est ouvert.
 */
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
 * Les lignes bleues sont tracées par les lignes de contenu (`InfoLine`, champs),
 * pour toujours passer sous le texte.
 *
 * @param compact Marges intérieures réduites, pour les fiches d'historique.
 */
export function Card({
  children,
  style,
  compact = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  return (
    <View style={[styles.cardShadow, style]}>
      <View style={[styles.card, compact && styles.cardCompact]}>
        <Texture source={SHEET} />
        <View pointerEvents="none" style={styles.cardTopRule} />
        {children}
      </View>
    </View>
  );
}

/** Page de carnet vide avec un indicateur d'activité, pendant un chargement. */
export function Loading() {
  return (
    <PaperPage style={{ alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={C.ink} size="large" />
    </PaperPage>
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
  card: {
    borderRadius: Radius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    padding: Spacing.lg,
    gap: Spacing.xs,
    overflow: 'hidden',
  },
  cardCompact: { paddingHorizontal: Spacing.md, paddingTop: Spacing.md, paddingBottom: Spacing.sm, gap: 0 },
  cardTopRule: { position: 'absolute', left: 0, right: 0, top: 6, height: 1, backgroundColor: C.margin },
});

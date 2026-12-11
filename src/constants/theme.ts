/**
 * Thème « carnet d'entretien ancien » : papier jauni, encre bleue pour ce qui est
 * écrit à la main (les données saisies), encre sépia pour l'imprimé, rouge pour les alertes.
 */
export const Paper = {
  /** encre noire-brune de l'imprimé */
  text: '#3A2C1E',
  /** sépia délavé */
  textSecondary: '#7A6448',
  /** encre bleue « stylo plume » : valeurs saisies, actions */
  ink: '#22406F',
  background: '#ECDFC0',
  /** fiche bristol, plus claire que la page */
  card: '#F6EED8',
  /** bord de fiche / traits imprimés */
  border: '#B9A27C',
  primary: '#22406F',
  primaryText: '#F6EED8',
  danger: '#9E2B1F',
  success: '#3E6A35',
  warning: '#A5650F',
  chip: '#E3D3AE',
  /** double trait rouge de marge */
  margin: 'rgba(178, 58, 48, 0.45)',
  /** lignes bleues des fiches */
  rule: 'rgba(80, 120, 170, 0.18)',
  /** ruban adhésif jauni */
  tape: 'rgba(232, 220, 170, 0.75)',
  header: '#E2D1A8',
  /** couleurs des intercalaires */
  tabs: ['#D7B46A', '#AEB57C', '#CC9278'] as const,
} as const;

/** Type de la palette (toutes les couleurs du carnet). */
export type Palette = typeof Paper;

/** Le carnet garde son apparence papier, quel que soit le mode clair/sombre du téléphone. */
export function useTheme(): Palette {
  return Paper;
}

/** Polices chargées au démarrage (`app/_layout.tsx`), par rôle. */
export const Fonts = {
  /** titres imprimés à l'ancienne */
  title: 'IMFellEnglish_400Regular',
  titleItalic: 'IMFellEnglish_400Regular_Italic',
  /** libellés, boutons, tampons */
  typewriter: 'SpecialElite_400Regular',
  /** écriture manuscrite */
  hand: 'Kalam_400Regular',
  handBold: 'Kalam_700Bold',
  handLight: 'Kalam_300Light',
} as const;

/** Espacements standard, en points. */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

/** Les coins de papier sont presque droits. */
export const Radius = 3;

/** Retrait laissé à gauche pour la marge rouge du carnet. */
export const MarginInset = 40;

/** Interligne des fiches réglées. */
export const RuleHeight = 28;

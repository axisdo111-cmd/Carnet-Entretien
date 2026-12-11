/**
 * Rolodex : pile de fiches feuilletée d'un geste vertical.
 *
 * La fiche de tête est entière ; les bandeaux des fiches suivantes (plus anciennes)
 * dépassent en dessous, comme les fiches d'un fichier rotatif. Glisser vers le haut
 * bascule la fiche de tête et passe à la suivante ; glisser vers le bas revient en arrière.
 *
 * Seules la fiche de tête et ses bandeaux sont dessinés, quelle que soit la taille
 * de l'historique.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { Fonts, Paper as C, Radius, Spacing } from '@/constants/theme';

import { T } from './text';

/** Nombre de bandeaux visibles sous la fiche de tête. */
const PEEK_COUNT = 2;
/** Retrait latéral de chaque bandeau par rapport au précédent : effet de profondeur. */
const PEEK_INSET = 7;
/** Hauteur d'un bandeau. */
const STRIP_HEIGHT = 34;
/** Déplacement (points) à partir duquel le geste vertical prend la main sur le défilement. */
const ACTIVATION = 8;
/** Déplacement horizontal au-delà duquel le geste est abandonné. */
const HORIZONTAL_FAIL = 24;
/** Course du doigt qui suffit à tourner une fiche. */
const FLIP_DISTANCE = 60;
/** Vitesse de lancer qui suffit à tourner une fiche, même sur une course courte (points/s). */
const FLIP_VELOCITY = 600;
/** Course de la fiche qui sort de la pile, en fin d'animation. */
const EXIT_DISTANCE = 180;
/** Durée de sortie de la fiche tournée (ms). */
const EXIT_MS = 150;
/** Valeur infinie pour borner d'un seul côté les seuils d'activation. */
const NO_LIMIT = 10_000;

/** Sens du feuilletage : +1 vers les fiches plus anciennes, -1 vers les plus récentes. */
type Direction = 1 | -1;

/**
 * Pile de fiches façon Rolodex.
 *
 * @param items Fiches, de la plus récente à la plus ancienne.
 * @param keyOf Clé stable d'une fiche (sert à retrouver la position après un rechargement).
 * @param renderCard Fiche complète, affichée en tête de pile.
 * @param renderStrip Contenu du bandeau d'une fiche (une ligne).
 * @param noun Nom d'une fiche au singulier, pour le compteur et l'accessibilité (« plein »).
 */
export function Rolodex<Item>({
  items,
  keyOf,
  renderCard,
  renderStrip,
  noun,
}: {
  items: Item[];
  keyOf: (item: Item) => string;
  renderCard: (item: Item) => ReactNode;
  renderStrip: (item: Item) => ReactNode;
  noun: string;
}) {
  const [index, setIndex] = useState(0);
  // Après un rechargement (ajout, suppression), la position reste dans les bornes.
  const current = Math.min(index, Math.max(0, items.length - 1));
  const hasOlder = current < items.length - 1;
  const hasNewer = current > 0;

  /** Course du doigt pendant le geste. */
  const [drag] = useState(() => new Animated.Value(0));
  /** Arrivée de la nouvelle fiche : 1 depuis les bandeaux, -1 depuis le haut, 0 en place. */
  const [enter] = useState(() => new Animated.Value(0));
  /** Sens du dernier feuilletage, lu par l'effet qui anime l'arrivée de la fiche. */
  const lastDirection = useRef<Direction | null>(null);

  // La nouvelle fiche de tête est dessinée : on remet la course à zéro et on la fait entrer.
  useEffect(() => {
    const direction = lastDirection.current;
    if (direction == null) return;
    lastDirection.current = null;
    drag.setValue(0);
    enter.setValue(direction);
    Animated.spring(enter, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 4 }).start();
  }, [current, drag, enter]);

  /** Tourne la fiche de tête dans le sens donné, puis affiche sa voisine. */
  const flip = (direction: Direction, steps = 1) => {
    const target = Math.min(Math.max(current + direction * steps, 0), items.length - 1);
    if (target === current) {
      Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
      return;
    }
    Animated.timing(drag, { toValue: -direction * EXIT_DISTANCE, duration: EXIT_MS, useNativeDriver: true }).start(() => {
      lastDirection.current = direction;
      setIndex(target);
    });
  };

  /**
   * Fin du geste : tourne la fiche si la course ou la vitesse suffit, sinon la remet en place.
   *
   * @param dy Course verticale du doigt (négative vers le haut).
   * @param vy Vitesse verticale au lâcher.
   */
  const release = (dy: number, vy: number) => {
    if ((dy < -FLIP_DISTANCE || vy < -FLIP_VELOCITY) && hasOlder) flip(1);
    else if ((dy > FLIP_DISTANCE || vy > FLIP_VELOCITY) && hasNewer) flip(-1);
    else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
  };

  // Le geste ne s'active que dans un sens où il reste des fiches : sinon, le doigt fait
  // défiler la page comme d'habitude (en haut de pile, tirer vers le bas remonte l'écran).
  const pan = usePanGesture({
    runOnJS: true,
    disableReanimated: true,
    activeOffsetY: [hasOlder ? -ACTIVATION : -NO_LIMIT, hasNewer ? ACTIVATION : NO_LIMIT],
    failOffsetX: [-HORIZONTAL_FAIL, HORIZONTAL_FAIL],
    enabled: items.length > 1,
    onUpdate: (e) => drag.setValue(e.translationY),
    onDeactivate: (e) => release(e.translationY, e.velocityY),
  });

  if (items.length === 0) return null;
  const head = items[current];
  const strips = items.slice(current + 1, current + 1 + PEEK_COUNT);

  // Vers le haut, la fiche bascule en arrière autour de son bord supérieur (comme sur
  // l'anneau d'un Rolodex) ; vers le bas, elle glisse et s'efface.
  const headStyle = {
    opacity: Animated.add(
      drag.interpolate({ inputRange: [-EXIT_DISTANCE, 0, EXIT_DISTANCE], outputRange: [-0.9, 0, -0.9], extrapolate: 'clamp' }),
      enter.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0.5] }),
    ),
    transform: [
      { perspective: 900 },
      { translateY: drag.interpolate({ inputRange: [-EXIT_DISTANCE, 0, EXIT_DISTANCE], outputRange: [-40, 0, 70] }) },
      { translateY: enter.interpolate({ inputRange: [-1, 0, 1], outputRange: [-50, 0, 40] }) },
      { rotateX: drag.interpolate({ inputRange: [-EXIT_DISTANCE, 0], outputRange: ['80deg', '0deg'], extrapolate: 'clamp' }) },
      { rotateX: enter.interpolate({ inputRange: [-1, 0], outputRange: ['-70deg', '0deg'], extrapolate: 'clamp' }) },
    ],
    transformOrigin: 'top',
  } as const;

  return (
    <View>
      <DeckCounter
        position={current + 1}
        total={items.length}
        noun={noun}
        onNewer={hasNewer ? () => flip(-1) : undefined}
        onOlder={hasOlder ? () => flip(1) : undefined}
      />
      <GestureDetector gesture={pan}>
        <View>
          <Animated.View key={keyOf(head)} style={[styles.head, headStyle]}>
            {renderCard(head)}
          </Animated.View>
          {strips.map((item, i) => (
            <Pressable
              key={keyOf(item)}
              onPress={() => flip(1, i + 1)}
              accessibilityRole="button"
              accessibilityHint="Amène cette fiche en tête de pile"
              style={[styles.strip, { marginHorizontal: (i + 1) * PEEK_INSET, zIndex: PEEK_COUNT - i }]}>
              {renderStrip(item)}
            </Pressable>
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

/**
 * Compteur « 3 / 120 » et flèches pour feuilleter sans glisser
 * (utile aussi au lecteur d'écran, qui peut ajuster la position).
 */
function DeckCounter({
  position,
  total,
  noun,
  onNewer,
  onOlder,
}: {
  position: number;
  total: number;
  noun: string;
  onNewer?: () => void;
  onOlder?: () => void;
}) {
  return (
    <View
      style={styles.counter}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${noun} ${position} sur ${total}, du plus récent au plus ancien`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? onOlder?.() : onNewer?.())}>
      <ArrowButton glyph="▲" onPress={onNewer} />
      <T style={styles.counterText}>
        {position} / {total}
      </T>
      <ArrowButton glyph="▼" onPress={onOlder} />
    </View>
  );
}

/** Flèche du compteur ; grisée quand il n'y a plus de fiche dans ce sens. */
function ArrowButton({ glyph, onPress }: { glyph: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} hitSlop={12} style={styles.arrow}>
      <T style={[styles.arrowText, !onPress && { opacity: 0.25 }]}>{glyph}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { zIndex: PEEK_COUNT + 1 },
  strip: {
    height: STRIP_HEIGHT,
    marginTop: -Spacing.xs,
    paddingTop: Spacing.xs,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 0,
    borderColor: C.border,
    borderBottomLeftRadius: Radius,
    borderBottomRightRadius: Radius,
    elevation: 1,
  },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: Spacing.md, marginBottom: Spacing.sm },
  counterText: { fontFamily: Fonts.typewriter, fontSize: 13, color: C.textSecondary },
  arrow: { paddingHorizontal: Spacing.xs },
  arrowText: { fontSize: 16, color: C.ink },
});

/**
 * Pictogrammes tracés à l'encre (trait 2 px, extrémités arrondies), sur une grille 24 × 24.
 */
import Svg, { Path, Rect } from 'react-native-svg';

/** Propriétés communes des pictogrammes. */
interface IconProps {
  /** Couleur du trait. */
  color: string;
  /** Côté en points (28 par défaut). */
  size?: number;
}

/** Attributs de trait communs à tous les pictogrammes. */
const stroke = (color: string) => ({
  stroke: color,
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  fill: 'none',
});

/** Analyse : histogramme sur deux axes. */
export function ChartIcon({ color, size = 28 }: IconProps) {
  const s = stroke(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M3 3v18h18" {...s} />
      <Rect x={7} y={12} width={3} height={6} rx={0.5} {...s} />
      <Rect x={12} y={8} width={3} height={10} rx={0.5} {...s} />
      <Rect x={17} y={5} width={3} height={13} rx={0.5} {...s} />
    </Svg>
  );
}

/** Carburant : pompe à essence avec son pistolet. */
export function PumpIcon({ color, size = 28 }: IconProps) {
  const s = stroke(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={4} y={3} width={10} height={18} rx={1.5} {...s} />
      <Rect x={6.5} y={6} width={5} height={4} rx={0.5} {...s} />
      <Path d="M2.5 21h13" {...s} />
      <Path d="M14 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3" {...s} />
    </Svg>
  );
}

/** Ajout : signe plus. */
export function PlusIcon({ color, size = 28 }: IconProps) {
  const s = stroke(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 4v16M4 12h16" {...s} strokeWidth={2.5} />
    </Svg>
  );
}

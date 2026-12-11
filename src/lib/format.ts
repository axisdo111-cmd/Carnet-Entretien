/**
 * Mise en forme à la française (montants, kilométrages, nombres, dates) et lecture des saisies.
 *
 * Convention : une valeur absente (`null` / `undefined`) s'affiche « — ».
 * Les dates sont stockées au format ISO « aaaa-mm-jj » et affichées « jj/mm/aaaa ».
 */

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const km = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** Montant en euros : 1234.5 → « 1 234,50 € ». */
export function formatEuro(value: number | null | undefined): string {
  return value == null ? '—' : euro.format(value);
}

/** Kilométrage arrondi : 71799 → « 71 799 km ». */
export function formatKm(value: number | null | undefined): string {
  return value == null ? '—' : `${km.format(value)} km`;
}

/**
 * Nombre avec virgule décimale et espaces de milliers.
 *
 * @param digits Nombre maximal de décimales (2 par défaut ; les zéros finaux sont omis).
 */
export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value == null) return '—';
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits }).format(value);
}

/** Date ISO (« aaaa-mm-jj » ou date-heure) → « jj/mm/aaaa » ; renvoie le texte tel quel s'il est illisible. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

/** Date du jour au format ISO « aaaa-mm-jj » (heure locale). */
export function todayIso(): string {
  return toIsoDate(new Date());
}

/** Date locale → « aaaa-mm-jj », sans décalage UTC (évite de changer de jour la nuit). */
export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** « aaaa-mm-jj » → date locale à minuit (contrairement à `new Date(iso)`, qui lit en UTC). */
export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/**
 * Lit un nombre saisi par l'utilisateur, avec virgule ou point décimal et espaces tolérés.
 *
 * @example parseNumber('1 234,5') → 1234.5 ; parseNumber('') → null ; parseNumber('abc') → null
 */
export function parseNumber(text: string): number | null {
  const cleaned = text.replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Nombre → texte d'un champ de saisie, avec virgule décimale ; vide si absent. */
export function numberToInput(value: number | null | undefined): string {
  return value == null ? '' : String(value).replace('.', ',');
}

/**
 * Arrondi à un nombre donné de décimales.
 *
 * @example round(1.84761, 3) → 1.848
 */
export function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

/**
 * Masse de CO₂ lisible : en kilogrammes sous une tonne, en tonnes au-delà.
 *
 * @example formatCo2(840) → « 840 kg » ; formatCo2(39180) → « 39,18 t »
 */
export function formatCo2(kg: number): string {
  return kg >= 1000 ? `${formatNumber(kg / 1000, 2)} t` : `${formatNumber(kg, 0)} kg`;
}

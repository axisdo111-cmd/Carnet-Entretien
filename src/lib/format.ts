const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const km = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function formatEuro(value: number | null | undefined): string {
  return value == null ? '—' : euro.format(value);
}

export function formatKm(value: number | null | undefined): string {
  return value == null ? '—' : `${km.format(value)} km`;
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value == null) return '—';
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits }).format(value);
}

/** Date ISO (yyyy-mm-dd ou datetime) → jj/mm/aaaa */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

/** Date locale → yyyy-mm-dd (sans décalage UTC). */
export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/** Saisie utilisateur ("12,5", "1 234") → nombre, ou null si vide / invalide. */
export function parseNumber(text: string): number | null {
  const cleaned = text.replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Nombre → texte de champ de saisie (virgule décimale). */
export function numberToInput(value: number | null | undefined): string {
  return value == null ? '' : String(value).replace('.', ',');
}

export function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

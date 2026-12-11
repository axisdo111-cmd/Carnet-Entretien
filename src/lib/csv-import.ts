/**
 * Lecture d'exports CSV d'autres carnets (ex. colonnes
 * « Date;Véhicule;Rubrique;Dépense;Prix;Volume (L);…;Kilométrage (km);…;Plein partiel;Commentaire »).
 * Les colonnes sont reconnues par leur nom (accents, casse et unités entre parenthèses ignorés).
 * Module sans dépendance à React Native : testable directement avec Node.
 */

/** Une ligne de dépense lue dans le fichier. */
export interface ParsedRow {
  /** numéro de ligne dans le fichier (1 = en-tête) */
  line: number;
  /** Nom du véhicule tel qu'écrit dans le fichier. */
  vehicle: string;
  /** `fuel` : plein de carburant ; `other` : toute autre dépense. */
  kind: 'fuel' | 'other';
  /** libellé de rubrique d'origine (« Carburant », « Entretien »…) */
  category: string;
  /** Date ISO « aaaa-mm-jj ». */
  date: string;
  mileage: number;
  quantity: number | null;
  unitPrice: number | null;
  total: number | null;
  /** `false` si la colonne « Plein partiel » vaut oui. */
  fullTank: boolean;
  station: string | null;
  comment: string | null;
}

/** Résultat de la lecture d'un fichier : lignes valides, erreurs par ligne, colonnes reconnues. */
export interface ParseResult {
  rows: ParsedRow[];
  errors: { line: number; message: string }[];
  /** colonnes reconnues, pour information */
  columns: string[];
}

/** Résumé d'un véhicule du fichier, affiché dans l'aperçu avant import. */
export interface VehicleGroup {
  name: string;
  fuelCount: number;
  otherCount: number;
  firstDate: string;
  lastDate: string;
  minMileage: number;
  maxMileage: number;
}

/** Champs reconnus dans l'en-tête du fichier. */
type Field =
  | 'date'
  | 'vehicle'
  | 'category'
  | 'total'
  | 'unitPrice'
  | 'quantity'
  | 'mileage'
  | 'partial'
  | 'full'
  | 'station'
  | 'comment';

/** Noms de colonne acceptés pour chaque champ (déjà normalisés : minuscules, sans accents ni unité). */
const ALIASES: Record<Field, string[]> = {
  date: ['date', 'jour'],
  vehicle: ['vehicule', 'voiture', 'vehicle', 'immatriculation'],
  category: ['rubrique', 'categorie', 'type', 'nature'],
  total: ['depense', 'montant', 'cout', 'total', 'prix total', 'montant paye'],
  unitPrice: ['prix', 'prix unitaire', 'prix/l', 'prix au litre', 'prix par litre'],
  quantity: ['volume', 'quantite', 'litres', 'litre'],
  mileage: ['kilometrage', 'compteur', 'odometre', 'km'],
  partial: ['plein partiel', 'partiel'],
  full: ['plein complet', 'plein'],
  station: ['station', 'lieu', 'station-service'],
  comment: ['commentaire', 'commentaires', 'notes', 'note', 'remarque'],
};

/** Rubriques considérées comme un plein de carburant. */
const FUEL_CATEGORIES = ['carburant', 'plein', 'essence', 'gazole', 'gasoil', 'diesel', 'recharge', 'gpl', 'e85'];

/**
 * Normalise un libellé pour comparer des noms de colonne ou des valeurs :
 * sans accents, sans texte entre parenthèses, en minuscules, espaces réduits.
 *
 * @example normalize('Volume (L)') → « volume »
 */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Découpe un CSV (guillemets, séparateur ; , ou tabulation détecté sur l'en-tête). */
export function splitCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const firstLine = clean.slice(0, clean.search(/\r?\n|$/));
  const sep = [';', '\t', ','].reduce((best, c) =>
    firstLine.split(c).length > firstLine.split(best).length ? c : best,
  );
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Lit un nombre d'une cellule (« 1 234,56 € », « 45,2 L ») ; `null` si vide ou illisible. */
function num(s: string | undefined): number | null {
  if (s == null) return null;
  const cleaned = s.replace(/[\s €]/g, '').replace(/[Ll]$/, '').replace(',', '.');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** jj/mm/aaaa, jj-mm-aaaa, jj.mm.aa ou aaaa-mm-jj → aaaa-mm-jj */
export function parseDate(s: string): string | null {
  const t = s.trim().split(/[ T]/)[0];
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return iso(y, +m[2], +m[1]);
  }
  return null;
}

/** Assemble une date ISO, ou `null` si le mois ou le jour sont hors limites. */
function iso(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Interprète une cellule « oui / non » (oui, yes, x, 1, vrai…). */
function yes(s: string | undefined): boolean {
  return ['oui', 'yes', 'o', 'y', 'x', '1', 'vrai', 'true'].includes(normalize(s ?? ''));
}

/**
 * Lit le contenu d'un fichier CSV d'historique.
 *
 * - séparateur détecté automatiquement (« ; », tabulation ou « , ») ;
 * - colonnes reconnues par leur nom (voir `ALIASES`), dans n'importe quel ordre ;
 * - si l'un des trois montants (dépense, prix, volume) manque, il est déduit des deux autres ;
 * - une ligne illisible est signalée dans `errors` sans bloquer les autres.
 */
export function parseCsv(text: string): ParseResult {
  const table = splitCsv(text);
  const errors: ParseResult['errors'] = [];
  if (table.length < 2) return { rows: [], errors: [{ line: 1, message: 'Fichier vide ou sans données.' }], columns: [] };

  const header = table[0].map(normalize);
  const col = {} as Record<Field, number>;
  for (const field of Object.keys(ALIASES) as Field[]) {
    col[field] = header.findIndex((h) => ALIASES[field].includes(h));
  }
  const columns = (Object.keys(col) as Field[]).filter((f) => col[f] >= 0);
  const missing = (['date', 'mileage'] as Field[]).filter((f) => col[f] < 0);
  if (missing.length) {
    return {
      rows: [],
      errors: [{ line: 1, message: `Colonnes introuvables : ${missing.map((f) => ALIASES[f][0]).join(', ')}.` }],
      columns,
    };
  }

  const get = (cells: string[], f: Field) => (col[f] >= 0 ? cells[col[f]]?.trim() : undefined);
  const rows: ParsedRow[] = [];

  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const date = parseDate(get(cells, 'date') ?? '');
    const mileage = num(get(cells, 'mileage'));
    if (!date) return errors.push({ line, message: `Date illisible « ${get(cells, 'date') ?? ''} ».` });
    if (mileage == null) return errors.push({ line, message: 'Kilométrage manquant.' });

    const category = get(cells, 'category') || 'Carburant';
    let quantity = num(get(cells, 'quantity'));
    let unitPrice = num(get(cells, 'unitPrice'));
    let total = num(get(cells, 'total'));
    const isFuel = FUEL_CATEGORIES.includes(normalize(category)) || (col.category < 0 && quantity != null);

    if (isFuel) {
      // Complète la valeur manquante parmi quantité / prix unitaire / montant.
      if (total == null && quantity != null && unitPrice != null) total = Math.round(quantity * unitPrice * 100) / 100;
      if (unitPrice == null && quantity && total != null) unitPrice = Math.round((total / quantity) * 1000) / 1000;
      if (quantity == null && unitPrice && total != null) quantity = Math.round((total / unitPrice) * 100) / 100;
      if (!quantity || quantity <= 0) return errors.push({ line, message: 'Quantité de carburant manquante.' });
      if (total == null) return errors.push({ line, message: 'Montant manquant.' });
    }

    const fullTank = col.partial >= 0 ? !yes(get(cells, 'partial')) : col.full >= 0 ? yes(get(cells, 'full')) : true;
    rows.push({
      line,
      vehicle: get(cells, 'vehicle') || 'Véhicule importé',
      kind: isFuel ? 'fuel' : 'other',
      category,
      date,
      mileage: Math.round(mileage),
      quantity,
      unitPrice,
      total,
      fullTank,
      station: get(cells, 'station') || null,
      comment: get(cells, 'comment') || null,
    });
  });

  return { rows, errors, columns };
}

/** Regroupe les lignes par véhicule : nombres de pleins et de dépenses, dates et kilométrages extrêmes. */
export function groupByVehicle(rows: ParsedRow[]): VehicleGroup[] {
  const map = new Map<string, VehicleGroup>();
  for (const r of rows) {
    const g = map.get(r.vehicle) ?? {
      name: r.vehicle,
      fuelCount: 0,
      otherCount: 0,
      firstDate: r.date,
      lastDate: r.date,
      minMileage: r.mileage,
      maxMileage: r.mileage,
    };
    if (r.kind === 'fuel') g.fuelCount++;
    else g.otherCount++;
    if (r.date < g.firstDate) g.firstDate = r.date;
    if (r.date > g.lastDate) g.lastDate = r.date;
    g.minMileage = Math.min(g.minMileage, r.mileage);
    g.maxMileage = Math.max(g.maxMileage, r.mileage);
    map.set(r.vehicle, g);
  }
  return [...map.values()].sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

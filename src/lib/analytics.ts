/**
 * Calculs d'analyse : agrégats mensuels, bilan, CO₂, exports CSV.
 * Module pur (sans React Native) : testable directement avec Node.
 */
import { computeConsumption, detectGaps, type HistoryGap } from './stats';
import type { FuelEntry, FuelType, MaintenanceEntry, RepairWithTotal, Vehicle } from './types';

/**
 * Facteurs d'émission indicatifs : CO₂ émis à la combustion (à l'échappement), en kg par litre
 * (par kWh pour l'électrique : contenu carbone moyen du réseau électrique français).
 * Hors fabrication et transport du carburant (l'analyse « du puits à la roue » ajoute ~20 %).
 */
export const CO2_FACTORS: Record<FuelType, number> = {
  gazole: 2.65,
  hybride_gazole: 2.65,
  sp95: 2.31,
  sp98: 2.31,
  sp95e10: 2.24,
  hybride_essence: 2.24,
  e85: 1.61,
  gpl: 1.66,
  electrique: 0.06,
};

/** Précaution de lecture affichée sous le graphique du CO₂. */
export const CO2_NOTE =
  'CO₂ à la combustion, facteurs indicatifs (gazole 2,65 kg/L, essence 2,31 kg/L, E10 2,24 kg/L, ' +
  'GPL 1,66 kg/L, E85 1,61 kg/L, électricité 0,06 kg/kWh). Hors production du carburant.';

/** Agrégats d'un mois (une ligne du bilan mensuel). */
export interface MonthRow {
  /** aaaa-mm */
  month: string;
  /** Kilomètres parcourus, rattachés au mois du plein qui les clôt. */
  distance: number;
  /** Carburant acheté. */
  quantity: number;
  /** Dépense carburant. */
  fuelCost: number;
  /** Dépenses d'entretien et de réparation. */
  otherCost: number;
  /** CO₂ émis par le carburant acheté, en kg. */
  co2: number;
  /** L/100 km des pleins complets clôturés ce mois-ci, null si aucun */
  consumption: number | null;
  /** prix moyen payé (€/L), null si aucun plein */
  avgPrice: number | null;
  /** Nombre de pleins. */
  fills: number;
}

/**
 * Bilan d'une sélection (un véhicule ou tous) sur une période.
 * Les ratios valent `null` quand leur dénominateur est nul.
 */
export interface Summary {
  /** Kilomètres parcourus (hors interruptions d'historique). */
  distance: number;
  quantity: number;
  fuelCost: number;
  otherCost: number;
  totalCost: number;
  /** CO₂ total, en kg. */
  co2: number;
  fills: number;
  /** Consommation moyenne plein à plein (L/100 km). */
  consumption: number | null;
  /** Prix moyen payé, pondéré par les volumes (€/L). */
  avgPrice: number | null;
  /** Dépense carburant / distance (€/km). */
  fuelCostPerKm: number | null;
  /** Toutes dépenses / distance (€/km). */
  totalCostPerKm: number | null;
  /** Distance par litre (ou par kWh). */
  kmPerUnit: number | null;
  /** Distance par euro de carburant. */
  kmPerEuro: number | null;
  /** CO₂ par kilomètre, en g/km. */
  co2PerKm: number | null;
  /** interruptions d'historique détectées sur la période (exclues des calculs) */
  gaps: HistoryGap[];
}

/** Données brutes analysées : véhicules et tout leur historique. */
export interface AnalysisInput {
  vehicles: Vehicle[];
  fuel: FuelEntry[];
  maintenance: MaintenanceEntry[];
  repairs: RepairWithTotal[];
}

/** Mois d'une date ISO : « 2026-05-14 » → « 2026-05 ». */
export const monthOf = (date: string) => date.slice(0, 7);

/** Mois de départ (aaaa-mm) pour une période de n mois se terminant au mois de `today`. */
export function periodStart(months: number | null, today = new Date()): string | null {
  if (months == null) return null;
  const d = new Date(today.getFullYear(), today.getMonth() - (months - 1), 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Mois suivant : « 2026-12 » → « 2027-01 ». */
function nextMonth(m: string): string {
  const [y, mo] = m.split('-').map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
}

/**
 * Distance parcourue depuis le plein précédent du même véhicule, pour chaque plein.
 *
 * @param breaks Pleins qui suivent une interruption d'historique : leur distance est ignorée.
 * @returns Table plein → distance (le premier plein de chaque véhicule n'y figure pas).
 */
export function distancesById(fuel: FuelEntry[], breaks: Set<number> = new Set()): Map<number, number> {
  const byVehicle = new Map<number, FuelEntry[]>();
  for (const e of fuel) byVehicle.set(e.vehicle_id, [...(byVehicle.get(e.vehicle_id) ?? []), e]);
  const out = new Map<number, number>();
  for (const list of byVehicle.values()) {
    list.sort((a, b) => a.mileage - b.mileage || a.date.localeCompare(b.date));
    for (let i = 1; i < list.length; i++) {
      const d = list[i].mileage - list[i - 1].mileage;
      if (d > 0 && !breaks.has(list[i].id)) out.set(list[i].id, d);
    }
  }
  return out;
}

/**
 * Agrégats par mois. Les distances et consommations sont calculées sur tout l'historique
 * (pour que le premier plein de la période ait sa distance), puis filtrées sur la période.
 *
 * @param fromMonth Premier mois inclus (« aaaa-mm »), ou `null` pour tout l'historique.
 * @returns Un élément par mois, sans trou, du premier mois à aujourd'hui.
 */
export function monthly(input: AnalysisInput, fromMonth: string | null): MonthRow[] {
  const rows = new Map<string, MonthRow & { segQ: number; segD: number }>();
  const row = (m: string) => {
    let r = rows.get(m);
    if (!r) {
      r = { month: m, distance: 0, quantity: 0, fuelCost: 0, otherCost: 0, co2: 0, consumption: null, avgPrice: null, fills: 0, segQ: 0, segD: 0 };
      rows.set(m, r);
    }
    return r;
  };
  const inPeriod = (date: string) => fromMonth == null || monthOf(date) >= fromMonth;

  const breaks = new Set(detectGaps(input.fuel).map((g) => g.entryId));
  const dist = distancesById(input.fuel, breaks);
  for (const e of input.fuel) {
    if (!inPeriod(e.date)) continue;
    const r = row(monthOf(e.date));
    r.distance += dist.get(e.id) ?? 0;
    r.quantity += e.quantity;
    r.fuelCost += e.total_price;
    r.co2 += e.quantity * CO2_FACTORS[e.fuel_type];
    r.fills++;
  }

  const byVehicle = new Map<number, FuelEntry[]>();
  for (const e of input.fuel) byVehicle.set(e.vehicle_id, [...(byVehicle.get(e.vehicle_id) ?? []), e]);
  const dateById = new Map(input.fuel.map((e) => [e.id, e.date]));
  for (const list of byVehicle.values()) {
    for (const s of computeConsumption(list, breaks).segments) {
      const date = dateById.get(s.entryId)!;
      if (!inPeriod(date)) continue;
      const r = row(monthOf(date));
      r.segQ += s.quantity;
      r.segD += s.distance;
    }
  }

  for (const m of input.maintenance) if (inPeriod(m.date)) row(monthOf(m.date)).otherCost += m.cost ?? 0;
  for (const rep of input.repairs) if (inPeriod(rep.date)) row(monthOf(rep.date)).otherCost += (rep.labor_cost ?? 0) + rep.parts_total;

  if (rows.size === 0) return [];
  // Mois continus (mois sans activité inclus) pour un axe temporel régulier.
  const keys = [...rows.keys()].sort();
  const first = keys[0];
  const last = keys[keys.length - 1];
  const out: MonthRow[] = [];
  for (let m = first; m <= last; m = nextMonth(m)) {
    const r = rows.get(m) ?? row(m);
    out.push({
      month: r.month,
      distance: r.distance,
      quantity: r.quantity,
      fuelCost: r.fuelCost,
      otherCost: r.otherCost,
      co2: r.co2,
      fills: r.fills,
      consumption: r.segD > 0 ? (r.segQ / r.segD) * 100 : null,
      avgPrice: r.quantity > 0 ? r.fuelCost / r.quantity : null,
    });
  }
  return out;
}

/**
 * Bilan d'une période : totaux, ratios et CO₂. La consommation vient des segments
 * plein complet → plein complet ; les interruptions d'historique sont exclues des distances.
 *
 * @param fromMonth Premier mois inclus (« aaaa-mm »), ou `null` pour tout l'historique.
 */
export function summarize(input: AnalysisInput, fromMonth: string | null): Summary {
  const months = monthly(input, fromMonth);
  const sum = (f: (m: MonthRow) => number) => months.reduce((s, m) => s + f(m), 0);
  const distance = sum((m) => m.distance);
  const quantity = sum((m) => m.quantity);
  const fuelCost = sum((m) => m.fuelCost);
  const otherCost = sum((m) => m.otherCost);
  const co2 = sum((m) => m.co2);

  // Consommation pondérée : Σ litres des segments / Σ km des segments, sur la période.
  let segQ = 0;
  let segD = 0;
  const inPeriod = (date: string) => fromMonth == null || monthOf(date) >= fromMonth;
  const dateById = new Map(input.fuel.map((e) => [e.id, e.date]));
  const byVehicle = new Map<number, FuelEntry[]>();
  for (const e of input.fuel) byVehicle.set(e.vehicle_id, [...(byVehicle.get(e.vehicle_id) ?? []), e]);
  const gaps = detectGaps(input.fuel).filter((g) => inPeriod(g.date));
  const breaks = new Set(detectGaps(input.fuel).map((g) => g.entryId));
  for (const list of byVehicle.values()) {
    for (const s of computeConsumption(list, breaks).segments) {
      if (!inPeriod(dateById.get(s.entryId)!)) continue;
      segQ += s.quantity;
      segD += s.distance;
    }
  }
  const consumption = segD > 0 ? (segQ / segD) * 100 : null;

  return {
    distance,
    quantity,
    fuelCost,
    otherCost,
    totalCost: fuelCost + otherCost,
    co2,
    fills: sum((m) => m.fills),
    consumption,
    avgPrice: quantity > 0 ? fuelCost / quantity : null,
    fuelCostPerKm: distance > 0 ? fuelCost / distance : null,
    totalCostPerKm: distance > 0 ? (fuelCost + otherCost) / distance : null,
    kmPerUnit: consumption ? 100 / consumption : null,
    kmPerEuro: fuelCost > 0 ? distance / fuelCost : null,
    co2PerKm: distance > 0 ? (co2 * 1000) / distance : null,
    gaps,
  };
}

/** Restreint les données à un seul véhicule. */
export function forVehicle(input: AnalysisInput, vehicleId: number): AnalysisInput {
  return {
    vehicles: input.vehicles.filter((v) => v.id === vehicleId),
    fuel: input.fuel.filter((e) => e.vehicle_id === vehicleId),
    maintenance: input.maintenance.filter((e) => e.vehicle_id === vehicleId),
    repairs: input.repairs.filter((e) => e.vehicle_id === vehicleId),
  };
}

// ---------- Exports CSV (séparateur « ; », virgule décimale, compatible Excel / LibreOffice) ----------

/** Nombre CSV à virgule décimale, arrondi ; vide si absent. */
const dec = (n: number | null | undefined, digits = 2) =>
  n == null || !Number.isFinite(n) ? '' : String(Math.round(n * 10 ** digits) / 10 ** digits).replace('.', ',');

/** Cellule CSV, entourée de guillemets si elle contient un séparateur, un guillemet ou un saut de ligne. */
function cell(v: string): string {
  return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Assemble un CSV complet : BOM UTF-8, séparateur « ; », fins de ligne Windows. */
function toCsv(header: string[], rows: string[][]): string {
  // BOM : Excel reconnaît alors l'UTF-8 (accents).
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

/** Date ISO → « jj/mm/aaaa ». */
const frDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

/**
 * Export de l'historique au format de l'import (aller-retour possible) :
 * pleins en rubrique « Carburant », entretiens et réparations dans leurs rubriques.
 *
 * @param operationLabel Libellé d'une opération d'entretien, pour le commentaire.
 */
export function exportHistoryCsv(input: AnalysisInput, operationLabel: (op: string) => string): string {
  const name = new Map(input.vehicles.map((v) => [v.id, v.name]));
  const dist = distancesById(input.fuel);
  type Line = { date: string; mileage: number; cells: string[] };
  const lines: Line[] = [];

  for (const e of input.fuel) {
    const d = dist.get(e.id);
    lines.push({
      date: e.date,
      mileage: e.mileage,
      cells: [
        frDate(e.date),
        name.get(e.vehicle_id) ?? '',
        'Carburant',
        dec(e.total_price),
        dec(e.unit_price, 3),
        dec(e.quantity),
        d != null ? String(e.mileage - d) : '',
        String(e.mileage),
        d != null ? String(d) : '',
        e.full_tank ? '' : 'Oui',
        [e.station_name, e.notes].filter(Boolean).join(' — '),
      ],
    });
  }
  for (const m of input.maintenance) {
    const ops = (JSON.parse(m.operations) as string[]).map(operationLabel).join(', ');
    lines.push({
      date: m.date,
      mileage: m.mileage,
      cells: [frDate(m.date), name.get(m.vehicle_id) ?? '', 'Entretien', dec(m.cost), '', '', '', String(m.mileage), '', '', [ops, m.garage, m.notes].filter(Boolean).join(' — ')],
    });
  }
  for (const r of input.repairs) {
    lines.push({
      date: r.date,
      mileage: r.mileage,
      cells: [
        frDate(r.date),
        name.get(r.vehicle_id) ?? '',
        'Réparation',
        dec((r.labor_cost ?? 0) + r.parts_total),
        '',
        '',
        '',
        String(r.mileage),
        '',
        '',
        [r.title, r.garage, r.work_done].filter(Boolean).join(' — '),
      ],
    });
  }
  lines.sort((a, b) => a.date.localeCompare(b.date) || a.mileage - b.mileage);
  return toCsv(
    ['Date', 'Véhicule', 'Rubrique', 'Dépense', 'Prix', 'Volume (L)', 'Kilométrage précédent (km)', 'Kilométrage (km)', 'Kilométrage parcouru (km)', 'Plein partiel', 'Commentaire'],
    lines.map((l) => l.cells),
  );
}

/** Bilan mensuel au format CSV : une ligne par mois de la période. */
export function exportMonthlyCsv(rows: MonthRow[]): string {
  return toCsv(
    ['Mois', 'Distance (km)', 'Carburant (L)', 'Dépense carburant (€)', 'Entretien et réparations (€)', 'Consommation (L/100 km)', 'Prix moyen (€/L)', 'CO2 (kg)', 'Pleins'],
    rows.map((r) => [
      r.month.split('-').reverse().join('/'),
      String(Math.round(r.distance)),
      dec(r.quantity),
      dec(r.fuelCost),
      dec(r.otherCost),
      dec(r.consumption),
      dec(r.avgPrice, 3),
      dec(r.co2, 1),
      String(r.fills),
    ]),
  );
}

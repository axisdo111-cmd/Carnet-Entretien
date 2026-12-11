import type { FuelEntry } from './types';

export interface ConsumptionSegment {
  /** id du plein complet qui clôt le segment */
  entryId: number;
  distance: number;
  quantity: number;
  /** L/100 km (ou kWh/100 km) */
  consumption: number;
}

/**
 * Consommation par la méthode « plein à plein » :
 * entre deux pleins complets, on additionne les quantités de tous les pleins
 * (partiels compris) qui suivent le premier plein complet, et on divise par
 * la distance parcourue. Les pleins partiels seuls ne permettent pas de calcul.
 */
export function computeConsumption(
  entries: FuelEntry[],
  /** pleins qui suivent une interruption d'historique : aucun segment ne se clôt dessus */
  breaks: Set<number> = new Set(),
): {
  segments: ConsumptionSegment[];
  average: number | null;
} {
  const sorted = [...entries].sort((a, b) => a.mileage - b.mileage || a.date.localeCompare(b.date));
  const segments: ConsumptionSegment[] = [];
  let lastFull: FuelEntry | null = null;
  let accumulated = 0;

  for (const e of sorted) {
    if (breaks.has(e.id)) {
      // Pleins manquants avant celui-ci : on repart de zéro.
      lastFull = e.full_tank === 1 ? e : null;
      accumulated = 0;
      continue;
    }
    if (lastFull) accumulated += e.quantity;
    if (e.full_tank === 1) {
      if (lastFull) {
        const distance = e.mileage - lastFull.mileage;
        if (distance > 0) {
          segments.push({
            entryId: e.id,
            distance,
            quantity: accumulated,
            consumption: (accumulated / distance) * 100,
          });
        }
      }
      lastFull = e;
      accumulated = 0;
    }
  }

  const totalDistance = segments.reduce((s, x) => s + x.distance, 0);
  const totalQuantity = segments.reduce((s, x) => s + x.quantity, 0);
  return {
    segments,
    average: totalDistance > 0 ? (totalQuantity / totalDistance) * 100 : null,
  };
}

export interface HistoryGap {
  entryId: number;
  vehicleId: number;
  date: string;
  distance: number;
}

/**
 * Détecte les interruptions d'historique (pleins non saisis) : un plein dont la consommation
 * apparente (quantité / distance depuis le plein précédent) est inférieure à 35 % de la médiane
 * du véhicule, sur plus de 1 000 km. Ex. : 21 L pour 11 900 km après 4 mois sans saisie.
 */
export function detectGaps(entries: FuelEntry[]): HistoryGap[] {
  const byVehicle = new Map<number, FuelEntry[]>();
  for (const e of entries) byVehicle.set(e.vehicle_id, [...(byVehicle.get(e.vehicle_id) ?? []), e]);
  const gaps: HistoryGap[] = [];
  for (const list of byVehicle.values()) {
    const sorted = [...list].sort((a, b) => a.mileage - b.mileage || a.date.localeCompare(b.date));
    const implied: { e: FuelEntry; d: number; c: number }[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const d = sorted[i].mileage - sorted[i - 1].mileage;
      if (d > 0) implied.push({ e: sorted[i], d, c: (sorted[i].quantity / d) * 100 });
    }
    if (implied.length < 4) continue;
    const cs = implied.map((x) => x.c).sort((a, b) => a - b);
    const median = cs[Math.floor(cs.length / 2)];
    for (const x of implied) {
      if (x.d > 1000 && x.c < median * 0.35) {
        gaps.push({ entryId: x.e.id, vehicleId: x.e.vehicle_id, date: x.e.date, distance: x.d });
      }
    }
  }
  return gaps;
}

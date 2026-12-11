/**
 * Import en base des lignes d'un historique CSV (voir `lib/csv-import` pour la lecture du fichier).
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { defaultFuelFor } from '@/lib/constants';
import type { ParsedRow } from '@/lib/csv-import';
import type { FuelType, Vehicle } from '@/lib/types';

import { getVehicle } from './vehicles';

/** Destination d'un véhicule du fichier : un véhicule existant, ou un véhicule à créer. */
export type ImportTarget = { vehicleId: number } | { create: { name: string; fuel_type: FuelType } };

/** Bilan d'un import, affiché à l'utilisateur. */
export interface ImportReport {
  vehiclesCreated: number;
  fuelAdded: number;
  /** Lignes hors carburant, enregistrées comme entretiens « autre ». */
  otherAdded: number;
  /** Lignes déjà présentes en base, ignorées. */
  duplicates: number;
}

/** Clé de doublon d'un plein : véhicule, date, kilométrage et quantité. */
function fuelKey(vehicleId: number, date: string, mileage: number, quantity: number): string {
  return `${vehicleId}|${date}|${mileage}|${quantity.toFixed(2)}`;
}

/** Clé de doublon d'une autre dépense : véhicule, date, kilométrage et montant. */
function otherKey(vehicleId: number, date: string, mileage: number, cost: number | null): string {
  return `${vehicleId}|${date}|${mileage}|${(cost ?? 0).toFixed(2)}`;
}

/**
 * Importe des lignes CSV analysées, dans une seule transaction.
 *
 * - Les véhicules marqués « à créer » sont créés d'abord.
 * - Les lignes « carburant » deviennent des pleins ; les autres, des entretiens « autre »
 *   dont la note reprend la rubrique et le commentaire.
 * - Les lignes déjà présentes (même véhicule, date, kilométrage et quantité / montant)
 *   sont ignorées : réimporter un export plus récent n'ajoute que les nouveautés.
 *
 * @param targets Nom du véhicule dans le fichier → destination choisie par l'utilisateur.
 * @returns Le bilan de l'import.
 */
export async function importRows(
  db: SQLiteDatabase,
  rows: ParsedRow[],
  targets: Map<string, ImportTarget>,
): Promise<ImportReport> {
  const report: ImportReport = { vehiclesCreated: 0, fuelAdded: 0, otherAdded: 0, duplicates: 0 };

  await db.withTransactionAsync(async () => {
    // 1. Résolution (ou création) du véhicule de chaque nom du fichier.
    const ids = new Map<string, number>();
    for (const [name, target] of targets) {
      if ('vehicleId' in target) ids.set(name, target.vehicleId);
      else {
        const res = await db.runAsync(
          "INSERT INTO vehicles (name, fuel_type, usage) VALUES (?, ?, 'perso')",
          target.create.name,
          target.create.fuel_type,
        );
        ids.set(name, res.lastInsertRowId);
        report.vehiclesCreated++;
      }
    }

    // 2. Empreintes des lignes déjà en base, pour écarter les doublons.
    const vehicleIds = [...new Set(ids.values())];
    const placeholders = vehicleIds.map(() => '?').join(',') || 'NULL';
    const existingFuel = new Set(
      (
        await db.getAllAsync<{ vehicle_id: number; date: string; mileage: number; quantity: number }>(
          `SELECT vehicle_id, date, mileage, quantity FROM fuel_entries WHERE vehicle_id IN (${placeholders})`,
          vehicleIds,
        )
      ).map((r) => fuelKey(r.vehicle_id, r.date, r.mileage, r.quantity)),
    );
    const existingOther = new Set(
      (
        await db.getAllAsync<{ vehicle_id: number; date: string; mileage: number; cost: number | null }>(
          `SELECT vehicle_id, date, mileage, cost FROM maintenance_entries WHERE vehicle_id IN (${placeholders})`,
          vehicleIds,
        )
      ).map((r) => otherKey(r.vehicle_id, r.date, r.mileage, r.cost)),
    );
    const vehicles = new Map<number, Vehicle>();
    for (const id of vehicleIds) {
      const v = await getVehicle(db, id);
      if (v) vehicles.set(id, v);
    }

    // 3. Insertion des lignes nouvelles.
    for (const r of rows) {
      const vid = ids.get(r.vehicle);
      if (vid == null) continue;
      if (r.kind === 'fuel') {
        const key = fuelKey(vid, r.date, r.mileage, r.quantity!);
        if (existingFuel.has(key)) {
          report.duplicates++;
          continue;
        }
        existingFuel.add(key);
        await db.runAsync(
          `INSERT INTO fuel_entries (vehicle_id, date, mileage, fuel_type, quantity, total_price, unit_price, full_tank, station_name, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          vid,
          r.date,
          r.mileage,
          defaultFuelFor(vehicles.get(vid)?.fuel_type ?? 'gazole'),
          r.quantity!,
          r.total!,
          r.unitPrice ?? Math.round((r.total! / r.quantity!) * 1000) / 1000,
          r.fullTank ? 1 : 0,
          r.station,
          r.comment,
        );
        report.fuelAdded++;
      } else {
        const key = otherKey(vid, r.date, r.mileage, r.total);
        if (existingOther.has(key)) {
          report.duplicates++;
          continue;
        }
        existingOther.add(key);
        await db.runAsync(
          `INSERT INTO maintenance_entries (vehicle_id, date, mileage, operations, cost, notes) VALUES (?, ?, ?, ?, ?, ?)`,
          vid,
          r.date,
          r.mileage,
          JSON.stringify(['autre']),
          r.total,
          [r.category, r.comment].filter(Boolean).join(' — ') || null,
        );
        report.otherAdded++;
      }
    }
  });
  return report;
}

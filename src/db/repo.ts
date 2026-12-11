import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { defaultFuelFor } from '@/lib/constants';
import type { ParsedRow } from '@/lib/csv-import';
import type {
  FuelEntry,
  FuelType,
  MaintenanceEntry,
  Repair,
  RepairPart,
  RepairWithTotal,
  Vehicle,
} from '@/lib/types';

type Insert<T> = Omit<T, 'id'>;

/** INSERT ou UPDATE générique à partir d'un objet colonne → valeur. */
async function save(
  db: SQLiteDatabase,
  table: string,
  values: Record<string, SQLiteBindValue>,
  id?: number,
): Promise<number> {
  const cols = Object.keys(values);
  const params = cols.map((c) => values[c]);
  if (id != null) {
    await db.runAsync(
      `UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      [...params, id],
    );
    return id;
  }
  const res = await db.runAsync(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    params,
  );
  return res.lastInsertRowId;
}

// ---------- Véhicules ----------

export interface VehicleSummary extends Vehicle {
  last_mileage: number | null;
}

export function listVehicles(db: SQLiteDatabase) {
  return db.getAllAsync<VehicleSummary>(`
    SELECT v.*, NULLIF(MAX(
      COALESCE(v.initial_mileage, 0),
      COALESCE((SELECT MAX(mileage) FROM fuel_entries WHERE vehicle_id = v.id), 0),
      COALESCE((SELECT MAX(mileage) FROM maintenance_entries WHERE vehicle_id = v.id), 0),
      COALESCE((SELECT MAX(mileage) FROM repairs WHERE vehicle_id = v.id), 0)
    ), 0) AS last_mileage
    FROM vehicles v
    ORDER BY v.name COLLATE NOCASE`);
}

export function getVehicle(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Vehicle>('SELECT * FROM vehicles WHERE id = ?', id);
}

export function saveVehicle(
  db: SQLiteDatabase,
  v: Omit<Insert<Vehicle>, 'created_at'>,
  id?: number,
) {
  return save(db, 'vehicles', { ...v }, id);
}

export async function deleteVehicle(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM vehicles WHERE id = ?', id);
}

/** Kilométrage le plus élevé connu pour le véhicule (tous historiques confondus). */
export async function getLastMileage(db: SQLiteDatabase, vehicleId: number): Promise<number | null> {
  const row = await db.getFirstAsync<{ m: number | null }>(
    `SELECT MAX(m) AS m FROM (
      SELECT initial_mileage AS m FROM vehicles WHERE id = ?1
      UNION ALL SELECT MAX(mileage) FROM fuel_entries WHERE vehicle_id = ?1
      UNION ALL SELECT MAX(mileage) FROM maintenance_entries WHERE vehicle_id = ?1
      UNION ALL SELECT MAX(mileage) FROM repairs WHERE vehicle_id = ?1
    )`,
    vehicleId,
  );
  return row?.m ?? null;
}

// ---------- Pleins ----------

export function listFuel(db: SQLiteDatabase, vehicleId: number) {
  return db.getAllAsync<FuelEntry>(
    'SELECT * FROM fuel_entries WHERE vehicle_id = ? ORDER BY mileage DESC, date DESC',
    vehicleId,
  );
}

export function getFuel(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<FuelEntry>('SELECT * FROM fuel_entries WHERE id = ?', id);
}

export function saveFuel(db: SQLiteDatabase, e: Insert<FuelEntry>, id?: number) {
  return save(db, 'fuel_entries', { ...e }, id);
}

export async function deleteFuel(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM fuel_entries WHERE id = ?', id);
}

/**
 * Nom de station déjà saisi à proximité (≈ rayon donné, en mètres), tous véhicules
 * confondus : permet de pré-remplir le nom lors d'un retour à la même station.
 */
export async function findNearbyStation(
  db: SQLiteDatabase,
  lat: number,
  lon: number,
  radiusMeters = 250,
): Promise<string | null> {
  const dLat = radiusMeters / 111_320;
  const dLon = radiusMeters / (111_320 * Math.cos((lat * Math.PI) / 180));
  const rows = await db.getAllAsync<{ station_name: string; latitude: number; longitude: number }>(
    `SELECT station_name, latitude, longitude FROM fuel_entries
     WHERE station_name IS NOT NULL AND station_name <> ''
       AND latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?
     ORDER BY date DESC LIMIT 20`,
    lat - dLat,
    lat + dLat,
    lon - dLon,
    lon + dLon,
  );
  let best: { name: string; dist: number } | null = null;
  for (const r of rows) {
    const dist = haversine(lat, lon, r.latitude, r.longitude);
    if (dist <= radiusMeters && (!best || dist < best.dist)) best = { name: r.station_name, dist };
  }
  return best?.name ?? null;
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ---------- Entretiens ----------

export function listMaintenance(db: SQLiteDatabase, vehicleId: number) {
  return db.getAllAsync<MaintenanceEntry>(
    'SELECT * FROM maintenance_entries WHERE vehicle_id = ? ORDER BY mileage DESC, date DESC',
    vehicleId,
  );
}

export function getMaintenance(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<MaintenanceEntry>('SELECT * FROM maintenance_entries WHERE id = ?', id);
}

export function saveMaintenance(db: SQLiteDatabase, e: Insert<MaintenanceEntry>, id?: number) {
  return save(db, 'maintenance_entries', { ...e }, id);
}

export async function deleteMaintenance(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM maintenance_entries WHERE id = ?', id);
}

/** Dernière date / kilométrage connus pour chaque opération d'entretien. */
export async function lastOperations(
  db: SQLiteDatabase,
  vehicleId: number,
): Promise<Map<string, { date: string; mileage: number }>> {
  const rows = await listMaintenance(db, vehicleId);
  const map = new Map<string, { date: string; mileage: number }>();
  for (const r of rows) {
    for (const op of JSON.parse(r.operations) as string[]) {
      if (!map.has(op)) map.set(op, { date: r.date, mileage: r.mileage });
    }
  }
  return map;
}

// ---------- Pannes / réparations ----------

export function listRepairs(db: SQLiteDatabase, vehicleId: number) {
  return db.getAllAsync<RepairWithTotal>(
    `SELECT r.*, COALESCE((SELECT SUM(quantity * unit_price) FROM repair_parts p WHERE p.repair_id = r.id), 0) AS parts_total
     FROM repairs r WHERE r.vehicle_id = ? ORDER BY r.mileage DESC, r.date DESC`,
    vehicleId,
  );
}

export function getRepair(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Repair>('SELECT * FROM repairs WHERE id = ?', id);
}

export function listParts(db: SQLiteDatabase, repairId: number) {
  return db.getAllAsync<RepairPart>('SELECT * FROM repair_parts WHERE repair_id = ? ORDER BY id', repairId);
}

/** Enregistre la réparation et remplace intégralement sa liste de pièces. */
export async function saveRepair(
  db: SQLiteDatabase,
  r: Insert<Repair>,
  parts: Omit<RepairPart, 'id' | 'repair_id'>[],
  id?: number,
): Promise<number> {
  let repairId = id ?? 0;
  await db.withTransactionAsync(async () => {
    repairId = await save(db, 'repairs', { ...r }, id);
    await db.runAsync('DELETE FROM repair_parts WHERE repair_id = ?', repairId);
    for (const p of parts) {
      await save(db, 'repair_parts', { ...p, repair_id: repairId });
    }
  });
  return repairId;
}

export async function deleteRepair(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM repairs WHERE id = ?', id);
}

// ---------- Import CSV ----------

export type ImportTarget = { vehicleId: number } | { create: { name: string; fuel_type: FuelType } };

export interface ImportReport {
  vehiclesCreated: number;
  fuelAdded: number;
  otherAdded: number;
  duplicates: number;
}

/**
 * Importe des lignes CSV analysées. `targets` associe chaque nom de véhicule du fichier
 * à un véhicule existant ou à créer. Les lignes déjà présentes (même date, kilométrage
 * et quantité / montant) sont ignorées : réimporter un export plus récent est sans risque.
 */
export async function importRows(
  db: SQLiteDatabase,
  rows: ParsedRow[],
  targets: Map<string, ImportTarget>,
): Promise<ImportReport> {
  const report: ImportReport = { vehiclesCreated: 0, fuelAdded: 0, otherAdded: 0, duplicates: 0 };
  const fuelKey = (vid: number, date: string, km: number, q: number) => `${vid}|${date}|${km}|${q.toFixed(2)}`;
  const otherKey = (vid: number, date: string, km: number, cost: number | null) =>
    `${vid}|${date}|${km}|${(cost ?? 0).toFixed(2)}`;

  await db.withTransactionAsync(async () => {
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

// ---------- Analyse ----------

/** Toutes les données nécessaires à l'analyse (tous véhicules). */
export async function loadAnalysisData(db: SQLiteDatabase) {
  const [vehicles, fuel, maintenance, repairs] = await Promise.all([
    db.getAllAsync<Vehicle>('SELECT * FROM vehicles ORDER BY name COLLATE NOCASE'),
    db.getAllAsync<FuelEntry>('SELECT * FROM fuel_entries ORDER BY date, mileage'),
    db.getAllAsync<MaintenanceEntry>('SELECT * FROM maintenance_entries ORDER BY date, mileage'),
    db.getAllAsync<RepairWithTotal>(
      `SELECT r.*, COALESCE((SELECT SUM(quantity * unit_price) FROM repair_parts p WHERE p.repair_id = r.id), 0) AS parts_total
       FROM repairs r ORDER BY r.date, r.mileage`,
    ),
  ]);
  return { vehicles, fuel, maintenance, repairs };
}

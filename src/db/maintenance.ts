/**
 * Accès à la table `maintenance_entries` (vidanges, filtres et autres entretiens).
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { MaintenanceEntry } from '@/lib/types';

import { save, type Insert } from './core';

/** Date et kilométrage du dernier passage d'une opération d'entretien. */
export interface LastOperation {
  date: string;
  mileage: number;
}

/** Entretiens d'un véhicule, du plus récent au plus ancien. */
export function listMaintenance(db: SQLiteDatabase, vehicleId: number): Promise<MaintenanceEntry[]> {
  return db.getAllAsync<MaintenanceEntry>(
    'SELECT * FROM maintenance_entries WHERE vehicle_id = ? ORDER BY mileage DESC, date DESC',
    vehicleId,
  );
}

/** Lit un entretien par son identifiant ; `null` s'il n'existe pas. */
export function getMaintenance(db: SQLiteDatabase, id: number): Promise<MaintenanceEntry | null> {
  return db.getFirstAsync<MaintenanceEntry>('SELECT * FROM maintenance_entries WHERE id = ?', id);
}

/**
 * Crée ou modifie un entretien.
 *
 * @param id Identifiant de l'entretien à modifier ; absent pour une création.
 * @returns L'identifiant de l'entretien.
 */
export function saveMaintenance(db: SQLiteDatabase, e: Insert<MaintenanceEntry>, id?: number): Promise<number> {
  return save(db, 'maintenance_entries', { ...e }, id);
}

/** Supprime un entretien. */
export async function deleteMaintenance(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM maintenance_entries WHERE id = ?', id);
}

/**
 * Dernier passage connu de chaque opération (vidange, filtre à huile…) d'un véhicule.
 *
 * @returns Une table opération → date et kilométrage de sa dernière réalisation.
 */
export async function lastOperations(db: SQLiteDatabase, vehicleId: number): Promise<Map<string, LastOperation>> {
  const rows = await listMaintenance(db, vehicleId); // du plus récent au plus ancien
  const map = new Map<string, LastOperation>();
  for (const r of rows) {
    for (const op of JSON.parse(r.operations) as string[]) {
      if (!map.has(op)) map.set(op, { date: r.date, mileage: r.mileage });
    }
  }
  return map;
}

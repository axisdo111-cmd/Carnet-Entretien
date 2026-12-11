/**
 * Accès aux tables `repairs` (pannes et réparations) et `repair_parts` (pièces changées).
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Repair, RepairPart, RepairWithTotal } from '@/lib/types';

import { save, type Insert } from './core';

/** Colonnes d'une réparation complétées du total de ses pièces (`parts_total`). */
export const REPAIR_WITH_TOTAL_COLUMNS = `r.*, COALESCE(
  (SELECT SUM(quantity * unit_price) FROM repair_parts p WHERE p.repair_id = r.id), 0
) AS parts_total`;

/** Réparations d'un véhicule, avec le total des pièces, de la plus récente à la plus ancienne. */
export function listRepairs(db: SQLiteDatabase, vehicleId: number): Promise<RepairWithTotal[]> {
  return db.getAllAsync<RepairWithTotal>(
    `SELECT ${REPAIR_WITH_TOTAL_COLUMNS} FROM repairs r WHERE r.vehicle_id = ? ORDER BY r.mileage DESC, r.date DESC`,
    vehicleId,
  );
}

/** Lit une réparation par son identifiant ; `null` si elle n'existe pas. */
export function getRepair(db: SQLiteDatabase, id: number): Promise<Repair | null> {
  return db.getFirstAsync<Repair>('SELECT * FROM repairs WHERE id = ?', id);
}

/** Pièces changées lors d'une réparation, dans l'ordre de saisie. */
export function listParts(db: SQLiteDatabase, repairId: number): Promise<RepairPart[]> {
  return db.getAllAsync<RepairPart>('SELECT * FROM repair_parts WHERE repair_id = ? ORDER BY id', repairId);
}

/**
 * Enregistre une réparation et remplace intégralement sa liste de pièces,
 * le tout dans une transaction (tout ou rien).
 *
 * @param parts Pièces à enregistrer (les anciennes sont supprimées).
 * @param id    Identifiant de la réparation à modifier ; absent pour une création.
 * @returns L'identifiant de la réparation.
 */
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

/** Supprime une réparation ; ses pièces sont supprimées en cascade. */
export async function deleteRepair(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM repairs WHERE id = ?', id);
}

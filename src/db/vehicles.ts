/**
 * Accès à la table `vehicles` et kilométrage courant d'un véhicule.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Vehicle } from '@/lib/types';

import { save, type Insert } from './core';

/** Véhicule accompagné de son kilométrage le plus récent (liste d'accueil). */
export interface VehicleSummary extends Vehicle {
  /** Plus grand kilométrage connu, ou `null` si aucun relevé. */
  last_mileage: number | null;
}

/**
 * Liste tous les véhicules, triés par nom, avec leur dernier kilométrage connu
 * (le plus grand relevé parmi kilométrage initial, pleins, entretiens et réparations).
 */
export function listVehicles(db: SQLiteDatabase): Promise<VehicleSummary[]> {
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

/** Lit un véhicule par son identifiant ; `null` s'il n'existe pas. */
export function getVehicle(db: SQLiteDatabase, id: number): Promise<Vehicle | null> {
  return db.getFirstAsync<Vehicle>('SELECT * FROM vehicles WHERE id = ?', id);
}

/**
 * Crée ou modifie un véhicule.
 *
 * @param id Identifiant du véhicule à modifier ; absent pour une création.
 * @returns L'identifiant du véhicule.
 */
export function saveVehicle(db: SQLiteDatabase, v: Omit<Insert<Vehicle>, 'created_at'>, id?: number): Promise<number> {
  return save(db, 'vehicles', { ...v }, id);
}

/** Supprime un véhicule ; ses pleins, entretiens et réparations sont supprimés en cascade. */
export async function deleteVehicle(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM vehicles WHERE id = ?', id);
}

/**
 * Kilométrage le plus élevé connu pour un véhicule, tous historiques confondus.
 *
 * @returns Le kilométrage, ou `null` si aucun relevé n'existe.
 */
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

/**
 * Accès à la table `fuel_entries` (pleins de carburant) et recherche de station connue.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { distanceMeters } from '@/lib/geo';
import type { FuelEntry } from '@/lib/types';

import { save, type Insert } from './core';

/** Pleins d'un véhicule, du plus récent (kilométrage le plus élevé) au plus ancien. */
export function listFuel(db: SQLiteDatabase, vehicleId: number): Promise<FuelEntry[]> {
  return db.getAllAsync<FuelEntry>(
    'SELECT * FROM fuel_entries WHERE vehicle_id = ? ORDER BY mileage DESC, date DESC',
    vehicleId,
  );
}

/** Lit un plein par son identifiant ; `null` s'il n'existe pas. */
export function getFuel(db: SQLiteDatabase, id: number): Promise<FuelEntry | null> {
  return db.getFirstAsync<FuelEntry>('SELECT * FROM fuel_entries WHERE id = ?', id);
}

/**
 * Crée ou modifie un plein.
 *
 * @param id Identifiant du plein à modifier ; absent pour une création.
 * @returns L'identifiant du plein.
 */
export function saveFuel(db: SQLiteDatabase, e: Insert<FuelEntry>, id?: number): Promise<number> {
  return save(db, 'fuel_entries', { ...e }, id);
}

/** Supprime un plein. */
export async function deleteFuel(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM fuel_entries WHERE id = ?', id);
}

/**
 * Nom de station déjà saisi à proximité, tous véhicules confondus : permet de pré-remplir
 * le nom quand on revient à la même station.
 *
 * Un premier filtre SQL grossier (carré autour du point) limite les candidats,
 * puis la distance réelle départage.
 *
 * @param radiusMeters Rayon de recherche, 250 m par défaut.
 * @returns Le nom de la station la plus proche dans le rayon, ou `null`.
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
    const dist = distanceMeters(lat, lon, r.latitude, r.longitude);
    if (dist <= radiusMeters && (!best || dist < best.dist)) best = { name: r.station_name, dist };
  }
  return best?.name ?? null;
}

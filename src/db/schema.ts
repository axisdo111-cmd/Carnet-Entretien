/**
 * Schéma de la base SQLite locale et migrations versionnées.
 *
 * Tables : vehicles, fuel_entries, maintenance_entries, repairs, repair_parts.
 * Les tables d'historique référencent leur véhicule avec ON DELETE CASCADE.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

/** Nom du fichier de base sur le téléphone. */
export const DATABASE_NAME = 'vehicules.db';

/**
 * Migrations successives, indexées par numéro de version (PRAGMA user_version).
 * Ne jamais modifier une migration déjà publiée : en ajouter une nouvelle.
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    brand TEXT,
    model TEXT,
    year INTEGER,
    plate TEXT,
    vin TEXT,
    fuel_type TEXT NOT NULL,
    tank_capacity REAL,
    initial_mileage INTEGER,
    first_registration TEXT,
    usage TEXT NOT NULL DEFAULT 'perso',
    photo_uri TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE fuel_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    mileage INTEGER NOT NULL,
    fuel_type TEXT NOT NULL,
    quantity REAL NOT NULL,
    total_price REAL NOT NULL,
    unit_price REAL NOT NULL,
    full_tank INTEGER NOT NULL DEFAULT 1,
    station_name TEXT,
    address TEXT,
    latitude REAL,
    longitude REAL,
    notes TEXT
  );
  CREATE INDEX idx_fuel_vehicle ON fuel_entries(vehicle_id, mileage);

  CREATE TABLE maintenance_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    mileage INTEGER NOT NULL,
    operations TEXT NOT NULL DEFAULT '[]',
    garage TEXT,
    cost REAL,
    next_due_mileage INTEGER,
    next_due_date TEXT,
    notes TEXT
  );
  CREATE INDEX idx_maintenance_vehicle ON maintenance_entries(vehicle_id, mileage);

  CREATE TABLE repairs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    mileage INTEGER NOT NULL,
    title TEXT NOT NULL,
    symptoms TEXT,
    diagnosis TEXT,
    work_done TEXT,
    garage TEXT,
    labor_cost REAL,
    status TEXT NOT NULL DEFAULT 'en_cours',
    notes TEXT
  );
  CREATE INDEX idx_repairs_vehicle ON repairs(vehicle_id, mileage);

  CREATE TABLE repair_parts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    repair_id INTEGER NOT NULL REFERENCES repairs(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    reference TEXT,
    quantity REAL NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_parts_repair ON repair_parts(repair_id);
  `,
  // v2 : la motorisation « hybride gazole » est retirée (aucun modèle en Europe) :
  // les véhicules et pleins concernés passent au gazole.
  `
  UPDATE vehicles SET fuel_type = 'gazole' WHERE fuel_type = 'hybride_gazole';
  UPDATE fuel_entries SET fuel_type = 'gazole' WHERE fuel_type = 'hybride_gazole';
  `,
  // v3 : le « SP95 » seul est retiré (les pompes le proposent sous l'étiquette E10) :
  // les véhicules et pleins concernés passent au SP95 / E10.
  `
  UPDATE vehicles SET fuel_type = 'sp95e10' WHERE fuel_type = 'sp95';
  UPDATE fuel_entries SET fuel_type = 'sp95e10' WHERE fuel_type = 'sp95';
  `,
  // v4 : réparation des pleins dont le carburant est incompatible avec la motorisation
  // du véhicule (ex. pleins importés en gazole sur un véhicule ensuite corrigé en essence).
  // Ils reprennent le carburant par défaut du véhicule ; mêmes règles que `fuelChoicesFor`.
  `
  UPDATE fuel_entries
  SET fuel_type = (
    SELECT CASE v.fuel_type WHEN 'hybride_essence' THEN 'sp95e10' ELSE v.fuel_type END
    FROM vehicles v WHERE v.id = fuel_entries.vehicle_id
  )
  WHERE EXISTS (
    SELECT 1 FROM vehicles v
    WHERE v.id = fuel_entries.vehicle_id
      AND NOT (
        (v.fuel_type = 'gazole' AND fuel_entries.fuel_type = 'gazole')
        OR (v.fuel_type IN ('sp95e10', 'sp98', 'hybride_essence', 'e85') AND fuel_entries.fuel_type IN ('sp95e10', 'sp98', 'e85'))
        OR (v.fuel_type = 'gpl' AND fuel_entries.fuel_type IN ('gpl', 'sp95e10', 'sp98'))
        OR (v.fuel_type = 'electrique' AND fuel_entries.fuel_type = 'electrique')
      )
  );
  `,
];

/**
 * Met la base au niveau du code : applique, dans l'ordre et chacune dans sa transaction,
 * les migrations dont le numéro dépasse `PRAGMA user_version`.
 * Active aussi le journal WAL (écritures plus rapides) et les clés étrangères.
 * Appelée une fois au démarrage par `SQLiteProvider`.
 */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}

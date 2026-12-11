/**
 * Chargement groupé des données nécessaires à l'écran d'analyse.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { AnalysisInput } from '@/lib/analytics';
import type { FuelEntry, MaintenanceEntry, RepairWithTotal, Vehicle } from '@/lib/types';

import { REPAIR_WITH_TOTAL_COLUMNS } from './repairs';

/**
 * Lit, pour tous les véhicules, les véhicules eux-mêmes, leurs pleins, entretiens
 * et réparations, triés chronologiquement. Le filtrage par véhicule ou période
 * se fait ensuite en mémoire (`lib/analytics`).
 */
export async function loadAnalysisData(db: SQLiteDatabase): Promise<AnalysisInput> {
  const [vehicles, fuel, maintenance, repairs] = await Promise.all([
    db.getAllAsync<Vehicle>('SELECT * FROM vehicles ORDER BY name COLLATE NOCASE'),
    db.getAllAsync<FuelEntry>('SELECT * FROM fuel_entries ORDER BY date, mileage'),
    db.getAllAsync<MaintenanceEntry>('SELECT * FROM maintenance_entries ORDER BY date, mileage'),
    db.getAllAsync<RepairWithTotal>(`SELECT ${REPAIR_WITH_TOTAL_COLUMNS} FROM repairs r ORDER BY r.date, r.mileage`),
  ]);
  return { vehicles, fuel, maintenance, repairs };
}

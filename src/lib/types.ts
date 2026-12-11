/**
 * Types des données enregistrées : ils reflètent les colonnes des tables SQLite (`db/schema.ts`).
 *
 * Conventions : dates « aaaa-mm-jj », montants en euros, kilométrages en km,
 * quantités en litres (kWh pour l'électrique), booléens SQLite en 0 / 1.
 */

/** Usage du véhicule : particulier ou professionnel. */
export type VehicleUsage = 'perso' | 'pro';

/** Motorisation d'un véhicule, ou carburant d'un plein. */
export type FuelType =
  | 'gazole'
  | 'sp95'
  | 'sp95e10'
  | 'sp98'
  | 'e85'
  | 'gpl'
  | 'electrique'
  | 'hybride_essence'
  | 'hybride_gazole';

/** Véhicule (table `vehicles`). */
export interface Vehicle {
  id: number;
  /** Nom court affiché partout (« Clio », « Utilitaire »). */
  name: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  plate: string | null;
  /** Numéro d'identification (17 caractères). */
  vin: string | null;
  fuel_type: FuelType;
  /** Capacité du réservoir, pour signaler un volume improbable. */
  tank_capacity: number | null;
  /** Kilométrage à l'achat ou au début du suivi. */
  initial_mileage: number | null;
  /** Date de 1re mise en circulation. */
  first_registration: string | null;
  usage: VehicleUsage;
  /** Fichier photo copié dans le stockage de l'application. */
  photo_uri: string | null;
  notes: string | null;
  /** Horodatage de création (SQLite, UTC). */
  created_at: string;
}

/** Plein de carburant (table `fuel_entries`). */
export interface FuelEntry {
  id: number;
  vehicle_id: number;
  date: string;
  /** Kilométrage au compteur lors du plein. */
  mileage: number;
  fuel_type: FuelType;
  quantity: number;
  /** Montant payé. */
  total_price: number;
  /** Prix par litre (ou kWh), déduit du montant et de la quantité. */
  unit_price: number;
  /** 1 : plein complet (sert au calcul de consommation) ; 0 : partiel. */
  full_tank: 0 | 1;
  station_name: string | null;
  /** Adresse approchée, d'après la position GPS. */
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
}

/** Entretien (table `maintenance_entries`). */
export interface MaintenanceEntry {
  id: number;
  vehicle_id: number;
  date: string;
  mileage: number;
  /** Liste JSON de clés d'opérations (`MAINTENANCE_OPERATIONS`), ex. `["vidange","filtre_huile"]`. */
  operations: string;
  garage: string | null;
  cost: number | null;
  /** Kilométrage de la prochaine échéance. */
  next_due_mileage: number | null;
  /** Date de la prochaine échéance. */
  next_due_date: string | null;
  notes: string | null;
}

/** Statut d'une réparation. */
export type RepairStatus = 'en_cours' | 'repare';

/** Panne et sa réparation (table `repairs`). */
export interface Repair {
  id: number;
  vehicle_id: number;
  date: string;
  mileage: number;
  /** Intitulé court de la panne. */
  title: string;
  symptoms: string | null;
  /** Diagnostic ou code défaut. */
  diagnosis: string | null;
  /** Travaux effectués. */
  work_done: string | null;
  garage: string | null;
  /** Main-d'œuvre (les pièces sont dans `repair_parts`). */
  labor_cost: number | null;
  status: RepairStatus;
  notes: string | null;
}

/** Pièce changée lors d'une réparation (table `repair_parts`). */
export interface RepairPart {
  id: number;
  repair_id: number;
  name: string;
  /** Référence constructeur ou fournisseur. */
  reference: string | null;
  quantity: number;
  unit_price: number;
}

/** Réparation avec le total de ses pièces, calculé par la requête. */
export interface RepairWithTotal extends Repair {
  /** Somme quantité × prix unitaire des pièces. */
  parts_total: number;
}

export type VehicleUsage = 'perso' | 'pro';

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

export interface Vehicle {
  id: number;
  name: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  plate: string | null;
  vin: string | null;
  fuel_type: FuelType;
  tank_capacity: number | null;
  initial_mileage: number | null;
  first_registration: string | null;
  usage: VehicleUsage;
  photo_uri: string | null;
  notes: string | null;
  created_at: string;
}

export interface FuelEntry {
  id: number;
  vehicle_id: number;
  date: string;
  mileage: number;
  fuel_type: FuelType;
  quantity: number;
  total_price: number;
  unit_price: number;
  full_tank: 0 | 1;
  station_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
}

export interface MaintenanceEntry {
  id: number;
  vehicle_id: number;
  date: string;
  mileage: number;
  /** JSON array of MaintenanceOperation keys */
  operations: string;
  garage: string | null;
  cost: number | null;
  next_due_mileage: number | null;
  next_due_date: string | null;
  notes: string | null;
}

export type RepairStatus = 'en_cours' | 'repare';

export interface Repair {
  id: number;
  vehicle_id: number;
  date: string;
  mileage: number;
  title: string;
  symptoms: string | null;
  diagnosis: string | null;
  work_done: string | null;
  garage: string | null;
  labor_cost: number | null;
  status: RepairStatus;
  notes: string | null;
}

export interface RepairPart {
  id: number;
  repair_id: number;
  name: string;
  reference: string | null;
  quantity: number;
  unit_price: number;
}

export interface RepairWithTotal extends Repair {
  parts_total: number;
}

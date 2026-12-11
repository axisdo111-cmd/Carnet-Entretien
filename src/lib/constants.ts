import type { FuelType, RepairStatus, VehicleUsage } from './types';

export const FUEL_TYPES: { value: FuelType; label: string }[] = [
  { value: 'gazole', label: 'Gazole' },
  { value: 'sp95', label: 'SP95' },
  { value: 'sp95e10', label: 'SP95-E10' },
  { value: 'sp98', label: 'SP98' },
  { value: 'e85', label: 'E85' },
  { value: 'gpl', label: 'GPL' },
  { value: 'electrique', label: 'Électrique' },
  { value: 'hybride_essence', label: 'Hybride essence' },
  { value: 'hybride_gazole', label: 'Hybride gazole' },
];

/** Carburants proposés lors d'un plein, selon la motorisation du véhicule. */
export function fuelChoicesFor(vehicleFuel: FuelType): FuelType[] {
  switch (vehicleFuel) {
    case 'gazole':
    case 'hybride_gazole':
      return ['gazole'];
    case 'sp95':
    case 'sp95e10':
    case 'sp98':
    case 'hybride_essence':
      return ['sp95e10', 'sp95', 'sp98', 'e85'];
    case 'e85':
      return ['e85', 'sp95e10', 'sp95', 'sp98'];
    case 'gpl':
      return ['gpl', 'sp95e10', 'sp95', 'sp98'];
    case 'electrique':
      return ['electrique'];
  }
}

/** Carburant proposé par défaut au plein (rappel du type de carburant du véhicule). */
export function defaultFuelFor(vehicleFuel: FuelType): FuelType {
  if (vehicleFuel === 'hybride_gazole') return 'gazole';
  if (vehicleFuel === 'hybride_essence') return 'sp95e10';
  return vehicleFuel;
}

export function fuelLabel(type: FuelType): string {
  return FUEL_TYPES.find((f) => f.value === type)?.label ?? type;
}

export function quantityUnit(type: FuelType): string {
  return type === 'electrique' ? 'kWh' : 'L';
}

export const USAGES: { value: VehicleUsage; label: string }[] = [
  { value: 'perso', label: 'Particulier' },
  { value: 'pro', label: 'Professionnel' },
];

export const MAINTENANCE_OPERATIONS: { value: string; label: string }[] = [
  { value: 'vidange', label: 'Vidange huile moteur' },
  { value: 'filtre_huile', label: 'Filtre à huile' },
  { value: 'filtre_air', label: 'Filtre à air' },
  { value: 'filtre_habitacle', label: 'Filtre habitacle' },
  { value: 'filtre_gazole', label: 'Filtre à gazole' },
  { value: 'filtre_essence', label: 'Filtre à essence' },
  { value: 'bougies', label: 'Bougies' },
  { value: 'plaquettes', label: 'Plaquettes de frein' },
  { value: 'disques', label: 'Disques de frein' },
  { value: 'liquide_frein', label: 'Liquide de frein' },
  { value: 'liquide_refroidissement', label: 'Liquide de refroidissement' },
  { value: 'courroie', label: 'Courroie de distribution' },
  { value: 'pneus', label: 'Pneumatiques' },
  { value: 'batterie', label: 'Batterie' },
  { value: 'climatisation', label: 'Recharge climatisation' },
  { value: 'controle_technique', label: 'Contrôle technique' },
  { value: 'revision', label: 'Révision constructeur' },
  { value: 'autre', label: 'Autre' },
];

export function operationLabel(value: string): string {
  return MAINTENANCE_OPERATIONS.find((o) => o.value === value)?.label ?? value;
}

export const REPAIR_STATUSES: { value: RepairStatus; label: string }[] = [
  { value: 'en_cours', label: 'En cours' },
  { value: 'repare', label: 'Réparé' },
];

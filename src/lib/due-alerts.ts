/**
 * Échéances d'entretien : ce qui arrive bientôt ou est en retard, d'après le kilométrage et la date.
 */
import { operationLabel } from './constants';
import { formatDate, formatKm, fromIsoDate } from './format';
import type { MaintenanceEntry } from './types';

/** Une échéance à signaler sur la fiche véhicule. */
export interface DueAlert {
  /** Texte prêt à afficher (« Vidange à 120 000 km (dans 800 km) »). */
  label: string;
  /** `true` si l'échéance est dépassée. */
  overdue: boolean;
}

/** Une échéance kilométrique est signalée à partir de 1 000 km avant le terme. */
const MILEAGE_WARNING_KM = 1000;
/** Une échéance datée est signalée à partir de 30 jours avant le terme. */
const DATE_WARNING_DAYS = 30;
const DAY_MS = 86_400_000;

/**
 * Échéances proches ou dépassées d'un véhicule.
 *
 * Seule l'échéance la plus récente de chaque combinaison d'opérations compte : une vidange
 * refaite depuis remplace l'échéance de la précédente. Le kilométrage prime sur la date
 * quand les deux sont renseignés et que le kilométrage déclenche déjà l'alerte.
 *
 * @param entries     Entretiens du véhicule, du plus récent au plus ancien.
 * @param lastMileage Kilométrage actuel, ou `null` s'il est inconnu.
 * @param today       Date de référence (aujourd'hui par défaut).
 */
export function computeDueAlerts(
  entries: MaintenanceEntry[],
  lastMileage: number | null,
  today: Date = new Date(),
): DueAlert[] {
  const alerts: DueAlert[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    if (seen.has(e.operations)) continue;
    seen.add(e.operations);
    const ops = (JSON.parse(e.operations) as string[]).map(operationLabel).join(', ');

    if (e.next_due_mileage != null && lastMileage != null) {
      const remaining = e.next_due_mileage - lastMileage;
      if (remaining <= MILEAGE_WARNING_KM) {
        alerts.push({
          label: `${ops} à ${formatKm(e.next_due_mileage)}${remaining > 0 ? ` (dans ${formatKm(remaining)})` : ''}`,
          overdue: remaining <= 0,
        });
        continue;
      }
    }
    if (e.next_due_date) {
      const days = Math.round((fromIsoDate(e.next_due_date).getTime() - today.getTime()) / DAY_MS);
      if (days <= DATE_WARNING_DAYS) {
        alerts.push({ label: `${ops} le ${formatDate(e.next_due_date)}`, overdue: days < 0 });
      }
    }
  }
  return alerts;
}

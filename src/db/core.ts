/**
 * Outils communs à toutes les tables : type d'insertion et écriture générique.
 */
import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

/** Ligne à insérer : l'enregistrement sans son identifiant, attribué par SQLite. */
export type Insert<T> = Omit<T, 'id'>;

/**
 * Insère une ligne, ou la met à jour si `id` est fourni.
 *
 * @param db     Base ouverte.
 * @param table  Nom de la table (constante interne, jamais issue d'une saisie).
 * @param values Colonnes → valeurs à écrire.
 * @param id     Identifiant de la ligne à modifier ; absent pour une création.
 * @returns L'identifiant de la ligne écrite.
 */
export async function save(
  db: SQLiteDatabase,
  table: string,
  values: Record<string, SQLiteBindValue>,
  id?: number,
): Promise<number> {
  const cols = Object.keys(values);
  const params = cols.map((c) => values[c]);
  if (id != null) {
    await db.runAsync(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...params, id]);
    return id;
  }
  const res = await db.runAsync(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    params,
  );
  return res.lastInsertRowId;
}

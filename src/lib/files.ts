/**
 * Lecture et copie de fichiers renvoyés par les sélecteurs (document, photo).
 *
 * Dans Expo Go, la nouvelle API `File` peut refuser l'accès aux copies placées dans le
 * cache par le sélecteur (« Missing 'READ' permission ») : chaque fonction se rabat alors
 * sur l'API historique `expo-file-system/legacy`.
 */
import { File } from 'expo-file-system';
import * as Legacy from 'expo-file-system/legacy';

/** Lit un fichier texte (UTF-8) à partir de son URI. */
export async function readText(uri: string): Promise<string> {
  try {
    return await new File(uri).text();
  } catch {
    return Legacy.readAsStringAsync(uri);
  }
}

/**
 * Copie un fichier vers une destination du stockage de l'application.
 *
 * @param from URI source (souvent temporaire).
 * @param to   Fichier de destination, qui ne doit pas déjà exister.
 */
export async function copyFile(from: string, to: File): Promise<void> {
  try {
    await new File(from).copy(to);
  } catch {
    await Legacy.copyAsync({ from, to: to.uri });
  }
}

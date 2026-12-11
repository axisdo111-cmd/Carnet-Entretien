import { File } from 'expo-file-system';
import * as Legacy from 'expo-file-system/legacy';

/**
 * Lecture / copie de fichiers renvoyés par les sélecteurs (document, photo).
 * Dans Expo Go, la nouvelle API `File` peut refuser l'accès aux copies placées dans le
 * cache par le sélecteur (« Missing 'READ' permission ») : on se rabat alors sur l'API historique.
 */
export async function readText(uri: string): Promise<string> {
  try {
    return await new File(uri).text();
  } catch {
    return Legacy.readAsStringAsync(uri);
  }
}

export async function copyFile(from: string, to: File): Promise<void> {
  try {
    await new File(from).copy(to);
  } catch {
    await Legacy.copyAsync({ from, to: to.uri });
  }
}

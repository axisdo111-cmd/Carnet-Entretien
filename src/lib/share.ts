/**
 * Partage de fichiers CSV via le menu de partage du téléphone (Drive, e-mail, Fichiers…).
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

/**
 * Écrit un CSV dans le cache de l'application puis ouvre le menu de partage.
 *
 * @param fileName    Nom du fichier proposé (voir `csvName`).
 * @param content     Contenu CSV complet.
 * @param dialogTitle Titre du menu de partage.
 */
export async function shareCsv(fileName: string, content: string, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    Alert.alert('Partage indisponible', "Ce téléphone ne permet pas de partager de fichier depuis l'application.");
    return;
  }
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle });
}

/**
 * Nom de fichier sûr, sans accents ni caractères spéciaux.
 *
 * @example csvName('carnet', 'Talisman', '2026-12-11') → « carnet-talisman-2026-12-11.csv »
 */
export function csvName(...parts: string[]): string {
  const slug = parts
    .join('-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug}.csv`;
}

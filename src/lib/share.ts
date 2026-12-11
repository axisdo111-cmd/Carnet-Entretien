import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

/** Écrit un CSV dans le cache puis ouvre le menu de partage (Drive, mail, Fichiers…). */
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

/** Nom de fichier sûr : « carnet-talisman-2026-12-11.csv ». */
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

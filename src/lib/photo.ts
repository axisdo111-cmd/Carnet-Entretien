import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

import { copyFile } from './files';

const photosDir = () => new Directory(Paths.document, 'photos');

/**
 * Propose appareil photo ou galerie, puis copie l'image dans le stockage privé
 * de l'app (le fichier renvoyé par le sélecteur est temporaire).
 * Renvoie l'URI persistante, ou null si annulé.
 */
export function pickVehiclePhoto(): Promise<string | null> {
  return new Promise((resolve) => {
    Alert.alert('Photo du véhicule', undefined, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(null) },
      { text: 'Galerie', onPress: () => launch('library').then(resolve, () => resolve(null)) },
      { text: 'Appareil photo', onPress: () => launch('camera').then(resolve, () => resolve(null)) },
    ], { cancelable: true, onDismiss: () => resolve(null) });
  });
}

async function launch(source: 'camera' | 'library'): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.7,
  };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission refusée', "L'accès à l'appareil photo est nécessaire pour photographier le véhicule.");
      return null;
    }
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  if (result.canceled || !result.assets[0]) return null;

  const dir = photosDir();
  dir.create({ intermediates: true, idempotent: true });
  const ext = result.assets[0].uri.split('.').pop()?.split('?')[0] || 'jpg';
  const dest = new File(dir, `vehicule-${Date.now()}.${ext}`);
  await copyFile(result.assets[0].uri, dest);
  return dest.uri;
}

/** Supprime une photo stockée par l'app (ignore les erreurs : fichier déjà absent). */
export function deletePhoto(uri: string | null | undefined) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // fichier introuvable : rien à faire
  }
}

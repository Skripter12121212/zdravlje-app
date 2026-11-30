import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

const PHOTOS_DIR_NAME = 'checkin-photos';

function getPhotosDir(): Directory {
  const dir = new Directory(Paths.document, PHOTOS_DIR_NAME);
  if (!dir.exists) {
    dir.create();
  }
  return dir;
}

/**
 * Otvara kameru ili galeriju, i trajno kopira odabranu sliku u lokalni
 * direktorij aplikacije (slike ostaju samo na uređaju). Vraća `file://` uri
 * ili `null` ako je korisnik otkazao.
 */
export async function pickAndStorePhoto(
  source: 'camera' | 'library',
  label: string
): Promise<string | null> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    return null;
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.8 });

  if (result.canceled || result.assets.length === 0) {
    return null;
  }

  const picked = new File(result.assets[0].uri);
  const dir = getPhotosDir();
  const filename = `${label}-${Date.now()}.jpg`;
  const destination = new File(dir, filename);

  await picked.copy(destination);
  return destination.uri;
}

export function deletePhoto(uri: string): void {
  const file = new File(uri);
  if (file.exists) {
    file.delete();
  }
}

import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import type { SQLiteDatabase } from 'expo-sqlite';
import { setCategoryPhoto } from '@/db/queries';

const CATEGORY_PHOTOS_DIR_NAME = 'category-photos';

function getCategoryPhotosDir(): Directory {
  const dir = new Directory(Paths.document, CATEGORY_PHOTOS_DIR_NAME);
  if (!dir.exists) {
    dir.create();
  }
  return dir;
}

/**
 * Otvara galeriju i trajno kopira odabranu sliku pod fiksnim imenom kategorije (jela ili vježbe)
 * — ponovni odabir za istu kategoriju automatski zamjenjuje prethodnu fotografiju, pa se jedna
 * fotka po kategoriji koristi posvuda gdje se ta kategorija pojavi. Vraća `file://` uri nove
 * fotografije, ili `null` ako je korisnik otkazao ili odbio dozvolu.
 */
export async function pickCategoryPhoto(
  db: SQLiteDatabase,
  categoryId: string
): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return null;

  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.8 });
  if (result.canceled || result.assets.length === 0) return null;

  const picked = new File(result.assets[0].uri);
  const dir = getCategoryPhotosDir();
  const destination = new File(dir, `${categoryId}.jpg`);
  if (destination.exists) destination.delete();
  await picked.copy(destination);

  await setCategoryPhoto(db, categoryId, destination.uri);
  return destination.uri;
}

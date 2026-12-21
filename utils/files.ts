import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';

const folder = new Directory(Paths.document, 'photos');
const fileFor = (name: string) => new File(folder, name);

export const photoUri = (name: string) => fileFor(name).uri;

export async function importCapture(cameraUri: string, name: string) {
  folder.create({ intermediates: true, idempotent: true });
  await new File(cameraUri).move(fileFor(name));
}

export const readPhoto = (name: string): Promise<Uint8Array> => fileFor(name).bytes();

export const writePhoto = (name: string, data: Uint8Array): Promise<void> => fileFor(name).write(data);

export function deletePhotoFiles(names: (string | null)[]) {
  for (const name of names) {
    if (name && fileFor(name).exists) fileFor(name).delete();
  }
}

/** Android 11 and later let an app add its own photos without asking. */
const needsLibraryPermission = () => Platform.OS === 'ios' || Number(Platform.Version) < 30;

/** Returns false when the person has not allowed adding photos to the library. */
export async function saveToLibrary(names: string[]): Promise<boolean> {
  if (needsLibraryPermission()) {
    const { granted } = await MediaLibrary.requestPermissionsAsync(true);
    if (!granted) return false;
  }
  for (const name of names) await MediaLibrary.Asset.create(photoUri(name));
  return true;
}

export const sharePhoto = (name: string) =>
  Sharing.shareAsync(photoUri(name), { mimeType: 'image/jpeg', UTI: 'public.jpeg' });

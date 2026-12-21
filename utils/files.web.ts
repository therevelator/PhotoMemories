// Browser preview only: photos live in memory and are gone after a reload.
const blobs = new Map<string, { uri: string; data: Uint8Array }>();

const put = (name: string, data: Uint8Array) =>
  void blobs.set(name, { data, uri: URL.createObjectURL(new Blob([data as BlobPart], { type: 'image/jpeg' })) });

export const photoUri = (name: string) => blobs.get(name)?.uri ?? '';

export async function importCapture(cameraUri: string, name: string) {
  put(name, new Uint8Array(await (await fetch(cameraUri)).arrayBuffer()));
}

export async function readPhoto(name: string): Promise<Uint8Array> {
  const blob = blobs.get(name);
  if (!blob) throw new Error(`Missing ${name}`);
  return blob.data;
}

export const writePhoto = async (name: string, data: Uint8Array) => put(name, data);

export function deletePhotoFiles(names: (string | null)[]) {
  for (const name of names) if (name) blobs.delete(name);
}

export const saveToLibrary = async (_names: string[]): Promise<boolean> => true;

export async function sharePhoto(name: string) {
  window.open(photoUri(name));
}

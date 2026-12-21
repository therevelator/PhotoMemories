import { loadPhotos, putPhoto, removePhoto } from './database';
import { deletePhotoFiles, importCapture, saveToLibrary, writePhoto } from './files';
import { lookUpAddress } from './geocode';
import { renderPhoto } from './render';
import { settings } from './settings';
import { createStore, useStore } from './store';
import type { AspectRatio, OverlayConfig, Photo, Telemetry } from './types';

const journal = createStore<Photo[]>(loadPhotos());

export const useJournal = () => useStore(journal, (all) => all);
export const usePhoto = (id: string) => useStore(journal, (all) => all.find((p) => p.id === id));
export const photoById = (id: string) => journal.get().find((p) => p.id === id);

function put(photo: Photo) {
  putPhoto(photo);
  journal.set((all) =>
    all.some((p) => p.id === photo.id) ? all.map((p) => (p.id === photo.id ? photo : p)) : [photo, ...all],
  );
}

/** Stores the untouched shot straight away, before any editing. */
export async function addCapture(uri: string, telemetry: Telemetry, overlay: OverlayConfig, aspect: AspectRatio) {
  const id = `${telemetry.takenAt.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const originalFile = `${id}-original.jpg`;
  await importCapture(uri, originalFile);
  const photo: Photo = {
    ...telemetry,
    id,
    status: 'draft',
    note: '',
    aspect,
    overlay,
    originalFile,
    stampedFile: null,
    thumbFile: null,
  };
  put(photo);
  return photo;
}

/** Renders and stores the finished files. New names each time, so image caches never show an old version. */
async function stamp(photo: Photo): Promise<Photo> {
  const { jpeg, thumb } = await renderPhoto(photo);
  const version = Date.now().toString(36);
  const stampedFile = `${photo.id}-${version}.jpg`;
  const thumbFile = `${photo.id}-${version}-thumb.jpg`;
  await writePhoto(stampedFile, jpeg);
  await writePhoto(thumbFile, thumb);
  // The address may have arrived while drawing: keep it, and draw once more to show it.
  const current = photoById(photo.id) ?? photo;
  const next: Photo = { ...current, note: photo.note, overlay: photo.overlay, status: 'saved', stampedFile, thumbFile };
  put(next);
  deletePhotoFiles([photo.stampedFile, photo.thumbFile]);
  const addressArrived = next.addressStatus !== photo.addressStatus && next.overlay.fields.address;
  return addressArrived ? stamp(next) : next;
}

/** Returns whether the photo also reached the phone's library. */
export async function savePhoto(id: string, note: string, overlay: OverlayConfig): Promise<{ inLibrary: boolean }> {
  const photo = photoById(id);
  if (!photo) throw new Error('This photo is no longer in the journal');
  const first = photo.status === 'draft';
  const saved = await stamp({ ...photo, note: note.trim(), overlay });
  const names = [saved.stampedFile!];
  if (first && settings.get().dualSave) names.push(saved.originalFile);
  try {
    return { inLibrary: await saveToLibrary(names) };
  } catch {
    return { inLibrary: false };
  }
}

export function deletePhoto(id: string) {
  const photo = photoById(id);
  if (!photo) return;
  removePhoto(id);
  journal.set((all) => all.filter((p) => p.id !== id));
  deletePhotoFiles([photo.originalFile, photo.stampedFile, photo.thumbFile]);
}

/** Looks up a queued address. A saved photo is drawn again so its stamp shows it too. */
export async function resolveAddress(id: string): Promise<boolean> {
  const photo = photoById(id);
  if (!photo || photo.addressStatus !== 'pending' || photo.latitude === null || photo.longitude === null) return false;
  const address = await lookUpAddress(photo.latitude, photo.longitude);
  const current = photoById(id);
  if (!address || !current) return false;
  const next: Photo = { ...current, ...address, addressStatus: 'resolved' };
  put(next);
  if (next.status === 'saved' && next.overlay.fields.address) await stamp(next);
  return true;
}

/** Tries every queued address, stopping at the first failure: the phone is most likely offline. */
export async function resolveQueue(): Promise<{ resolved: number; left: number }> {
  const queue = journal.get().filter((p) => p.addressStatus === 'pending');
  let resolved = 0;
  for (const photo of queue) {
    if (!(await resolveAddress(photo.id))) break;
    resolved++;
  }
  return { resolved, left: queue.length - resolved };
}

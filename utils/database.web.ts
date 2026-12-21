// Browser preview only: the journal lives in memory, settings in localStorage.
import type { Photo } from './types';

const photos = new Map<string, Photo>();

export const loadPhotos = (): Photo[] => [...photos.values()].sort((a, b) => b.takenAt - a.takenAt);
export const putPhoto = (photo: Photo) => void photos.set(photo.id, photo);
export const removePhoto = (id: string) => void photos.delete(id);

export const readSetting = (key: string): string | null => localStorage.getItem(key);
export const writeSetting = (key: string, value: string) => localStorage.setItem(key, value);

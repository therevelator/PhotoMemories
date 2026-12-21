import type { Photo } from './types';

export interface JournalFilter {
  text: string;
  presetId: string | null;
  /** Only photos taken at or after this time. */
  since: number | null;
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Every word has to appear in the note, street or city. Accents and case are ignored. */
export function filterPhotos(photos: Photo[], { text, presetId, since }: JournalFilter): Photo[] {
  const words = fold(text).split(/\s+/).filter(Boolean);
  return photos.filter((p) => {
    if (presetId && p.overlay.presetId !== presetId) return false;
    if (since !== null && p.takenAt < since) return false;
    if (!words.length) return true;
    const haystack = fold([p.note, p.street, p.city].filter(Boolean).join(' '));
    return words.every((w) => haystack.includes(w));
  });
}

import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

import type { Photo } from './types';

let connection: SQLiteDatabase | null = null;

function db(): SQLiteDatabase {
  if (!connection) {
    connection = openDatabaseSync('fieldnote.db');
    connection.execSync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY NOT NULL,
        status TEXT NOT NULL,
        takenAt INTEGER NOT NULL,
        utcOffset INTEGER NOT NULL,
        latitude REAL, longitude REAL, altitude REAL, accuracy REAL, heading REAL,
        street TEXT, city TEXT,
        addressStatus TEXT NOT NULL,
        note TEXT NOT NULL,
        aspect TEXT NOT NULL,
        overlay TEXT NOT NULL,
        originalFile TEXT NOT NULL,
        stampedFile TEXT, thumbFile TEXT
      );
      CREATE INDEX IF NOT EXISTS photos_takenAt ON photos (takenAt DESC);
    `);
  }
  return connection;
}

const COLUMNS = [
  'id', 'status', 'takenAt', 'utcOffset', 'latitude', 'longitude', 'altitude', 'accuracy', 'heading',
  'street', 'city', 'addressStatus', 'note', 'aspect', 'overlay', 'originalFile', 'stampedFile', 'thumbFile',
] as const satisfies readonly (keyof Photo)[];

export const loadPhotos = (): Photo[] =>
  db()
    .getAllSync<Omit<Photo, 'overlay'> & { overlay: string }>('SELECT * FROM photos ORDER BY takenAt DESC')
    .map((row) => ({ ...row, overlay: JSON.parse(row.overlay) }));

export function putPhoto(photo: Photo) {
  db().runSync(
    `INSERT OR REPLACE INTO photos (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`,
    COLUMNS.map((c) => (c === 'overlay' ? JSON.stringify(photo.overlay) : photo[c])),
  );
}

export const removePhoto = (id: string) => void db().runSync('DELETE FROM photos WHERE id = ?', id);

export const readSetting = (key: string): string | null => Storage.getItemSync(key);
export const writeSetting = (key: string, value: string) => Storage.setItemSync(key, value);

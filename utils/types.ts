export type PresetId = 'clean' | 'warm35' | 'noir' | 'instant' | 'blueprint';
export type HudStyle = 'auto' | 'dark' | 'light' | 'minimal' | 'film';
export type Corner = 'tl' | 'tr' | 'bl' | 'br';
export type AspectRatio = '4:3' | '16:9' | '1:1';
export type DateFormat = 'iso' | 'eu' | 'us';
export type CoordFormat = 'dd' | 'dms';
export type HudField = 'time' | 'date' | 'address' | 'coords' | 'altitude' | 'heading';

/** Everything that decides how the overlay looks. A profile is a named copy of this. */
export interface OverlayConfig {
  presetId: PresetId;
  hudStyle: HudStyle;
  corner: Corner;
  fields: Record<HudField, boolean>;
  dateFormat: DateFormat;
  hour12: boolean;
  coordFormat: CoordFormat;
  /** Stamps labelled latitude and longitude in place of the compact coordinates. Set from Settings for new photos. */
  exactCoords?: boolean;
  showNote: boolean;
  watermark: string;
}

export interface Profile {
  id: string;
  name: string;
  overlay: OverlayConfig;
}

/** `none`: no position to look up. `pending`: position known, address still to be found. */
export type AddressStatus = 'none' | 'pending' | 'resolved';

export interface Telemetry {
  takenAt: number;
  /** Minutes east of UTC where the photo was taken, so its clock time never shifts later. */
  utcOffset: number;
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
  accuracy: number | null;
  /** Degrees clockwise from north that the camera was facing. */
  heading: number | null;
  street: string | null;
  city: string | null;
  addressStatus: AddressStatus;
}

export interface Photo extends Telemetry {
  id: string;
  /** `draft` until the capture sheet is saved, so a crash never loses a shot. */
  status: 'draft' | 'saved';
  note: string;
  aspect: AspectRatio;
  overlay: OverlayConfig;
  /** File names inside the app's photo folder, never full paths: iOS moves the folder on update. */
  originalFile: string;
  stampedFile: string | null;
  thumbFile: string | null;
}

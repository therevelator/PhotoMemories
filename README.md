# FieldNote

A camera for Android and iOS that stamps each photo with its time, place and heading, develops it with one of five film looks, and keeps it in a searchable journal with a short note.

Built with Expo SDK 58, React Native, TypeScript, Expo Router and Skia.

## Run it

You need Node 22.13 or later.

```bash
npm install
npx expo run:android   # needs Android Studio
npx expo run:ios       # needs a Mac with Xcode
```

After the first build, `npx expo start` is enough for day-to-day work.

FieldNote needs its own build. Expo Go can open it if it supports SDK 58, but without tap-to-focus, and the live film look can cover the picture there (turn it off in Settings).

To check the interface in a browser, run `npm run web`. Photos are kept in memory there, and addresses and the compass are not available.

## Build it in the cloud

No Android Studio or Mac is needed, only a free Expo account. iOS builds also need an Apple Developer account.

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform android    # an APK to install directly
npx eas-cli@latest build --profile production --platform all     # store builds
```

## How it is organised

| Folder | Contents |
| --- | --- |
| `app/` | Screens: camera, edit sheet, journal, photo, settings |
| `components/` | Viewfinder, HUD, PresetStrip, CaptureSheet, GalleryGrid |
| `hooks/` | `useLocationTelemetry`, `useCompass`, `usePhotoCapture` |
| `utils/` | Drawing, formats, EXIF, database, files, address lookup |
| `constants/` | Film presets, default profiles, theme |
| `patches/` | Tap-to-focus and a blendable Android preview for `expo-camera` |

`utils/compose.ts` draws the overlay for the viewfinder, the edit sheet and the final file, so the saved photo matches what was on screen. The final file is drawn from the untouched original at the camera's full resolution.

## Where things are kept

- The original shot is stored in the app the moment the shutter is pressed. If the app closes before saving, it waits in the journal as "Unfinished".
- Time, position, altitude, heading, address and note are in a SQLite database on the phone. Nothing is uploaded, except that the phone's own geocoder receives the coordinates to find an address.
- Saved photos carry time, GPS, heading and note as EXIF. Sharing a photo therefore shares its position; turn off "Record location" to leave it out.
- A photo taken without a connection keeps its coordinates. "Look up" in the journal finds the address later and adds it to the stamp. The copy already in the phone's library is not changed; use "Save to library again" on the photo.

## Checks

```bash
npm run lint
npm run typecheck
npm test
```

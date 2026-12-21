import { Canvas, createPicture, Picture } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HUD_STYLES } from '@/constants/presets';
import { colors, fonts, type } from '@/constants/theme';
import { drawScene } from '@/utils/compose';
import { resolveAddress, savePhoto } from '@/utils/journal';
import { loadPreview, sceneFor, scaleBox, type PreviewImage } from '@/utils/render';
import type { Corner, OverlayConfig, Photo } from '@/utils/types';
import { Button, Chip, IconButton, SwitchRow, tick } from './controls';
import { PresetStrip } from './PresetStrip';

/** Lets the busy state reach the screen before drawing takes over the JavaScript thread. */
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

export function CaptureSheet({
  photo,
  onDiscard,
  onClose,
  onSaved,
}: {
  photo: Photo;
  /** Present right after the shutter, when leaving can also mean throwing the shot away. */
  onDiscard?: () => void;
  onClose: () => void;
  onSaved: (inLibrary: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState(photo.note);
  const [overlay, setOverlay] = useState(photo.overlay);
  const [source, setSource] = useState<PreviewImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const change = (c: Partial<OverlayConfig>) => setOverlay((o) => ({ ...o, ...c }));

  useEffect(() => {
    let live = true;
    let loaded: PreviewImage | null = null;
    nextFrame()
      .then(() => loadPreview(photo.originalFile))
      .then((p) => {
        loaded = p;
        if (live) setSource(p);
        else p.image.dispose();
      })
      .catch(() => live && setError('This photo could not be opened. Its file may be missing.'));
    return () => {
      live = false;
      // After the canvas has let go of it.
      setTimeout(() => loaded?.image.dispose(), 500);
    };
  }, [photo.originalFile]);

  // The shutter does not wait for an address, so finish looking it up here.
  useEffect(() => {
    if (photo.addressStatus === 'pending') void resolveAddress(photo.id);
  }, [photo.id, photo.addressStatus]);

  async function save() {
    setSaving(true);
    setError(null);
    await nextFrame();
    try {
      const { inLibrary } = await savePhoto(photo.id, note, overlay);
      onSaved(inLibrary);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The photo could not be saved. Try again.');
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.sheet, { paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <IconButton icon="close" label="Close" onPress={onClose} />
        <View style={{ flex: 1 }} />
        {onDiscard ? <IconButton icon="trash-outline" label="Discard photo" color={colors.danger} onPress={onDiscard} /> : null}
      </View>

      <View style={styles.stage}>
        {source ? (
          <Preview source={source} photo={{ ...photo, note, overlay }} onCorner={(corner) => change({ corner })} />
        ) : error ? null : (
          <ActivityIndicator color={colors.textMuted} />
        )}
      </View>

      <View style={[styles.controls, { paddingBottom: insets.bottom + 12 }]}>
        <PresetStrip value={overlay.presetId} onChange={change} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0 }}
          contentContainerStyle={styles.chips}
        >
          {HUD_STYLES.map((s) => (
            <Chip
              key={s.id}
              label={s.name}
              selected={overlay.hudStyle === s.id}
              onPress={() => change({ hudStyle: s.id })}
            />
          ))}
        </ScrollView>
        <View style={styles.form}>
          <TextInput
            accessibilityLabel="Note"
            value={note}
            onChangeText={setNote}
            placeholder="Add a few words..."
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.lcd}
            returnKeyType="done"
            maxLength={280}
            style={styles.input}
          />
          <SwitchRow
            label="Show note on photo"
            hint={overlay.showNote ? undefined : 'Kept in the journal and photo details only'}
            value={overlay.showNote}
            onChange={(showNote) => change({ showNote })}
          />
          {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
          <Button kind="primary" label={saving ? 'Saving' : 'Save'} busy={saving || !source} onPress={save} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Preview({ source, photo, onCorner }: { source: PreviewImage; photo: Photo; onCorner: (c: Corner) => void }) {
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setSpace({ width: layout.width, height: layout.height });

  const { scene, crop } = useMemo(() => sceneFor(photo, source), [photo, source]);
  const { layout } = scene;
  const k = Math.min(space.width / layout.width, space.height / layout.height);
  const size = { width: layout.width * k, height: layout.height * k };

  const picture = useMemo(
    () =>
      createPicture((canvas) => {
        canvas.scale(k, k);
        drawScene(canvas, source.image, scaleBox(crop, source.image.width() / source.width), scene);
      }),
    [k, source, crop, scene],
  );

  return (
    <View style={styles.space} onLayout={onLayout}>
      {k > 0 ? (
        <Pressable
          accessibilityLabel="Stamped photo. Tap a corner to move the stamp there."
          onPress={({ nativeEvent: { locationX, locationY } }) => {
            tick();
            onCorner(`${locationY < size.height / 2 ? 't' : 'b'}${locationX < size.width / 2 ? 'l' : 'r'}` as Corner);
          }}
          style={size}
        >
          <Canvas style={{ ...size, pointerEvents: 'none' }}>
            <Picture picture={picture} />
          </Canvas>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.ink },
  bar: { flexDirection: 'row', paddingHorizontal: 8 },
  stage: { flex: 1, minHeight: 120, justifyContent: 'center' },
  space: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  controls: { paddingTop: 8, gap: 10 },
  chips: { gap: 8, paddingHorizontal: 20 },
  form: { paddingHorizontal: 20, gap: 4 },
  input: {
    height: 50,
    borderRadius: 14,
    paddingHorizontal: 16,
    backgroundColor: colors.field,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 16,
  },
});

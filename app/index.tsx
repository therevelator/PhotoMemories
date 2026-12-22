import { useCameraPermissions, type CameraView } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Animated, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, EmptyState, IconButton, tick } from '@/components/controls';
import { Glass } from '@/components/Glass';
import { PresetStrip } from '@/components/PresetStrip';
import { fitLayout, Viewfinder } from '@/components/Viewfinder';
import { HUD_STYLES } from '@/constants/presets';
import { colors, fonts, HIT, type } from '@/constants/theme';
import { useCompass } from '@/hooks/useCompass';
import { useLocationTelemetry } from '@/hooks/useLocationTelemetry';
import { usePhotoCapture } from '@/hooks/usePhotoCapture';
import { photoUri } from '@/utils/files';
import { useJournal } from '@/utils/journal';
import { settings, updateOverlay, updateSettings, useActiveProfile, useSetting, useShootingOverlay } from '@/utils/settings';
import { showToast } from '@/utils/toast';

const next = <T,>(options: readonly T[], current: T): T => options[(options.indexOf(current) + 1) % options.length]!;

const ASPECTS = ['4:3', '16:9', '1:1'] as const;
const FLASH = ['off', 'auto', 'on'] as const;

export default function CameraScreen() {
  const insets = useSafeAreaInsets();
  const [permission, request] = useCameraPermissions();

  if (!permission) return null;
  if (!permission.granted) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <EmptyState title="Camera access" body="FieldNote needs the camera to take photos. Nothing is uploaded: your photos stay on this phone.">
          {permission.canAskAgain ? (
            <Button kind="primary" label="Allow camera" onPress={request} />
          ) : (
            <Button kind="primary" label="Open phone settings" onPress={() => void Linking.openSettings()} />
          )}
          <Button label="Open journal" onPress={() => router.push('/journal')} />
        </EmptyState>
      </View>
    );
  }
  return <Camera />;
}

function Camera() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const camera = useRef<CameraView>(null);
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const [blink] = useState(() => new Animated.Value(0));

  const { name, id } = useActiveProfile();
  const overlay = useShootingOverlay();
  const aspect = useSetting('aspect');
  const flash = useSetting('flash');
  const grid = useSetting('grid');
  const liveFilm = useSetting('liveFilm');
  const autoLocation = useSetting('autoLocation');

  const location = useLocationTelemetry(autoLocation && focused);
  useCompass(focused && overlay.fields.heading, facing);
  const { capture, busy } = usePhotoCapture(camera);

  const layout = useMemo(
    () => (space.width ? fitLayout(space.width, space.height, aspect, overlay) : null),
    [space, aspect, overlay],
  );

  async function shoot() {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    blink.setValue(1);
    Animated.timing(blink, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
    try {
      const photo = await capture();
      if (photo) router.push({ pathname: '/edit/[id]', params: { id: photo.id, fresh: '1' } });
    } catch {
      showToast('The photo could not be taken. Try again.');
    }
  }

  function switchProfile() {
    const { profiles } = settings.get();
    const target = next(profiles, profiles.find((p) => p.id === id)!);
    updateSettings({ activeProfileId: target.id });
  }

  function cycleHud() {
    const style = next(HUD_STYLES, HUD_STYLES.find((s) => s.id === overlay.hudStyle)!);
    updateOverlay({ hudStyle: style.id });
    showToast(style.name);
  }

  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View style={styles.top}>
        <Glass style={styles.pill}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Profile ${name}. Tap for the next one.`}
            onPress={() => {
              tick();
              switchProfile();
            }}
            style={styles.profile}
          >
            <Text numberOfLines={1} style={styles.profileText}>
              {name}
            </Text>
          </Pressable>
        </Glass>
        <Glass style={styles.pill}>
          <IconButton
            label={`Flash ${flash}`}
            onPress={() => updateSettings({ flash: next(FLASH, flash) })}
          >
            <Ionicons name={flash === 'off' ? 'flash-off-outline' : 'flash'} size={20} color={flash === 'off' ? colors.text : colors.lcd} />
            {flash === 'auto' ? <Text style={styles.autoMark}>A</Text> : null}
          </IconButton>
          <IconButton label={`Aspect ratio ${aspect}`} onPress={() => updateSettings({ aspect: next(ASPECTS, aspect) })}>
            <Text style={styles.aspect}>{aspect}</Text>
          </IconButton>
          <IconButton
            icon={grid ? 'grid' : 'grid-outline'}
            size={19}
            color={grid ? colors.lcd : colors.text}
            label={grid ? 'Hide grid' : 'Show grid'}
            onPress={() => updateSettings({ grid: !grid })}
          />
          <IconButton icon="contrast-outline" label="Change HUD style" onPress={cycleHud} />
          <IconButton icon="options-outline" label="Settings" onPress={() => router.push('/settings')} />
        </Glass>
      </View>

      <View
        style={styles.stage}
        onLayout={({ nativeEvent: { layout: l } }) => setSpace({ width: l.width, height: l.height })}
      >
        {layout ? (
          <Viewfinder
            camera={camera}
            layout={layout}
            overlay={overlay}
            facing={facing}
            flash={flash}
            grid={grid}
            liveFilm={liveFilm}
            active={focused}
            onCorner={(corner) => updateOverlay({ corner })}
          />
        ) : null}
        <Animated.View style={[StyleSheet.absoluteFill, styles.blink, { opacity: blink }]} />
        <LocationNotice state={location.state} retry={location.retry} />
      </View>

      <PresetStrip value={overlay.presetId} onChange={updateOverlay} />

      <View style={styles.bottom}>
        <JournalButton />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          disabled={busy}
          onPress={shoot}
          style={({ pressed }) => [styles.shutter, (pressed || busy) && { transform: [{ scale: 0.94 }] }]}
        >
          <View style={[styles.shutterCore, busy && { opacity: 0.4 }]} />
        </Pressable>
        <View style={styles.side}>
          <IconButton
            icon="camera-reverse-outline"
            size={28}
            label={facing === 'back' ? 'Use front camera' : 'Use back camera'}
            onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
          />
        </View>
      </View>
    </View>
  );
}

function LocationNotice({ state, retry }: ReturnType<typeof useLocationTelemetry>) {
  if (state !== 'denied' && state !== 'disabled') return null;
  return (
    <Glass style={styles.notice}>
      <Text style={[type.small, { color: colors.text, flexShrink: 1 }]}>
        {state === 'denied' ? 'No location access, so photos have no place.' : 'Location is turned off on this phone.'}
      </Text>
      <Pressable
        accessibilityRole="button"
        hitSlop={12}
        onPress={() => (state === 'denied' ? void Linking.openSettings() : retry())}
      >
        <Text style={styles.noticeAction}>{state === 'denied' ? 'Allow' : 'Retry'}</Text>
      </Pressable>
    </Glass>
  );
}

function JournalButton() {
  const latest = useJournal()[0];
  return (
    <View style={styles.side}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open journal" onPress={() => router.push('/journal')} style={styles.journal}>
        {latest ? (
          <Image source={{ uri: photoUri(latest.thumbFile ?? latest.originalFile) }} contentFit="cover" style={StyleSheet.absoluteFill} />
        ) : (
          <Ionicons name="images-outline" size={22} color={colors.text} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 6 },
  pill: { flexDirection: 'row', borderRadius: 22, overflow: 'hidden', flexShrink: 1 },
  profile: { height: HIT, justifyContent: 'center', paddingHorizontal: 16 },
  profileText: { fontFamily: fonts.strong, fontSize: 15, color: colors.text },
  aspect: { fontFamily: fonts.strong, fontSize: 15, color: colors.text },
  autoMark: { position: 'absolute', right: 7, bottom: 9, fontFamily: fonts.strong, fontSize: 11, color: colors.lcd },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  blink: { backgroundColor: '#000', pointerEvents: 'none' },
  notice: {
    position: 'absolute',
    top: 12,
    maxWidth: '92%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
  },
  noticeAction: { fontFamily: fonts.strong, fontSize: 14, color: colors.lcd },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: 6, paddingBottom: 14 },
  side: { flex: 1, alignItems: 'center' },
  journal: {
    width: 50,
    height: 50,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.field,
  },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 3,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterCore: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.text },
});

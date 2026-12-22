import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, IconButton, SwitchRow } from '@/components/controls';
import { HUD_STYLES, PRESETS } from '@/constants/presets';
import { colors, fonts, type } from '@/constants/theme';
import {
  addProfile,
  deleteProfile,
  renameProfile,
  updateOverlay,
  updateSettings,
  useActiveProfile,
  useSetting,
} from '@/utils/settings';
import type { CoordFormat, DateFormat, HudField } from '@/utils/types';

const FIELDS: { id: HudField; name: string }[] = [
  { id: 'time', name: 'Time' },
  { id: 'date', name: 'Date' },
  { id: 'address', name: 'Address' },
  { id: 'coords', name: 'Coordinates' },
  { id: 'altitude', name: 'Altitude' },
  { id: 'heading', name: 'Heading' },
];

const DATES: { id: DateFormat; name: string }[] = [
  { id: 'eu', name: '31.12.2026' },
  { id: 'us', name: '12/31/2026' },
  { id: 'iso', name: '2026-12-31' },
];

const COORDS: { id: CoordFormat; name: string }[] = [
  { id: 'dd', name: '44.43225° N' },
  { id: 'dms', name: `44°25'56.1"N` },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const profiles = useSetting('profiles');
  const active = useActiveProfile();
  const autoLocation = useSetting('autoLocation');
  const { overlay } = active;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <IconButton icon="chevron-back" label="Back to camera" onPress={() => router.back()} />
        <Text style={type.title}>Settings</Text>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32, gap: 32 }}
      >
        <Section title="Profile" hint="A profile remembers the fields, formats and film below.">
          <Choices options={profiles} value={active.id} onChange={(activeProfileId) => updateSettings({ activeProfileId })} />
          <ProfileName key={active.id} id={active.id} name={active.name} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button label="Duplicate" style={{ flex: 1 }} onPress={() => addProfile(`${active.name} copy`)} />
            {profiles.length > 1 ? (
              <Button label="Delete" kind="danger" style={{ flex: 1 }} onPress={() => deleteProfile(active.id)} />
            ) : null}
          </View>
        </Section>

        <Section title={`Shown in ${active.name}`}>
          <View style={styles.wrap}>
            {FIELDS.map((f) => (
              <Chip
                key={f.id}
                label={f.name}
                selected={overlay.fields[f.id]}
                onPress={() => updateOverlay({ fields: { ...overlay.fields, [f.id]: !overlay.fields[f.id] } })}
              />
            ))}
          </View>
          <Label>Film</Label>
          <Choices
            options={PRESETS}
            value={overlay.presetId}
            onChange={(presetId) => updateOverlay({ presetId, hudStyle: PRESETS.find((p) => p.id === presetId)!.hudStyle })}
          />
          <Label>HUD style</Label>
          <Choices options={HUD_STYLES} value={overlay.hudStyle} onChange={(hudStyle) => updateOverlay({ hudStyle })} />
          {overlay.hudStyle === 'auto' ? (
            <Text style={type.small}>Auto picks a dark or light panel from the photo behind it, once the photo is taken.</Text>
          ) : null}
          <Label>Date</Label>
          <Choices options={DATES} value={overlay.dateFormat} onChange={(dateFormat) => updateOverlay({ dateFormat })} />
          <Label>Coordinates</Label>
          <Choices options={COORDS} value={overlay.coordFormat} onChange={(coordFormat) => updateOverlay({ coordFormat })} />
          <SwitchRow label="24-hour time" value={!overlay.hour12} onChange={(on) => updateOverlay({ hour12: !on })} />
          <SwitchRow label="Show note on photo" value={overlay.showNote} onChange={(showNote) => updateOverlay({ showNote })} />
          <Label>Watermark</Label>
          <TextInput
            accessibilityLabel="Watermark"
            value={overlay.watermark}
            onChangeText={(watermark) => updateOverlay({ watermark })}
            placeholder="Your name or team"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.lcd}
            maxLength={40}
            style={styles.input}
          />
        </Section>

        <Section title="Camera and saving">
          <Toggle setting="autoLocation" label="Record location" hint="Position, altitude and address for each photo" />
          <Toggle
            setting="exactCoords"
            label="Exact latitude and longitude"
            hint={
              autoLocation
                ? 'Stamps Lat and Long on every new photo, in all profiles'
                : 'Needs “Record location” to be on'
            }
          />
          <Toggle setting="dualSave" label="Also save the original" hint="Adds the clean photo to your library next to the stamped one" />
          <Toggle setting="liveFilm" label="Film look in viewfinder" hint="Turn off if the live view looks wrong on your phone" />
        </Section>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Toggle({ setting, ...row }: { setting: 'autoLocation' | 'exactCoords' | 'dualSave' | 'liveFilm'; label: string; hint: string }) {
  const value = useSetting(setting);
  return <SwitchRow {...row} value={value} onChange={(on) => updateSettings({ [setting]: on })} />;
}

function ProfileName({ id, name }: { id: string; name: string }) {
  const [text, setText] = useState(name);
  const commit = () => (text.trim() ? renameProfile(id, text.trim()) : setText(name));
  return (
    <TextInput
      accessibilityLabel="Profile name"
      value={text}
      onChangeText={setText}
      onBlur={commit}
      onSubmitEditing={commit}
      selectionColor={colors.lcd}
      maxLength={24}
      style={styles.input}
    />
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View>
        <Text accessibilityRole="header" style={type.heading}>
          {title}
        </Text>
        {hint ? <Text style={type.small}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const Label = ({ children }: { children: string }) => <Text style={[type.small, { marginTop: 8 }]}>{children}</Text>;

function Choices<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => (
        <Chip key={o.id} label={o.name} selected={o.id === value} onPress={() => onChange(o.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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

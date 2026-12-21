import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, EmptyState, IconButton } from '@/components/controls';
import { GalleryGrid } from '@/components/GalleryGrid';
import { PRESETS } from '@/constants/presets';
import { colors, fonts, type } from '@/constants/theme';
import { filterPhotos } from '@/utils/filter';
import { resolveQueue, useJournal } from '@/utils/journal';
import type { PresetId } from '@/utils/types';
import { showToast } from '@/utils/toast';

type Range = 'today' | 'week' | 'month';
const RANGES: { id: Range; name: string }[] = [
  { id: 'today', name: 'Today' },
  { id: 'week', name: 'Last 7 days' },
  { id: 'month', name: 'Last 30 days' },
];

/** Midnight at the start of the range, counting today as its last day. */
function startOf(range: Range): number {
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - { today: 0, week: 6, month: 29 }[range]);
  return day.getTime();
}

export default function JournalScreen() {
  const insets = useSafeAreaInsets();
  const all = useJournal();
  const [text, setText] = useState('');
  const [presetId, setPreset] = useState<PresetId | null>(null);
  const [range, setRange] = useState<Range | null>(null);
  const query = useDeferredValue(text);

  const photos = useMemo(
    () => filterPhotos(all, { text: query, presetId, since: range && startOf(range) }),
    [all, query, presetId, range],
  );
  const waiting = all.filter((p) => p.addressStatus === 'pending').length;
  const filtered = Boolean(text || presetId || range);

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <IconButton icon="chevron-back" label="Back to camera" onPress={() => router.back()} />
        <Text style={type.title}>Journal</Text>
      </View>

      {all.length ? (
        <>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              accessibilityLabel="Search notes, cities and streets"
              value={text}
              onChangeText={setText}
              placeholder="Notes, cities, streets"
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.lcd}
              autoCorrect={false}
              returnKeyType="search"
              style={styles.input}
            />
            {text ? <IconButton icon="close-circle" size={18} color={colors.textMuted} label="Clear search" onPress={() => setText('')} /> : null}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0 }}
            contentContainerStyle={styles.chips}
          >
            {RANGES.map((r) => (
              <Chip key={r.id} label={r.name} selected={range === r.id} onPress={() => setRange(range === r.id ? null : r.id)} />
            ))}
            <View style={styles.divider} />
            {PRESETS.map((p) => (
              <Chip key={p.id} label={p.name} selected={presetId === p.id} onPress={() => setPreset(presetId === p.id ? null : p.id)} />
            ))}
          </ScrollView>
          {waiting ? <AddressQueue waiting={waiting} /> : null}
        </>
      ) : null}

      <GalleryGrid
        photos={photos}
        bottomInset={insets.bottom}
        onOpen={(p) => router.push({ pathname: '/photo/[id]', params: { id: p.id } })}
        empty={
          filtered ? (
            <EmptyState title="No matches" body="No photo fits this search and these filters.">
              <Button
                label="Clear filters"
                onPress={() => {
                  setText('');
                  setPreset(null);
                  setRange(null);
                }}
              />
            </EmptyState>
          ) : (
            <EmptyState title="No photos yet" body="Photos you take appear here with their place, time and note.">
              <Button kind="primary" label="Take a photo" onPress={() => router.back()} />
            </EmptyState>
          )
        }
      />
    </View>
  );
}

function AddressQueue({ waiting }: { waiting: number }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const { left } = await resolveQueue();
    setBusy(false);
    if (left) showToast('Some addresses are still missing. Check your connection and try again.');
  }
  return (
    <View style={styles.queue}>
      <Text style={[type.small, { flex: 1 }]}>
        {waiting === 1 ? '1 photo has no address yet' : `${waiting} photos have no address yet`}
      </Text>
      <Button label="Look up" busy={busy} onPress={run} style={{ minHeight: 40, paddingHorizontal: 16 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    marginHorizontal: 16,
    paddingLeft: 14,
    borderRadius: 14,
    backgroundColor: colors.field,
  },
  input: { flex: 1, height: 46, color: colors.text, fontFamily: fonts.body, fontSize: 16 },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center' },
  divider: { width: 1, height: 20, marginHorizontal: 4, backgroundColor: colors.hairline },
  queue: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
});

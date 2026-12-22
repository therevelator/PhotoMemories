import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, EmptyState, IconButton } from '@/components/controls';
import { presetById } from '@/constants/presets';
import { colors, type } from '@/constants/theme';
import { photoUri, saveToLibrary, sharePhoto } from '@/utils/files';
import { formatAddress, formatAltitude, formatCoords, formatDate, formatExactCoords, formatHeading, formatTime } from '@/utils/formatters';
import { deletePhoto, resolveAddress, usePhoto } from '@/utils/journal';
import { showToast } from '@/utils/toast';
import type { Photo } from '@/utils/types';

export default function PhotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const photo = usePhoto(id);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  if (!photo) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <EmptyState title="Photo not found" body="It may have been deleted.">
          <Button label="Back to journal" onPress={() => router.dismissTo('/journal')} />
        </EmptyState>
      </View>
    );
  }

  const draft = photo.status === 'draft';
  const edit = () => router.push({ pathname: '/edit/[id]', params: { id } });

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <IconButton icon="chevron-back" label="Back to journal" onPress={() => router.back()} />
        <View style={{ flex: 1 }} />
        <IconButton icon="trash-outline" label="Delete photo" color={colors.danger} onPress={() => confirmDelete(photo)} />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <Image
          accessibilityLabel={photo.note || 'Photo'}
          source={{ uri: photoUri(photo.stampedFile ?? photo.originalFile) }}
          contentFit="contain"
          style={{ height: height * 0.58 }}
        />
        <View style={styles.body}>
          {photo.note ? <Text style={type.title}>{photo.note}</Text> : null}
          {draft ? (
            <Button kind="primary" label="Finish this photo" onPress={edit} />
          ) : (
            <View style={styles.actions}>
              <Button icon="share-outline" label="Share" kind="primary" style={styles.action} onPress={() => void share(photo)} />
              <Button icon="color-filter-outline" label="Edit overlay" style={styles.action} onPress={edit} />
            </View>
          )}
          <Details photo={photo} />
          {draft ? null : <Button icon="download-outline" label="Save to library again" onPress={() => void saveAgain(photo)} />}
        </View>
      </ScrollView>
    </View>
  );
}

function Details({ photo }: { photo: Photo }) {
  const [looking, setLooking] = useState(false);
  const { overlay } = photo;
  const address = formatAddress(photo);
  const coords = overlay.exactCoords
    ? (formatExactCoords(photo)?.join('\n') ?? null)
    : formatCoords(photo, overlay.coordFormat);

  async function lookUp() {
    setLooking(true);
    const found = await resolveAddress(photo.id);
    setLooking(false);
    if (!found) showToast('No address found. Check your connection and try again.');
  }

  const rows: [string, string | null][] = [
    ['Taken', `${formatDate(photo, overlay.dateFormat)}  ${formatTime(photo, overlay.hour12)}`],
    ['Address', address],
    ['Coordinates', coords],
    ['Accuracy', photo.accuracy === null ? null : `±${Math.round(photo.accuracy)} m`],
    ['Altitude', formatAltitude(photo.altitude)],
    ['Heading', formatHeading(photo.heading)],
    ['Film', presetById(overlay.presetId).name],
  ];

  return (
    <View>
      {rows.map(([label, value]) =>
        value ? (
          <View key={label} style={styles.row}>
            <Text style={[type.small, { width: 96 }]}>{label}</Text>
            <Text selectable style={[label === 'Address' || label === 'Film' ? type.body : type.data, { flex: 1 }]}>
              {value}
            </Text>
          </View>
        ) : null,
      )}
      {coords ? null : <Text style={[type.small, styles.missing]}>No location was available when this was taken.</Text>}
      <View style={styles.actions}>
        {photo.addressStatus === 'pending' ? (
          <Button label="Look up address" busy={looking} onPress={lookUp} style={styles.action} />
        ) : null}
        {coords ? <Button icon="map-outline" label="Open map" onPress={() => void openMap(photo)} style={styles.action} /> : null}
      </View>
    </View>
  );
}

const openMap = ({ latitude, longitude }: Photo) => {
  const at = `${latitude},${longitude}`;
  const url = Platform.select({
    ios: `https://maps.apple.com/?q=${at}`,
    android: `geo:${at}?q=${at}`,
    default: `https://www.google.com/maps?q=${at}`,
  });
  return Linking.openURL(url).catch(() => showToast('No map app is available.'));
};

const share = (photo: Photo) =>
  sharePhoto(photo.stampedFile!).catch(() => showToast('This photo could not be shared.'));

async function saveAgain(photo: Photo) {
  const saved = await saveToLibrary([photo.stampedFile!]).catch(() => false);
  showToast(saved ? 'Saved to your library' : 'Allow photo access in phone settings to save here.');
}

function confirmDelete(photo: Photo) {
  const remove = () => {
    router.back();
    deletePhoto(photo.id);
  };
  if (Platform.OS === 'web') return remove();
  Alert.alert('Delete this photo?', 'It is removed from FieldNote. Copies already in your phone’s library stay there.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: remove },
  ]);
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingHorizontal: 8, paddingVertical: 2 },
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 20 },
  actions: { flexDirection: 'row', gap: 12 },
  action: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  missing: { paddingVertical: 14 },
});

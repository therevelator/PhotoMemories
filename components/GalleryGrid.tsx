import { Image } from 'expo-image';
import type { ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { colors, fonts } from '@/constants/theme';
import { photoUri } from '@/utils/files';
import { formatDayHeading } from '@/utils/formatters';
import type { Photo } from '@/utils/types';

const COLUMNS = 3;
const GAP = 3;

export function GalleryGrid({
  photos,
  onOpen,
  empty,
  bottomInset,
}: {
  photos: Photo[];
  onOpen: (photo: Photo) => void;
  empty: ReactElement;
  bottomInset: number;
}) {
  const { width } = useWindowDimensions();
  const size = (width - GAP * (COLUMNS - 1)) / COLUMNS;
  return (
    <FlatList
      data={photos}
      keyExtractor={(p) => p.id}
      numColumns={COLUMNS}
      columnWrapperStyle={{ gap: GAP }}
      contentContainerStyle={{ gap: GAP, paddingBottom: bottomInset + 16, flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListEmptyComponent={empty}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={[item.note || 'Photo', formatDayHeading(item), item.city].filter(Boolean).join(', ')}
          onPress={() => onOpen(item)}
          style={({ pressed }) => pressed && { opacity: 0.7 }}
        >
          <Image
            source={{ uri: photoUri(item.thumbFile ?? item.originalFile) }}
            recyclingKey={item.thumbFile ?? item.originalFile}
            contentFit="cover"
            transition={120}
            style={{ width: size, height: size, backgroundColor: colors.raised }}
          />
          {item.status === 'draft' ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Unfinished</Text>
            </View>
          ) : item.addressStatus === 'pending' ? (
            <View style={[styles.badge, styles.round]}>
              <Ionicons name="cloud-offline-outline" size={14} color={colors.text} />
            </View>
          ) : null}
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    paddingHorizontal: 8,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    backgroundColor: 'rgba(11,12,13,0.78)',
  },
  round: { paddingHorizontal: 5 },
  badgeText: { fontFamily: fonts.strong, fontSize: 12, color: colors.text },
});

import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert, Platform, View } from 'react-native';

import { CaptureSheet } from '@/components/CaptureSheet';
import { Button, EmptyState } from '@/components/controls';
import { deletePhoto, usePhoto } from '@/utils/journal';
import { showToast } from '@/utils/toast';

function confirmDiscard(id: string) {
  const discard = () => {
    router.back();
    deletePhoto(id);
  };
  if (Platform.OS === 'web') return discard();
  Alert.alert('Discard this photo?', 'It has not been saved to your library.', [
    { text: 'Keep editing', style: 'cancel' },
    { text: 'Discard', style: 'destructive', onPress: discard },
  ]);
}

export default function EditScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const photo = usePhoto(id);
  const insets = useSafeAreaInsets();

  if (!photo) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <EmptyState title="Photo not found" body="It may have been deleted.">
          <Button label="Back to camera" onPress={() => router.dismissTo('/')} />
        </EmptyState>
      </View>
    );
  }
  return (
    <CaptureSheet
      photo={photo}
      onClose={() => router.back()}
      onDiscard={fresh ? () => confirmDiscard(id) : undefined}
      onSaved={(inLibrary) => {
        router.back();
        showToast(inLibrary ? 'Saved to your library' : 'Saved in FieldNote. Allow photo access to add it to your library.');
      }}
    />
  );
}

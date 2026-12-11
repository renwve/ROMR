import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DismissKeyboard } from '@/components/DismissKeyboard';
import { NewCollectionHeader, StatusBarSpace } from '@/components/PageHeader';
import { colors } from '@/constants/theme';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';

// Account's Edit Profile and Add Trip, laid out like "Saved - New Collection":
// X leaves without saving, the check (off until `canSave`, popping when it
// turns on) saves and goes back. The form scrolls, with room at the bottom for
// the keyboard so the last fields can be scrolled up above it.
export function FormPage({
  title,
  saveLabel,
  canSave,
  onSave,
  children,
}: {
  title: string;
  saveLabel: string;
  canSave: boolean;
  onSave: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const keyboardSpace = useAnimatedStyle(() => ({ height: keyboardHeight.get() }));

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <DismissKeyboard>
        <StatusBarSpace />
        <NewCollectionHeader
          title={title}
          saveLabel={saveLabel}
          onClose={() => router.back()}
          onSave={() => {
            if (!canSave) return;
            onSave();
            router.back();
          }}
          canSave={canSave}
        />
        <ScrollView
          style={styles.page}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
          <Animated.View style={keyboardSpace} />
        </ScrollView>
      </DismissKeyboard>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.white100,
  },
  content: {
    gap: 24,
    paddingTop: 38,
    paddingHorizontal: 16,
  },
});

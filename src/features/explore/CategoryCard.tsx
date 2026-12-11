import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ScalePressable } from '@/components/ScalePressable';
import { colors, fonts } from '@/constants/theme';
import { saveIdFor, useSaves } from '@/features/saved/SavesContext';
import { useToast } from '@/features/toast/ToastContext';

import type { DailyRec } from './content';

export const CATEGORY_CARD_WIDTH = 240;

export function CategoryCard({ place }: { place: DailyRec }) {
  // Saved like a Daily Rec, so it shows up in The Everything Collection and
  // its own collections.
  const { isSaved, toggleSave } = useSaves();
  const { showPlanSaved } = useToast();
  const saveId = saveIdFor(place);
  const saved = isSaved(saveId);

  const imageSource =
    place.image ??
    (place.context?.imageUrl
      ? { uri: place.context.imageUrl }
      : place.context?.photoUrl
        ? { uri: place.context.photoUrl }
        : null);

  const openPlace = () => {
    const id = place.context?.id ?? place.page?.id ?? place.title;

    router.push({
      pathname: '/daily-rec',
      params: {
        id,
        place: JSON.stringify(place),
      },
    });
  };

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${place.title}`}
        onPress={openPlace}>
        {imageSource ? (
          <Image source={imageSource} style={styles.image} contentFit="cover" transition={200} />
        ) : (
          <View style={styles.image} />
        )}
      </Pressable>

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${place.title}`}
          onPress={openPlace}
          style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>
            {place.title}
          </Text>

          <Text style={styles.detail} numberOfLines={2}>
            {place.detail}
          </Text>

          {place.developer ? (
            <Text style={styles.developer}>Picked by {place.developer}</Text>
          ) : null}
        </Pressable>

        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove saved place' : 'Save place'}
          accessibilityState={{ selected: saved }}
          hitSlop={12}
          onPress={() => {
            if (!saved) showPlanSaved(saveId);
            toggleSave(saveId, place);
          }}>
          <Image
            source={
              saved
                ? require('@/assets/icons/heart-saved.svg')
                : require('@/assets/icons/heart.svg')
            }
            style={styles.heart}
            contentFit="contain"
          />
        </ScalePressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CATEGORY_CARD_WIDTH,
    gap: 8,
  },
  image: {
    width: '100%',
    height: 140,
    borderRadius: 16,
    backgroundColor: colors.blue100,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 4,
    gap: 8,
  },
  text: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  detail: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray700,
  },
  developer: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0,
    color: colors.gray700,
  },
  heart: {
    width: 20,
    height: 20,
  },
});

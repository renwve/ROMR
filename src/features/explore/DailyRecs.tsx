import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  type SharedValue,
  useSharedValue,
} from 'react-native-reanimated';

import { SaveButton } from '@/components/SaveButton';
import { SwipeRow } from '@/components/SwipeRow';
import { WhiteButton } from '@/components/WhiteButton';
import { colors, fonts } from '@/constants/theme';
import { useNewPlan } from '@/features/new-plan/NewPlanContext';

import {
  CARD_STEP,
  CARD_WIDTH,
  CardDots,
  cardStyles,
  useCardStyles,
} from './cardRow';
import type { DailyRec } from './content';
import { useRefreshCountdown } from './useRefreshCountdown';

const SIDE = 16;

const CARD_COLORS = [
  '#0069E2',
  '#00A5E2',
  '#00E231',
  '#E2C000',
  '#E25E00',
];

export function DailyRecs({ recs }: { recs: DailyRec[] }) {
  const { width } = useWindowDimensions();
  const countdown = useRefreshCountdown();
  const scrollX = useSharedValue(0);

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={styles.title}>Our Daily Recs</Text>
        <Text style={styles.refresh}>Refresh in {countdown}</Text>
      </View>

      {recs.length > 0 ? (
        <>
          <SwipeRow
            step={CARD_STEP}
            offset={scrollX}
            oneAtATime
            contentContainerStyle={[
              cardStyles.cards,
              { paddingHorizontal: (width - CARD_WIDTH) / 2 },
            ]}
          >
            {recs.map((rec, index) => (
              <RecCard
                key={
                  rec.context?.id ??
                  rec.page?.id ??
                  `${rec.title}-${index}`
                }
                index={index}
                color={CARD_COLORS[index % CARD_COLORS.length]}
                rec={rec}
                scrollX={scrollX}
              />
            ))}
          </SwipeRow>

          <CardDots
            count={recs.length}
            scrollX={scrollX}
            color={colors.blue100}
            selectedColor={colors.blue900}
          />
        </>
      ) : null}
    </View>
  );
}

function RecCard({
  index,
  color,
  rec,
  scrollX,
}: {
  index: number;
  color: string;
  rec: DailyRec;
  scrollX: SharedValue<number>;
}) {
  const animated = useCardStyles(index, scrollX);
  const { startWithPlace } = useNewPlan();

  const openPlaceChat = () => {
    startWithPlace(
      rec.context ?? {
        id: rec.page?.id ?? rec.title,
        name: rec.title,
        category:
          rec.page?.roverview === 'Food'
            ? 'Food'
            : rec.page?.roverview === 'Hangout'
              ? 'Hang Out'
              : 'Travel',
        description: rec.detail,
        why: rec.page?.why,
        bestTime: rec.page?.bestTime,
        flightTime: rec.page?.flightTime,
        stay: rec.page?.stay,
      },
      // The plan's trip card on the Planner uses the rec's photo.
      rec.image ??
        rec.page?.hero ??
        (rec.context?.imageUrl
          ? { uri: rec.context.imageUrl }
          : rec.context?.photoUrl
            ? { uri: rec.context.photoUrl }
            : undefined),
    );
  };

  const openPlaceDetails = () => {
    const id =
      rec.context?.id ??
      rec.page?.id ??
      rec.title;

    router.push({
      pathname: '/daily-rec',
      params: {
        id,
        place: JSON.stringify(rec),
      },
    });
  };

  const background = rec.image ? undefined : color;

  const saveId =
    rec.context?.id ??
    rec.page?.id ??
    rec.title;

  return (
    <Animated.View style={[cardStyles.card, animated.card]}>
      <Animated.View
        style={[
          cardStyles.cardShadow,
          { backgroundColor: background ?? colors.white100 },
          animated.shadow,
        ]}
      />

      <View
        style={[
          cardStyles.cardFace,
          { backgroundColor: background },
        ]}
      >
        {rec.image ? (
          <Image
            source={rec.image}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
          />
        ) : null}

        {/* Figma's darkening gradient, over the photo as well as the plain
            colour: the fetched photos don't have it baked in, and without it
            the white title is hard to read on bright ones. */}
        <LinearGradient
          colors={[
            'rgba(0, 0, 0, 0)',
            'rgba(0, 0, 0, 0.45)',
          ]}
          style={StyleSheet.absoluteFill}
        />


        <Animated.View style={[styles.details, animated.details]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View details for ${rec.title}`}
            onPress={openPlaceDetails}
          >
            <View>
              <Text style={styles.place}>{rec.title}</Text>
              <Text style={styles.placeDetail}>{rec.detail}</Text>
            </View>
          </Pressable>

          <View style={styles.actions}>
            <WhiteButton
              shape="rounded"
              icon={require('@/assets/icons/star-four.svg')}
              label={rec.action}
              style={styles.planButton}
              onPress={openPlaceChat}
            />

            <SaveButton saveId={saveId} place={rec} />
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: 24,
    paddingBottom: 16,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIDE,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -1,
    color: colors.dark800,
  },
  refresh: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: -0.6,
    color: colors.gray200,
  },
  details: {
    gap: 10,
  },
  place: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -1.6,
    color: colors.white100,
  },
  placeDetail: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.white100,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  planButton: {
    flex: 1,
  },
});
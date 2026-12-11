
import { Image } from 'expo-image';
import {
  router,
  type NativeStackNavigationProp,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { CategoryTabs } from '@/components/CategoryTabs';
import { DailyRecHeader, StatusBarSpace } from '@/components/PageHeader';
import { SaveButton } from '@/components/SaveButton';
import { WhiteButton } from '@/components/WhiteButton';
import { colors, fonts } from '@/constants/theme';
import { useNewPlan } from '@/features/new-plan/NewPlanContext';

import type {
  Category,
  DailyRec,
  DailyRecPage,
  RecReviews,
} from '@/features/explore/content';

import { Highlights } from '@/features/explore/Highlights';
import { Reviews } from '@/features/explore/Reviews';
import { Roverview } from '@/features/explore/Roverview';

// Floating Start Planning / save row.
const BAR_BOTTOM = 24;
const BAR_SIDE = 11;
const BAR_HEIGHT = 56;

// Plan navigation tabs.
const PLAN_TABS = [
  'Highlights',
  'Reviews',
  'Guide',
] as const;

type PlanTab = (typeof PLAN_TABS)[number];

const PLAN_TAB_ICONS: Record<PlanTab, number> = {
  Highlights: require('@/assets/icons/sun-horizon.svg'),
  Reviews: require('@/assets/icons/star.svg'),
  Guide: require('@/assets/icons/binoculars.svg'),
};

const PLAN_NAV_HEIGHT = 38;
const OPEN_FALLBACK_MS = 600;

const PLACE_REVIEWS_API =
  'https://romr-groq-api.vercel.app/api/place-reviews';

type PlaceReviewsResponse = {
  reviews?: RecReviews;
  error?: string;
  message?: string;
};

function getParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function parsePlace(
  value?: string | string[],
): DailyRec | null {
  const raw = getParam(value);

  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as DailyRec;

    if (!parsed || typeof parsed.title !== 'string') {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export default function DailyRecScreen() {
  const params = useLocalSearchParams<{
    id?: string | string[];
    place?: string | string[];
  }>();

  const insets = useSafeAreaInsets();

  const navigation =
    useNavigation<
      NativeStackNavigationProp<
        Record<string, object | undefined>
      >
    >();

  const { startWithPlace } = useNewPlan();

  // Read the generated recommendation passed from Explore.
  const rec = useMemo(
    () => parsePlace(params.place),
    [params.place],
  );

  const context = rec?.context;
  const legacyPage = rec?.page;

  const title =
    rec?.title ??
    context?.name ??
    '';

  const detail =
    rec?.detail ??
    context?.location ??
    '';

  const placeId =
    context?.id ??
    legacyPage?.id ??
    getParam(params.id) ??
    title;

  /**
   * Convert AI-generated context into the same page structure
   * used by the original Figma Roverview component.
   *
   * Legacy curated pages are kept unchanged.
   */
  const page = useMemo<DailyRecPage | undefined>(() => {
    if (legacyPage) {
      return legacyPage;
    }

    if (!context) {
      return undefined;
    }

    const category: Category =
      context.category ?? 'Travel';

    const roverview =
      category === 'Food'
        ? 'Food'
        : category === 'Hang Out'
          ? 'Hangout'
          : undefined;

    const hero = context.imageUrl
      ? { uri: context.imageUrl }
      : context.photoUrl
        ? { uri: context.photoUrl }
        : undefined;

    return {
      id: context.id,
      roverview,
      hero,
      why: context.why ?? '',
      bestTime: context.bestTime ?? '',
      flightTime: context.flightTime ?? '',
      stay: context.stay ?? '',
    };
  }, [legacyPage, context]);

  // Use the generated image first, then the legacy page image.
  const imageSource =
    rec?.image ??
    page?.hero ??
    (context?.imageUrl
      ? { uri: context.imageUrl }
      : context?.photoUrl
        ? { uri: context.photoUrl }
        : undefined);

  const [opened, setOpened] = useState(false);
  const [tab, setTab] = useState<PlanTab>('Highlights');
  const [viewHeight, setViewHeight] = useState(0);
  const [pinned, setPinned] = useState(false);

  // Google Reviews state.
  const [remoteReviewResult, setRemoteReviewResult] = useState<{
    placeId: string;
    reviews: RecReviews;
  } | null>(null);

  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reviewsRetry, setReviewsRetry] = useState(0);

  // Prefer legacy reviews if this recommendation already has them.
  const displayedRemoteReviews =
    remoteReviewResult?.placeId === placeId
      ? remoteReviewResult.reviews
      : undefined;

  /**
   * Fetch Google reviews only when the user opens the Reviews tab.
   *
   * - Legacy curated reviews are not replaced.
   * - Results are cached while this page remains mounted.
   * - Switching between tabs does not trigger repeated requests.
   * - Retry increments reviewsRetry to make another request.
   * - AbortController prevents outdated requests from updating state.
   */
  useEffect(() => {
    if (tab !== 'Reviews') return;
    if (legacyPage?.reviews) return;
    if (!context) return;

    // Already fetched reviews for this recommendation.
    if (remoteReviewResult?.placeId === placeId) return;

    const controller = new AbortController();

    const fetchReviews = async () => {
      setReviewsLoading(true);
      setReviewsError(null);

      try {
        const placeName =
          context.name?.trim() || title.trim();

        const location =
          context.location?.trim() ||
          detail.trim() ||
          title.trim();

        if (!placeName || !location) {
          throw new Error(
            'This recommendation is missing its location information.',
          );
        }

        const response = await fetch(PLACE_REVIEWS_API, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            placeName,
            location,
          }),
          signal: controller.signal,
        });

        const data =
          (await response.json()) as PlaceReviewsResponse;

        if (!response.ok) {
          throw new Error(
            data.error ||
              data.message ||
              'Unable to retrieve Google reviews. Please try again.',
          );
        }

        if (!data.reviews || !Array.isArray(data.reviews.items)) {
          throw new Error(
            'The reviews service returned an invalid response.',
          );
        }

        setRemoteReviewResult({
          placeId,
          reviews: data.reviews,
        });
      } catch (error) {
        if (controller.signal.aborted) return;

        setReviewsError(
          error instanceof Error
            ? error.message
            : 'Something went wrong while loading reviews.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setReviewsLoading(false);
        }
      }
    };

    void fetchReviews();

    return () => {
      controller.abort();
    };
  }, [
    tab,
    legacyPage?.reviews,
    context,
    placeId,
    title,
    detail,
    reviewsRetry,
    remoteReviewResult,
  ]);

  const scrollY = useSharedValue(0);

  const planNavTop = useSharedValue(
    Number.MAX_SAFE_INTEGER,
  );

  const barBottom = Math.max(
    BAR_BOTTOM,
    insets.bottom,
  );

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  useAnimatedReaction(
    () => scrollY.get() >= planNavTop.get(),
    (reached, before) => {
      if (reached !== before) {
        scheduleOnRN(setPinned, reached);
      }
    },
  );

  const pinnedStyle = useAnimatedStyle(() => ({
    opacity:
      scrollY.get() >= planNavTop.get()
        ? 1
        : 0,
  }));

  useEffect(() => {
    const unsubscribe = navigation.addListener(
      'transitionEnd',
      (event) => {
        if (!event.data.closing) {
          setOpened(true);
        }
      },
    );

    const fallback = setTimeout(
      () => setOpened(true),
      OPEN_FALLBACK_MS,
    );

    return () => {
      unsubscribe();
      clearTimeout(fallback);
    };
  }, [navigation]);

  /**
   * Start a new planning conversation using the exact
   * recommendation currently being viewed.
   *
   * The selected place is passed into NewPlanContext,
   * which keeps it attached to every message sent to Groq.
   */
const startPlanning = () => {
  if (!rec) return;

  const category: Category =
    context?.category ??
    (page?.roverview === 'Hangout'
      ? 'Hang Out'
      : page?.roverview === 'Food'
        ? 'Food'
        : 'Travel');

  const highlights = context?.highlights
    ? context.highlights
    : (page?.highlights ?? []).map((highlight) =>
        typeof highlight === 'string'
          ? highlight
          : JSON.stringify(highlight),
      );

  startWithPlace({
    id: placeId,
    name: title,
    location:
      context?.location?.trim() ||
      detail.trim() ||
      title,
    category,
    description:
      context?.description || detail,
    why:
      context?.why || page?.why || '',
    bestTime:
      context?.bestTime || page?.bestTime || '',
    flightTime:
      context?.flightTime || page?.flightTime || '',
    stay:
      context?.stay || page?.stay || '',
    highlights,
  }, imageSource);

  router.back();
};

  if (!rec) {
    return null;
  }

  const renderTabContent = () => {
    if (tab === 'Highlights') {
      if (page?.highlights?.length) {
        return (
          <Highlights highlights={page.highlights} />
        );
      }

      if (context?.highlights?.length) {
        return (
          <View style={styles.contentSection}>
            {context.highlights.map(
              (highlight, index) => (
                <View
                  key={`${highlight}-${index}`}
                  style={styles.highlightItem}
                >
                  <View style={styles.highlightBullet} />

                  <Text style={styles.highlightText}>
                    {highlight}
                  </Text>
                </View>
              ),
            )}
          </View>
        );
      }

      return null;
    }

    if (tab === 'Reviews') {
      const reviews =
        legacyPage?.reviews ??
        displayedRemoteReviews;

      return (
        <Reviews
          reviews={reviews}
          loading={
            !legacyPage?.reviews && reviewsLoading
          }
          error={
            !legacyPage?.reviews
              ? reviewsError
              : null
          }
          onRetry={() => {
            setReviewsError(null);
            setReviewsRetry((current) => current + 1);
          }}
        />
      );
    }

    if (tab === 'Guide') {
      const guideItems = [
        {
          label: 'About',
          value: context?.description,
        },
        {
          label: 'Why visit',
          value: context?.why ?? page?.why,
        },
        {
          label: 'Best time to visit',
          value: context?.bestTime ?? page?.bestTime,
        },
        {
          label: 'Travel time',
          value: context?.flightTime ?? page?.flightTime,
        },
        {
          label: 'Where to stay',
          value: context?.stay ?? page?.stay,
        },
        {
          label: 'Location',
          value: context?.location,
        },
      ].filter(
        (
          item,
        ): item is {
          label: string;
          value: string;
        } => Boolean(item.value),
      );

      if (guideItems.length === 0) {
        return null;
      }

      return (
        <View style={styles.guideContainer}>
          {guideItems.map((item) => (
            <View
              key={item.label}
              style={styles.guideItem}
            >
              <Text style={styles.guideLabel}>
                {item.label}
              </Text>

              <Text style={styles.guideText}>
                {item.value}
              </Text>
            </View>
          ))}
        </View>
      );
    }

    return null;
  };

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />

      <StatusBarSpace />

      <DailyRecHeader
        place={title}
        showPlace={pinned}
      />

      <View style={styles.scrollContainer}>
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          onLayout={(event) =>
            setViewHeight(
              event.nativeEvent.layout.height,
            )
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.hero}>
            {imageSource ? (
              <Image
                source={imageSource}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : null}

            {imageSource ? (
              <View style={styles.counter}>
                <Image
                  source={require('@/assets/icons/image-14.svg')}
                  style={styles.counterIcon}
                />

                <Text style={styles.counterText}>
                  1/1
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.about}>
            <View>
              <Text style={styles.title}>
                {title}
              </Text>

              {detail ? (
                <Text style={styles.detail}>
                  {detail}
                </Text>
              ) : null}
            </View>

            {page ? (
              <Roverview
                page={page}
                play={opened}
              />
            ) : context?.description || context?.why ? (
              <View style={styles.overview}>
                {context.description ? (
                  <Text style={styles.overviewText}>
                    {context.description}
                  </Text>
                ) : null}

                {context.why ? (
                  <Text style={styles.overviewWhy}>
                    {context.why}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View
            onLayout={(event) =>
              planNavTop.set(
                event.nativeEvent.layout.y,
              )
            }
          >
            <CategoryTabs
              options={PLAN_TABS}
              value={tab}
              onChange={setTab}
              icons={PLAN_TAB_ICONS}
            />
          </View>

          <View
            style={{
              minHeight: Math.max(
                0,
                viewHeight - PLAN_NAV_HEIGHT,
              ),
              ...(tab !== 'Highlights'
                ? {
                    paddingBottom:
                      barBottom + BAR_HEIGHT,
                  }
                : {}),
            }}
          >
            {renderTabContent()}
          </View>
        </Animated.ScrollView>

        {/* Pinned copy of the tabs. */}
        <Animated.View
          style={[styles.pinned, pinnedStyle]}
          pointerEvents={pinned ? 'auto' : 'none'}
        >
          <CategoryTabs
            options={PLAN_TABS}
            value={tab}
            onChange={setTab}
            icons={PLAN_TAB_ICONS}
          />
        </Animated.View>
      </View>

      <View
        style={[
          styles.bar,
          { bottom: barBottom },
        ]}
      >
        <WhiteButton
          shape="rounded"
          shadow="mediumSoft"
          icon={require('@/assets/icons/star-four.svg')}
          label="Start Planning"
          style={styles.planButton}
          contentStyle={styles.barButton}
          onPress={startPlanning}
        />

        <SaveButton
          saveId={placeId}
          place={rec ?? undefined}
          shadow="mediumSoft"
          size={BAR_HEIGHT}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.white100,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: BAR_HEIGHT + BAR_BOTTOM + 20,
  },
  hero: {
    height: 200,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    padding: 12,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colors.gray400,
  },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: colors.white100,
  },
  counterIcon: {
    width: 14,
    height: 14,
  },
  counterText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 15,
    includeFontPadding: false,
    color: colors.gray700,
  },
  about: {
    gap: 24,
    paddingTop: 12,
    paddingBottom: 24,
    paddingHorizontal: 16,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -1.6,
    color: colors.dark800,
  },
  detail: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.gray700,
  },
  overview: {
    gap: 10,
  },
  overviewText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.gray700,
  },
  overviewWhy: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 21,
    color: colors.dark800,
  },
  contentSection: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 18,
  },
  highlightItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  highlightBullet: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginTop: 7,
    backgroundColor: colors.blue100,
  },
  highlightText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.dark800,
  },
  guideContainer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 20,
  },
  guideItem: {
    gap: 6,
  },
  guideLabel: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.dark800,
  },
  guideText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.gray700,
  },
  pinned: {
    backgroundColor: colors.white100,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  bar: {
    position: 'absolute',
    left: BAR_SIDE,
    right: BAR_SIDE,
    flexDirection: 'row',
    gap: 10,
  },
  planButton: {
    flex: 1,
  },
  barButton: {
    height: BAR_HEIGHT,
    paddingVertical: 0,
  },
});

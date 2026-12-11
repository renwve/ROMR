
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import * as Location from 'expo-location';

import { CategoryTabs } from '@/components/CategoryTabs';
import { DismissKeyboard } from '@/components/DismissKeyboard';
import {
  HomeHeader,
  NewPlanHeader,
  StatusBarSpace,
} from '@/components/PageHeader';
import { colors } from '@/constants/theme';

import {
  CATEGORIES,
  type Category,
  type ExploreContent,
} from '@/features/explore/content';

import { ExploreFeed } from '@/features/explore/ExploreFeed';
import { LoadingPreferences } from '@/features/explore/LoadingPreferences';
import { Chat } from '@/features/new-plan/Chat';
import { useNewPlan } from '@/features/new-plan/NewPlanContext';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';

import {
  generateExploreInitialFeed,
  generateExploreNearYouFeed,
  generateExploreAdditionalFeed,
  mapGeneratedContent,
  mergeGeneratedExploreFeeds,
  type GeneratedExploreFeed,
  type ExploreOnboardingData,
} from '@/services/ai/explore';

const PAGE_BUILD_STAGGER_MS = 300;

// The Loading Preferences page waits this long at most for the first photos,
// so a slow or stuck download can't keep it up forever.
const PHOTO_WAIT_MAX_MS = 20000;

/**
 * Downloads the photos of the feed's first recommendations (Daily Recs and
 * the opening sections) into the image cache, so they're ready to show the
 * moment the Loading Preferences page fades. Resolves when they're all in, or
 * after PHOTO_WAIT_MAX_MS.
 */
function prefetchFeedPhotos(feed: GeneratedExploreFeed): Promise<void> {
  const urls = [
    ...feed.dailyRecs,
    ...feed.sections.flatMap((section) => section.places),
  ]
    .map((place) => place.imageUrl)
    .filter((url): url is string => typeof url === 'string' && url.trim().length > 0);

  return Promise.race([
    Image.prefetch(urls, 'memory-disk').then(() => undefined, () => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, PHOTO_WAIT_MAX_MS)),
  ]);
}

const EXPLORE_CACHE_KEY = '@romr_generated_explore_v16';

const CATEGORY_ICONS: Record<Category, number> = {
  Travel: require('@/assets/icons/airplane-in-flight.svg'),
  Food: require('@/assets/icons/ice-cream.svg'),
  'Hang Out': require('@/assets/icons/air-traffic-control.svg'),
};

const EMPTY_FEED: GeneratedExploreFeed = {
  dailyRecs: [],
  sections: [],
  generatedAt: '',
  complete: false,
};

/**
 * Checks the structure and required content of the feed.
 *
 * Images are deliberately NOT required here. Pixabay can return
 * rate-limit or no-result responses, and those should not prevent
 * the Explore feed from displaying.
 */
function isValidExploreFeed(
  value: unknown,
): value is GeneratedExploreFeed {
  if (!value || typeof value !== 'object') return false;

  const feed = value as Partial<GeneratedExploreFeed>;

  if (
    feed.complete !== true ||
    !Array.isArray(feed.dailyRecs) ||
    !Array.isArray(feed.sections) ||
    typeof feed.generatedAt !== 'string'
  ) {
    return false;
  }

  // A short batch (fewer than 15) is fine; none at all isn't.
  if (feed.dailyRecs.length === 0 || feed.dailyRecs.length > 15) {
    return false;
  }

  const expectedSections = [
    'travel-newly-discovered',
    'food-just-opened',
    'hangout-just-opened',
    'travel-near-you',
    'food-near-you',
    'hangout-near-you',
    'travel-memorable-getaways',
    'food-unforgettable-meals',
    'hangout-relaxing-spaces',
    'travel-dev-picks',
    'food-dev-picks',
    'hangout-dev-picks',
  ];

  for (const id of expectedSections) {
    const section = feed.sections.find(
      (item) => item.id === id,
    );

    if (
      !section ||
      !Array.isArray(section.places) ||
      section.places.length !== 3
    ) {
      return false;
    }
  }

  const categoryCounts: Record<Category, number> = {
    Travel: 0,
    Food: 0,
    'Hang Out': 0,
  };

  for (const rec of feed.dailyRecs) {
    if (rec.category in categoryCounts) {
      categoryCounts[rec.category as Category] += 1;
    }
  }

  return (
    categoryCounts.Travel <= 5 &&
    categoryCounts.Food <= 5 &&
    categoryCounts['Hang Out'] <= 5
  );
}

/**
 * Checks whether every place in the feed has a usable image.
 * Used only to decide whether the feed is safe to cache as complete.
 */
function hasAllFeedImages(
  feed: GeneratedExploreFeed,
): boolean {
  const allPlaces = [
    ...feed.dailyRecs,
    ...feed.sections.flatMap((section) => section.places),
  ];

  return allPlaces.every(
    (place) =>
      typeof place.imageUrl === 'string' &&
      place.imageUrl.trim().length > 0,
  );
}

export default function ExploreScreen() {
  const { active, messages, isLoading } = useNewPlan();
  const { data: onboarding } = useOnboarding();

  const [category, setCategory] = useState<Category>('Travel');

  // Loading Preferences covers the feed until the first recommendations and
  // their photos are in (`feedReady`), then fades and is removed.
  const [loadingShown, setLoadingShown] = useState(true);
  const [feedReady, setFeedReady] = useState(false);
  const hideLoading = useCallback(() => setLoadingShown(false), []);

  const [enterFrom, setEnterFrom] = useState<
    'left' | 'right' | null
  >(null);

  const [loaded, setLoaded] = useState<Category[]>([
    CATEGORIES[0],
  ]);

  /*
   * Start with all locally defined section containers,
   * but no static/sample recommendations.
   */
  const [generatedContent, setGeneratedContent] = useState<
    Partial<Record<Category, ExploreContent>>
  >(() => mapGeneratedContent(EMPTY_FEED));

  const onboardingKey = JSON.stringify({
    destinations: onboarding.destinations ?? [],
    travelScope: onboarding.travelScope ?? 'International',
    travellerTypes: onboarding.travellerTypes ?? [],
    location: onboarding.location,
    latitude: onboarding.latitude,
    longitude: onboarding.longitude,
  });

  // Build the category pages gradually.
  useEffect(() => {
    const timers = CATEGORIES.slice(1).map(
      (option, index) =>
        setTimeout(() => {
          setLoaded((done) =>
            done.includes(option)
              ? done
              : [...done, option],
          );
        }, PAGE_BUILD_STAGGER_MS * (index + 1)),
    );

    return () => timers.forEach(clearTimeout);
  }, []);

  // Generate all three Explore batches.
  useEffect(() => {
    let cancelled = false;

    // Fades Loading Preferences once this feed's first photos are downloaded.
    const revealWhenPhotosReady = (feed: GeneratedExploreFeed) => {
      prefetchFeedPhotos(feed).then(() => {
        if (!cancelled) setFeedReady(true);
      });
    };

    const loadExplore = async () => {
      setGeneratedContent(mapGeneratedContent(EMPTY_FEED));
      setLoadingShown(true);
      setFeedReady(false);

      try {
        const preferences = JSON.parse(onboardingKey);

        let homeCity: string | undefined;
        let homeCountry: string | undefined;

        /*
         * Resolve the user's home location using GPS
         * when location permission has been granted.
         *
         * If GPS is unavailable or permission was declined,
         * the backend can use Vercel's approximate IP location.
         */
        if (
          preferences.location === 'granted' &&
          preferences.latitude != null &&
          preferences.longitude != null
        ) {
          try {
            const addresses =
              await Location.reverseGeocodeAsync({
                latitude: preferences.latitude,
                longitude: preferences.longitude,
              });

            if (cancelled) return;

            const address = addresses[0];

            homeCity =
              address?.city ??
              address?.district ??
              address?.subregion ??
              undefined;

            homeCountry = address?.country ?? undefined;
          } catch (error) {
            console.warn(
              'Could not resolve the home city:',
              error,
            );
          }
        }

        if (cancelled) return;

        const cacheIdentity = JSON.stringify({
          destinations: preferences.destinations,
          travelScope: preferences.travelScope,
          travellerTypes: preferences.travellerTypes,
          homeCity,
          homeCountry,
        });

        const cacheKey =
          `${EXPLORE_CACHE_KEY}:${cacheIdentity}`;

        /*
         * Only load a structurally complete feed with
         * all images successfully attached from cache.
         */
        const cached = await AsyncStorage.getItem(cacheKey);

        if (cancelled) return;

        if (cached) {
          try {
            const parsed: unknown = JSON.parse(cached);

            if (
              isValidExploreFeed(parsed) &&
              hasAllFeedImages(parsed)
            ) {
              setGeneratedContent(
                mapGeneratedContent(parsed),
              );
              revealWhenPhotosReady(parsed);

              console.log(
                'ROMR: loaded complete Explore feed from cache',
              );

              return;
            }

            await AsyncStorage.removeItem(cacheKey);
          } catch {
            await AsyncStorage.removeItem(cacheKey);
          }
        }

        const onboardingData: ExploreOnboardingData = {
          destinations: preferences.destinations ?? [],
          travelScope:
            preferences.travelScope ?? 'International',
          travellerTypes:
            preferences.travellerTypes ?? [],
        };

        /*
         * REQUEST 1:
         *
         * 15 Daily Recs:
         * - 5 Travel
         * - 5 Food
         * - 5 Hang Out
         *
         * Plus:
         * - Travel Newly Discovered
         * - Food Just Opened
         * - Hang Out Just Opened
         *
         * The backend allocates up to 17 new Pixabay
         * image searches to this initial batch.
         */

        console.log(
          'ROMR: starting initial Explore generation',
        );

        const initialFeed =
          await generateExploreInitialFeed(
            onboardingData,
            homeCity,
            homeCountry,
          );

        if (cancelled) return;

        let combinedFeed = initialFeed;

        // Display the initial feed immediately, even if
        // some places do not have images yet.
        setGeneratedContent(
          mapGeneratedContent(combinedFeed),
        );
        // Without waiting: Near You and the rest keep loading meanwhile.
        revealWhenPhotosReady(initialFeed);

        console.log(
          'ROMR: initial batch generated and displayed',
        );

        /*
         * Find up to 7 initial places that still need images.
         *
         * These places are sent with REQUEST 2 so the backend
         * can use its remaining image-search allocation to
         * complete some of the initial feed's missing images.
         */
        const pendingInitialPlaces = [
          ...initialFeed.dailyRecs,
          ...initialFeed.sections.flatMap(
            (section) => section.places,
          ),
        ]
          .filter(
            (place) =>
              typeof place.imageUrl !== 'string' ||
              !place.imageUrl.trim(),
          )
          .slice(0, 7);

        console.log(
          `ROMR: ${pendingInitialPlaces.length} initial places need image completion`,
        );

        /*
         * REQUEST 2:
         *
         * - Travel Near You
         * - Food Near You
         * - Hang Out Near You
         *
         * Also sends up to 7 initial places without images.
         * The backend returns imageUpdates for those places.
         */

        console.log(
          'ROMR: starting Near You generation',
        );

        const nearYouFeed =
          await generateExploreNearYouFeed(
            onboardingData,
            homeCity,
            homeCountry,
            pendingInitialPlaces,
          );

        if (cancelled) return;

        combinedFeed = mergeGeneratedExploreFeeds(
          combinedFeed,
          nearYouFeed,
        );

        // Display the Near You sections and any image
        // updates returned for the initial batch.
        setGeneratedContent(
          mapGeneratedContent(combinedFeed),
        );

        console.log(
          'ROMR: all Near You sections generated and displayed',
        );

        /*
         * REQUEST 3:
         *
         * - Travel Memorable Getaways
         * - Food Unforgettable Meals
         * - Hang Out Relaxing Spaces
         *
         * Plus all three hard-coded Dev Picks sections,
         * with their Pixabay images attached by the backend.
         */

        console.log(
          'ROMR: starting additional sections and Dev Picks generation',
        );

        const additionalFeed =
          await generateExploreAdditionalFeed(
            onboardingData,
            homeCity,
            homeCountry,
          );

        if (cancelled) return;

        combinedFeed = mergeGeneratedExploreFeeds(
          combinedFeed,
          additionalFeed,
        );

        const completeFeed: GeneratedExploreFeed = {
          ...combinedFeed,
          generatedAt: new Date().toISOString(),
          complete: true,
        };

        /*
         * Validate the actual feed structure.
         * Missing images do not make the feed invalid.
         */
        if (!isValidExploreFeed(completeFeed)) {
          throw new Error(
            'The final Explore feed is structurally incomplete.',
          );
        }

        // Always display a structurally valid feed.
        setGeneratedContent(
          mapGeneratedContent(completeFeed),
        );

        /*
         * Only cache when every place has an image.
         *
         * If some images are missing, the feed remains
         * visible but will be regenerated on the next load.
         */
        if (hasAllFeedImages(completeFeed)) {
          await AsyncStorage.setItem(
            cacheKey,
            JSON.stringify(completeFeed),
          );

          console.log(
            'ROMR: complete Explore feed cached successfully',
          );
        } else {
          console.warn(
            'ROMR: Explore feed displayed, but not cached because some images are missing',
          );
        }

        console.log(
          'ROMR: all Explore sections, Daily Recs, and Dev Picks generated',
        );
      } catch (error) {
        console.error(
          'ROMR Explore generation failed:',
          error,
        );

        if (!cancelled) {
          // Don't leave the loading page over the error.
          setFeedReady(true);

          const message =
            error instanceof Error
              ? error.message
              : 'Explore generation failed.';

          Alert.alert(
            'Explore could not finish loading',
            message,
          );
        }
      }
    };

    loadExplore();

    return () => {
      cancelled = true;
    };
  }, [onboardingKey]);

  const changeCategory = (next: Category) => {
    if (next === category) return;

    setEnterFrom(
      CATEGORIES.indexOf(next) >
        CATEGORIES.indexOf(category)
        ? 'right'
        : 'left',
    );

    setCategory(next);
  };

  return (
    <DismissKeyboard>
      <StatusBarSpace />

      <View style={styles.fill}>
        <View
          style={styles.fill}
          pointerEvents={active ? 'none' : 'auto'}
          accessibilityElementsHidden={active}
          importantForAccessibility={
            active ? 'no-hide-descendants' : 'auto'
          }
        >
          <HomeHeader />

          <CategoryTabs
            options={CATEGORIES}
            value={category}
            onChange={changeCategory}
            icons={CATEGORY_ICONS}
          />

          <View style={styles.fill}>
            {CATEGORIES.map((option) => {
              const content = generatedContent[option];

              return (
                <ExploreFeed
                  key={option}
                  content={
                    content ??
                    mapGeneratedContent(EMPTY_FEED)[option]!
                  }
                  active={option === category}
                  enterFrom={enterFrom}
                  loaded={loaded.includes(option)}
                />
              );
            })}

            {loadingShown ? (
              <LoadingPreferences ready={feedReady} onHidden={hideLoading} />
            ) : null}
          </View>
        </View>

        {active ? (
          <View style={styles.newPlan}>
            <NewPlanHeader />
            <Chat
              messages={messages}
              isLoading={isLoading}
            />
          </View>
        ) : null}
      </View>
    </DismissKeyboard>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  newPlan: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.white100,
  },
});

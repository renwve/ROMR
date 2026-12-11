
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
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

    if (
      section.places.some(
        (place) =>
          typeof place.imageUrl !== 'string' ||
          !place.imageUrl.trim(),
      )
    ) {
      return false;
    }
  }

  if (
    feed.dailyRecs.some(
      (rec) =>
        typeof rec.imageUrl !== 'string' ||
        !rec.imageUrl.trim(),
    )
  ) {
    return false;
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

export default function ExploreScreen() {
  const { active, messages, isLoading } = useNewPlan();
  const { data: onboarding } = useOnboarding();

  const [category, setCategory] = useState<Category>('Travel');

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

    const loadExplore = async () => {
      setGeneratedContent(mapGeneratedContent(EMPTY_FEED));

      try {
        const preferences = JSON.parse(onboardingKey);

        let homeCity: string | undefined;
        let homeCountry: string | undefined;

        /*
         * Resolve the user's home location.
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
         * Only load a fully generated, fully imaged cache.
         */
        const cached = await AsyncStorage.getItem(cacheKey);

        if (cancelled) return;

        if (cached) {
          try {
            const parsed: unknown = JSON.parse(cached);

            if (isValidExploreFeed(parsed)) {
              setGeneratedContent(
                mapGeneratedContent(parsed),
              );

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

        setGeneratedContent(
          mapGeneratedContent(combinedFeed),
        );

        console.log(
          'ROMR: initial batch generated and displayed',
        );

        /*
         * REQUEST 2:
         *
         * - Travel Near You
         * - Food Near You
         * - Hang Out Near You
         */

        console.log(
          'ROMR: starting Near You generation',
        );

        const nearYouFeed =
          await generateExploreNearYouFeed(
            onboardingData,
            homeCity,
            homeCountry,
          );

        if (cancelled) return;

        combinedFeed = mergeGeneratedExploreFeeds(
          combinedFeed,
          nearYouFeed,
        );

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
         * Verify the entire feed before caching it.
         */
        if (!isValidExploreFeed(completeFeed)) {
          throw new Error(
            'The final Explore feed is incomplete or is missing images.',
          );
        }

        setGeneratedContent(
          mapGeneratedContent(completeFeed),
        );

        await AsyncStorage.setItem(
          cacheKey,
          JSON.stringify(completeFeed),
        );

        console.log(
          'ROMR: all Explore categories, sections, Daily Recs, Dev Picks, and images generated successfully',
        );
      } catch (error) {
        console.error(
          'ROMR Explore generation failed:',
          error,
        );

        if (!cancelled) {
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
                    content ?? mapGeneratedContent(EMPTY_FEED)[option]!
                  }
                  active={option === category}
                  enterFrom={enterFrom}
                  loaded={loaded.includes(option)}
                />
              );
            })}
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

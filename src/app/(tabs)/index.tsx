
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
  EXPLORE_CONTENT,
  type Category,
  type ExploreContent,
} from '@/features/explore/content';

import { ExploreFeed } from '@/features/explore/ExploreFeed';
import { Chat } from '@/features/new-plan/Chat';
import { useNewPlan } from '@/features/new-plan/NewPlanContext';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';

import {
  generateExploreInitialFeed,
  generateExploreAdditionalFeed,
  mapGeneratedContent,
  type GeneratedExploreFeed,
} from '@/services/ai/explore';

const PAGE_BUILD_STAGGER_MS = 300;

const EXPLORE_CACHE_KEY = '@romr_generated_explore_v6';

const CATEGORY_ICONS: Record<Category, number> = {
  Travel: require('@/assets/icons/airplane-in-flight.svg'),
  Food: require('@/assets/icons/ice-cream.svg'),
  'Hang Out': require('@/assets/icons/air-traffic-control.svg'),
};

function isValidExploreFeed(
  value: unknown,
): value is GeneratedExploreFeed {
  if (!value || typeof value !== 'object') return false;

  const feed = value as Partial<GeneratedExploreFeed>;

  return (
    Array.isArray(feed.dailyRecs) &&
    Array.isArray(feed.sections) &&
    typeof feed.generatedAt === 'string' &&
    feed.complete === true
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

  const [generatedContent, setGeneratedContent] = useState<
    Partial<Record<Category, ExploreContent>> | null
  >(null);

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

  // Generate the Explore feed progressively.
  useEffect(() => {
    let cancelled = false;

    const loadExplore = async () => {
      setGeneratedContent(null);

      try {
        const preferences = JSON.parse(onboardingKey);

        let homeCity: string | undefined;
        let homeCountry: string | undefined;

        // Resolve the home location before requesting recommendations.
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

        // Use only a completed feed from the new cache version.
        const cached = await AsyncStorage.getItem(cacheKey);

        if (cancelled) return;

        if (cached) {
          try {
            const parsed: unknown = JSON.parse(cached);

            if (isValidExploreFeed(parsed)) {
              setGeneratedContent(
                mapGeneratedContent(parsed),
              );

              return;
            }

            await AsyncStorage.removeItem(cacheKey);
          } catch {
            await AsyncStorage.removeItem(cacheKey);
          }
        }

        const onboardingData = {
          destinations: preferences.destinations ?? [],
          travelScope:
            preferences.travelScope ?? 'International',
          travellerTypes:
            preferences.travellerTypes ?? [],
        };

        /*
         * REQUEST 1:
         * Daily Recommendations + first discovery section
         * for Travel, Food, and Hang Out.
         *
         * Images are attached by the backend before it returns.
         */
        console.log('ROMR: starting initial Explore generation');

        const initialFeed = await generateExploreInitialFeed(
          onboardingData,
          homeCity,
          homeCountry,
        );

        if (cancelled) return;

        // Display the first batch immediately.
        setGeneratedContent(
          mapGeneratedContent(initialFeed),
        );

        console.log('ROMR: initial Explore batch displayed');

        /*
         * REQUEST 2:
         * Near You + the final discovery section
         * for all three categories.
         *
         * The first batch remains visible while this runs.
         */
        console.log('ROMR: generating additional Explore sections');

        try {
          const additionalFeed =
            await generateExploreAdditionalFeed(
              onboardingData,
              homeCity,
              homeCountry,
            );

          if (cancelled) return;

          // Combine the two API responses without duplicating Daily Recs.
          const completeFeed: GeneratedExploreFeed = {
            dailyRecs: initialFeed.dailyRecs,
            sections: [
              ...initialFeed.sections,
              ...additionalFeed.sections,
            ],
            generatedAt: additionalFeed.generatedAt,
            complete: true,
          };

          // Replace the initial content with the complete mapped feed.
          setGeneratedContent(
            mapGeneratedContent(completeFeed),
          );

          // Cache only after both stages have succeeded.
          await AsyncStorage.setItem(
            cacheKey,
            JSON.stringify(completeFeed),
          );

          console.log('ROMR: complete Explore feed cached');
        } catch (error) {
          // Keep the initial batch visible if the second request fails.
          console.error(
            'ROMR could not load the additional Explore sections:',
            error,
          );
        }
      } catch (error) {
        console.error(
          'Could not generate the initial Explore feed:',
          error,
        );

        if (!cancelled) {
          setGeneratedContent(null);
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
            {CATEGORIES.map((option) => (
              <ExploreFeed
                key={option}
                content={
                  generatedContent?.[option] ??
                  EXPLORE_CONTENT[option]
                }
                active={option === category}
                enterFrom={enterFrom}
                loaded={loaded.includes(option)}
              />
            ))}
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


import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  ExplorePreferences,
  GeneratedExploreFeed,
} from './explore.types';

const FEED_KEY = '@romr_explore_feed';
const PREFERENCES_KEY = '@romr_explore_preferences';

export async function saveExploreFeed(
  feed: GeneratedExploreFeed,
  preferences: ExplorePreferences,
) {
  await AsyncStorage.multiSet([
    [FEED_KEY, JSON.stringify(feed)],
    [PREFERENCES_KEY, JSON.stringify(preferences)],
  ]);
}

export async function getExploreFeed(
  preferences: ExplorePreferences,
): Promise<GeneratedExploreFeed | null> {
  try {
    const values = await AsyncStorage.multiGet([
      FEED_KEY,
      PREFERENCES_KEY,
    ]);

    const savedFeed = values[0][1];
    const savedPreferences = values[1][1];

    if (!savedFeed || !savedPreferences) return null;

    const previousPreferences = JSON.parse(savedPreferences);

    if (
      JSON.stringify(previousPreferences) !==
      JSON.stringify(preferences)
    ) {
      return null;
    }

    return JSON.parse(savedFeed) as GeneratedExploreFeed;
  } catch (error) {
    console.warn('Could not load Explore cache:', error);
    return null;
  }
}

export async function clearExploreFeed() {
  await AsyncStorage.multiRemove([
    FEED_KEY,
    PREFERENCES_KEY,
  ]);
}

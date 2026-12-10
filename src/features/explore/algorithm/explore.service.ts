
import type {
  ExplorePreferences,
  GeneratedExploreFeed,
} from './explore.types';

import {
  getExploreFeed,
  saveExploreFeed,
} from './explore.cache';

const EXPLORE_API_URL =
  'https://romr-groq-api.vercel.app/api/generate-explore';

type APIResult = {
  feed?: GeneratedExploreFeed;
  error?: string;
};

export async function generateExploreFeed(
  preferences: ExplorePreferences,
): Promise<GeneratedExploreFeed> {
  const cachedFeed = await getExploreFeed(preferences);

  if (cachedFeed) {
    return cachedFeed;
  }

  const response = await fetch(EXPLORE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ preferences }),
  });

  const result = (await response.json()) as APIResult;

  if (!response.ok || !result.feed) {
    throw new Error(
      result.error || 'Unable to generate Explore recommendations.',
    );
  }

  await saveExploreFeed(result.feed, preferences);

  return result.feed;
}

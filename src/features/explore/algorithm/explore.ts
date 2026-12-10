
import type { ImageSource } from 'expo-image';

import type { Category, DailyRec, ExploreContent } from '@/features/explore/content';
import type { OnboardingData } from '@/features/onboarding/OnboardingContext';

const EXPLORE_API_URL =
  'https://romr-groq-api.vercel.app/api/generate-explore';

export type GeneratedPlace = {
  id: string;
  name: string;
  location?: string;
  category?: string;
  description: string;
  why?: string;
  bestTime?: string;
  flightTime?: string;
  stay?: string;
  highlights?: string[];
  imageUrl?: string;
};

export type GeneratedSection = {
  title: string;
  subtitle: string;
  places: GeneratedPlace[];
};

export type GeneratedCategory = {
  dailyRecs: GeneratedPlace[];
  sections: GeneratedSection[];
};

export type GeneratedExploreFeed = Record<Category, ExploreContent>;

type APIResponse = {
  feed?: Record<Category, GeneratedCategory>;
  error?: string;
};

const CATEGORY_ACTIONS: Record<Category, string> = {
  Travel: 'Start Planning',
  Food: 'Look at their menu',
  'Hang Out': 'Plan a visit',
};

function toDailyRec(place: GeneratedPlace, category: Category): DailyRec {
  const image: ImageSource | undefined = place.imageUrl
    ? { uri: place.imageUrl }
    : undefined;

  return {
    title: place.name,
    detail: place.description,
    action: CATEGORY_ACTIONS[category],
    image,
    context: {
      id: place.id,
      name: place.name,
      location: place.location,
      category,
      description: place.description,
      why: place.why,
      bestTime: place.bestTime,
      flightTime: place.flightTime,
      stay: place.stay,
      highlights: place.highlights,
    },
  };
}

export async function generateExploreFeed(
  onboarding: OnboardingData,
  homeCity?: string,
  homeCountry?: string,
): Promise<GeneratedExploreFeed> {
  const response = await fetch(EXPLORE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      onboarding,
      homeCity: homeCity ?? null,
      homeCountry: homeCountry ?? null,
      categories: ['Travel', 'Food', 'Hang Out'],
    }),
  });

  const result = (await response.json()) as APIResponse;

  if (!response.ok) {
    throw new Error(result.error || 'Unable to generate Explore recommendations.');
  }

  if (!result.feed) {
    throw new Error('ROMR AI returned an invalid Explore feed.');
  }

  const categories: Category[] = ['Travel', 'Food', 'Hang Out'];

  const generated = {} as GeneratedExploreFeed;

  for (const category of categories) {
    const categoryData = result.feed[category];

    if (!categoryData) {
      throw new Error(`ROMR AI did not return the ${category} category.`);
    }

    generated[category] = {
      recs: (categoryData.dailyRecs ?? []).map((place) =>
        toDailyRec(place, category),
      ),
      sections: (categoryData.sections ?? []).map((section) => ({
        title: section.title,
        subtitle: section.subtitle,
        places: (section.places ?? []).map((place) =>
          toDailyRec(place, category),
        ),
      })),
    };
  }

  return generated;
}


import type {
  Category,
  DailyRec,
  ExploreContent,
} from '@/features/explore/content';

export type ExploreOnboardingData = {
  destinations: string[];
  travelScope: string | string[];
  travellerTypes: string[];
};

export type GeneratedPlace = {
  id: string;
  title: string;
  detail: string;
  category: Category;
  location: string;
  description: string;
  why: string;
  bestTime: string;
  highlights: string[];
  imageQuery?: string;

  // Added by the Vercel backend after Groq generates the feed.
  imageUrl?: string | null;
  photographer?: string | null;
  photographerUrl?: string | null;
  photoUrl?: string | null;
};

export type GeneratedDailyRec = GeneratedPlace & {
  action: string;
  flightTime?: string;
  stay?: string;
};

export type GeneratedSection = {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  refine?: boolean;
  places: GeneratedPlace[];
};

export type GeneratedExploreFeed = {
  dailyRecs: GeneratedDailyRec[];
  sections: GeneratedSection[];
  generatedAt: string;
};

type ExploreAPIResult = {
  feed?: {
    dailyRecs: GeneratedDailyRec[];
    sections: GeneratedSection[];
  };
  generatedAt?: string;
  error?: string;
};

const EXPLORE_API_URL =
  'https://romr-groq-api.vercel.app/api/generate-explore';

export async function generateExploreFeed(
  onboarding: ExploreOnboardingData,
  homeCity?: string | null,
  homeCountry?: string | null,
): Promise<GeneratedExploreFeed> {
  const response = await fetch(EXPLORE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      destinations: onboarding.destinations,
      travelScope: onboarding.travelScope,
      travellerTypes: onboarding.travellerTypes,
      homeCity: homeCity ?? null,
      homeCountry: homeCountry ?? null,
    }),
  });

  const responseText = await response.text();

  let result: ExploreAPIResult;

  try {
    result = JSON.parse(responseText) as ExploreAPIResult;
  } catch {
    throw new Error(
      `Explore API returned an invalid response (${response.status}).`,
    );
  }

  if (!response.ok || !result.feed) {
    throw new Error(
      result.error ||
        `Explore API request failed (${response.status}).`,
    );
  }

  if (
    !Array.isArray(result.feed.dailyRecs) ||
    !Array.isArray(result.feed.sections)
  ) {
    throw new Error('Invalid Explore feed returned by the API.');
  }

  return {
    dailyRecs: result.feed.dailyRecs,
    sections: result.feed.sections,
    generatedAt: result.generatedAt ?? new Date().toISOString(),
  };
}

function toDailyRec(
  place: GeneratedPlace & {
    action?: string;
    flightTime?: string;
    stay?: string;
  },
): DailyRec {
  return {
    title: place.title,
    detail: place.detail,
    action: place.action ?? 'Start Planning',

    // expo-image accepts { uri } for remote Unsplash images.
    image: place.imageUrl
      ? { uri: place.imageUrl }
      : undefined,

    context: {
      id: place.id,
      name: place.title,
      location: place.location,
      category: place.category,
      description: place.description,
      why: place.why,
      bestTime: place.bestTime,
      flightTime: place.flightTime,
      stay: place.stay,
      highlights: place.highlights,

      imageUrl: place.imageUrl ?? undefined,
      photographer: place.photographer ?? undefined,
      photographerUrl: place.photographerUrl ?? undefined,
      photoUrl: place.photoUrl ?? undefined,
    },
  };
}

export function mapGeneratedContent(
  generatedFeed: GeneratedExploreFeed,
): Partial<Record<Category, ExploreContent>> {
  const result: Partial<Record<Category, ExploreContent>> = {};

  for (const category of ['Travel', 'Food', 'Hang Out'] as const) {
    const categoryRecs = generatedFeed.dailyRecs
      .filter((rec) => rec.category === category)
      .map((rec) => toDailyRec(rec));

    const categorySections = generatedFeed.sections
      .filter((section) => section.category === category)
      .map((section) => ({
        title: section.title,
        subtitle: section.subtitle,
        refine: section.refine ?? false,
        places: section.places
          .filter((place) => place.category === category)
          .map((place) => toDailyRec(place)),
      }))
      .filter((section) => section.places.length > 0);

    result[category] = {
      recs: categoryRecs,
      sections: categorySections,
    };
  }

  return result;
}

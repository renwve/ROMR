import type {
  Category,
  DailyRec,
  ExploreContent,
  ExploreSection,
} from '@/features/explore/content';

import { EXPLORE_SECTIONS } from '@/features/explore/content';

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
  complete?: boolean;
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

const AI_SECTION_TARGETS: Record<
  string,
  { category: Category; title: string }
> = {
  'travel-newly-discovered': {
    category: 'Travel',
    title: 'Newly Discovered',
  },
  'travel-near-you': {
    category: 'Travel',
    title: 'Near You',
  },
  'travel-memorable-getaways': {
    category: 'Travel',
    title: 'Memorable Getaways',
  },
  'food-just-opened': {
    category: 'Food',
    title: 'Just Opened',
  },
  'food-near-you': {
    category: 'Food',
    title: 'Near You',
  },
  'food-unforgettable-meals': {
    category: 'Food',
    title: 'Unforgettable Meals',
  },
  'hangout-just-opened': {
    category: 'Hang Out',
    title: 'Just Opened',
  },
  'hangout-near-you': {
    category: 'Hang Out',
    title: 'Near You',
  },
  'hangout-relaxing-spaces': {
    category: 'Hang Out',
    title: 'Relaxing Spaces',
  },
};

async function requestExploreStage(
  onboarding: ExploreOnboardingData,
  homeCity: string | null | undefined,
  homeCountry: string | null | undefined,
  stage: 'initial' | 'additional',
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
      stage,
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
    complete: false,
  };
}

export function generateExploreInitialFeed(
  onboarding: ExploreOnboardingData,
  homeCity?: string | null,
  homeCountry?: string | null,
): Promise<GeneratedExploreFeed> {
  return requestExploreStage(
    onboarding,
    homeCity,
    homeCountry,
    'initial',
  );
}

export function generateExploreAdditionalFeed(
  onboarding: ExploreOnboardingData,
  homeCity?: string | null,
  homeCountry?: string | null,
): Promise<GeneratedExploreFeed> {
  return requestExploreStage(
    onboarding,
    homeCity,
    homeCountry,
    'additional',
  );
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

function createCategorySections(
  category: Category,
  generatedSections: GeneratedSection[],
): ExploreSection[] {
  // Keep the original section containers and their original order.
  const sections: ExploreSection[] = EXPLORE_SECTIONS[category].map(
    (section) => ({
      ...section,
      category,
      places: [],
    }),
  );

  for (const generatedSection of generatedSections) {
    const target = AI_SECTION_TARGETS[generatedSection.id];

    // Never create a new heading from an AI-generated title.
    if (!target || target.category !== category) {
      console.warn(
        'Ignoring unsupported Explore section:',
        generatedSection.id,
      );
      continue;
    }

    const targetIndex = sections.findIndex(
      (section) => section.title === target.title,
    );

    if (targetIndex === -1) {
      console.warn(
        'Existing Explore section was not found:',
        target.title,
      );
      continue;
    }

    const existingSection = sections[targetIndex];

    const places = generatedSection.places
      .filter((place) => place.category === category)
      .map((place) => toDailyRec(place));

    sections[targetIndex] = {
      ...existingSection,
      places: [
        ...(existingSection.places ?? []),
        ...places,
      ],
    };
  }

  return sections;
}

export function mapGeneratedContent(
  generatedFeed: GeneratedExploreFeed,
): Partial<Record<Category, ExploreContent>> {
  const result: Partial<Record<Category, ExploreContent>> = {};

  const categories: Category[] = [
    'Travel',
    'Food',
    'Hang Out',
  ];

  for (const category of categories) {
    const categoryRecs = generatedFeed.dailyRecs
      .filter((rec) => rec.category === category)
      .map((rec) => toDailyRec(rec));

    const categoryGeneratedSections =
      generatedFeed.sections.filter(
        (section) => section.category === category,
      );

    result[category] = {
      recs: categoryRecs,
      sections: createCategorySections(
        category,
        categoryGeneratedSections,
      ),
    };
  }

  return result;
}
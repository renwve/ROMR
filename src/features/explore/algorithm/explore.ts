import type { ImageSource } from 'expo-image';

import type {
  Category,
  DailyRec,
  ExploreContent,
  ExploreSection,
} from '@/features/explore/content';

import { EXPLORE_SECTIONS } from '@/features/explore/content';

import type { OnboardingData } from '@/features/onboarding/OnboardingContext';

const EXPLORE_API_URL =
  'https://romr-groq-api.vercel.app/api/generate-explore';

type ExploreStage = 'initial' | 'near-you' | 'additional';

type NormalizedOnboarding = {
  destinations: string[];
  travelScope: string[];
  travellerTypes: string[];
};

export type GeneratedPlace = {
  id: string;
  title?: string;
  name?: string;
  detail?: string;
  description?: string;
  category?: Category;
  location?: string;
  why?: string;
  bestTime?: string;
  flightTime?: string;
  stay?: string;
  highlights?: string[];
  imageQuery?: string;
  imageUrl?: string | null;
  photographer?: string | null;
  photographerUrl?: string | null;
  photoUrl?: string | null;
  flightTimeLabel?: string;
  stayLabel?: string;
  action?: string;
  developer?: string;
};

export type GeneratedSection = {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  refine?: boolean;
  places: GeneratedPlace[];
};

export type GeneratedFeed = {
  dailyRecs: GeneratedPlace[];
  sections: GeneratedSection[];
};

export type GeneratedExploreFeed = Record<Category, ExploreContent>;

type APIResponse = {
  feed?: GeneratedFeed;
  stage?: ExploreStage;
  generatedAt?: string;
  error?: string;
};

const CATEGORIES: Category[] = [
  'Travel',
  'Food',
  'Hang Out',
];

const CATEGORY_ACTIONS: Record<Category, string> = {
  Travel: 'Start Planning',
  Food: 'Look at their menu',
  'Hang Out': 'Plan a visit',
};

const AI_SECTION_IDS = new Set([
  'travel-newly-discovered',
  'travel-near-you',
  'travel-memorable-getaways',
  'food-just-opened',
  'food-near-you',
  'food-unforgettable-meals',
  'hangout-just-opened',
  'hangout-near-you',
  'hangout-relaxing-spaces',
]);

function normalizeOnboarding(
  onboarding: OnboardingData,
): NormalizedOnboarding {
  const data = onboarding as unknown as {
    destinations?: unknown;
    travelScope?: unknown;
    travellerTypes?: unknown;
  };

  const destinations = Array.isArray(data.destinations)
    ? data.destinations.filter(
        (item): item is string => typeof item === 'string',
      )
    : [];

  const travelScope = Array.isArray(data.travelScope)
    ? data.travelScope.filter(
        (item): item is string => typeof item === 'string',
      )
    : typeof data.travelScope === 'string'
      ? [data.travelScope]
      : [];

  const travellerTypes = Array.isArray(data.travellerTypes)
    ? data.travellerTypes.filter(
        (item): item is string => typeof item === 'string',
      )
    : [];

  return {
    destinations,
    travelScope,
    travellerTypes,
  };
}

function getPlaceName(place: GeneratedPlace): string {
  return place.title ?? place.name ?? '';
}

function getPlaceDescription(place: GeneratedPlace): string {
  return place.detail ?? place.description ?? '';
}

function toDailyRec(
  place: GeneratedPlace,
  category: Category,
): DailyRec {
  const image: ImageSource | undefined = place.imageUrl
    ? { uri: place.imageUrl }
    : undefined;

  const name = getPlaceName(place);
  const description = getPlaceDescription(place);

  return {
    title: name,
    detail: description,
    action: place.action ?? CATEGORY_ACTIONS[category],
    developer: place.developer,
    image,
    context: {
      id: place.id,
      name,
      location: place.location,
      category,
      description,
      why: place.why,
      bestTime: place.bestTime,
      flightTime: place.flightTime,
      stay: place.stay,
      flightTimeLabel: place.flightTimeLabel,
      stayLabel: place.stayLabel,
      highlights: place.highlights,
      imageUrl: place.imageUrl ?? undefined,
      photographer: place.photographer ?? undefined,
      photographerUrl: place.photographerUrl ?? undefined,
      photoUrl: place.photoUrl ?? undefined,
    },
  };
}

async function requestExploreStage(
  onboarding: NormalizedOnboarding,
  homeCity: string | null,
  homeCountry: string | null,
  stage: ExploreStage,
): Promise<GeneratedFeed> {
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
      homeCity,
      homeCountry,
      stage,
    }),
  });

  const responseText = await response.text();

  let result: APIResponse;

  try {
    result = JSON.parse(responseText) as APIResponse;
  } catch {
    throw new Error(
      `Explore API returned an invalid response (${response.status}).`,
    );
  }

  if (!response.ok) {
    throw new Error(
      result.error ||
        `Explore API request failed (${response.status}).`,
    );
  }

  if (
    !result.feed ||
    !Array.isArray(result.feed.dailyRecs) ||
    !Array.isArray(result.feed.sections)
  ) {
    throw new Error(
      `ROMR AI returned an invalid ${stage} Explore feed.`,
    );
  }

  return result.feed;
}

function createCategorySections(
  category: Category,
  generatedSections: GeneratedSection[],
): ExploreSection[] {
  // Always create the section containers from the local definitions.
  // This means an omitted API section cannot remove its container.
  const sections = EXPLORE_SECTIONS[category].map((section) => ({
    ...section,
    category,
    places: [...section.places],
  }));

  for (const generatedSection of generatedSections) {
    // Only accept known AI-generated section IDs.
    // Dev Picks must remain local and must never be replaced by the API.
    if (!AI_SECTION_IDS.has(generatedSection.id)) {
      continue;
    }

    if (generatedSection.category !== category) {
      continue;
    }

    const sectionIndex = sections.findIndex(
      (section) => section.id === generatedSection.id,
    );

    if (sectionIndex === -1) {
      continue;
    }

    sections[sectionIndex] = {
      ...sections[sectionIndex],
      places: generatedSection.places
        .filter((place) => {
          return (
            !place.category ||
            place.category === category
          );
        })
        .map((place) => toDailyRec(place, category)),
    };
  }

  return sections;
}

function mergeGeneratedFeeds(
  initialFeed: GeneratedFeed,
  nearYouFeed: GeneratedFeed,
  additionalFeed: GeneratedFeed,
): GeneratedExploreFeed {
  const allSections = [
    ...initialFeed.sections,
    ...nearYouFeed.sections,
    ...additionalFeed.sections,
  ];

  const generated = {} as GeneratedExploreFeed;

  for (const category of CATEGORIES) {
    const categoryRecs = initialFeed.dailyRecs
      .filter((place) => {
        return place.category === category;
      })
      .map((place) => toDailyRec(place, category));

    const categorySections = allSections.filter(
      (section) => section.category === category,
    );

    generated[category] = {
      recs: categoryRecs,
      sections: createCategorySections(
        category,
        categorySections,
      ),
    };
  }

  return generated;
}

export async function generateExploreFeed(
  onboarding: OnboardingData,
  homeCity?: string,
  homeCountry?: string,
): Promise<GeneratedExploreFeed> {
  const normalizedOnboarding = normalizeOnboarding(onboarding);

  const city = homeCity ?? null;
  const country = homeCountry ?? null;

  // Request 1: Daily recommendations + initial sections.
  const initialFeed = await requestExploreStage(
    normalizedOnboarding,
    city,
    country,
    'initial',
  );

  // Request 2: All three Near You sections.
  const nearYouFeed = await requestExploreStage(
    normalizedOnboarding,
    city,
    country,
    'near-you',
  );

  // Request 3: Remaining sections + backend Dev Picks.
  // Backend Dev Picks are ignored during mapping because the local
  // Dev Picks are the only ones that should appear in the app.
  const additionalFeed = await requestExploreStage(
    normalizedOnboarding,
    city,
    country,
    'additional',
  );

  return mergeGeneratedFeeds(
    initialFeed,
    nearYouFeed,
    additionalFeed,
  );
}
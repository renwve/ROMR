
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

export type ExploreStage = 'initial' | 'nearYou' | 'additional';

export type GeneratedPlace = {
  id: string;
  title: string;
  detail: string;
  category: Category;
  location: string;
  description: string;
  why: string;
  bestTime: string;
  flightTime?: string;
  stay?: string;
  highlights: string[];
  imageQuery?: string;
  imageUrl: string | null;
  photographer?: string | null;
  photographerUrl?: string | null;
  photoUrl?: string | null;
  flightTimeLabel?: string;
  stayLabel?: string;
  developer?: string;
};

export type GeneratedDailyRec = GeneratedPlace & {
  action: string;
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
  imageUpdates?: GeneratedPlace[];
  generatedAt: string;
  complete: boolean;
};

type ExploreAPIResult = {
  feed?: {
    dailyRecs: GeneratedDailyRec[];
    sections: GeneratedSection[];
  };
  imageUpdates?: GeneratedPlace[];
  stage?: ExploreStage;
  generatedAt?: string;
  error?: string;
};

const EXPLORE_API_URL =
  'https://romr-groq-api.vercel.app/api/generate-explore';

const CATEGORIES: Category[] = [
  'Travel',
  'Food',
  'Hang Out',
];

const STAGE_SECTION_IDS: Record<ExploreStage, string[]> = {
  initial: [
    'travel-newly-discovered',
    'food-just-opened',
    'hangout-just-opened',
  ],
  nearYou: [
    'travel-near-you',
    'food-near-you',
    'hangout-near-you',
  ],
  additional: [
    'travel-memorable-getaways',
    'food-unforgettable-meals',
    'hangout-relaxing-spaces',
    'travel-dev-picks',
    'food-dev-picks',
    'hangout-dev-picks',
  ],
};

const DAILY_REC_COUNT = 15;
const PLACES_PER_SECTION = 3;

function hasImage(place: GeneratedPlace): boolean {
  return (
    typeof place.imageUrl === 'string' &&
    place.imageUrl.trim().length > 0
  );
}

function validatePlace(
  place: GeneratedPlace,
  expectedCategory: Category,
  description: string,
): void {
  if (
    !place ||
    typeof place.id !== 'string' ||
    typeof place.title !== 'string' ||
    typeof place.location !== 'string' ||
    place.category !== expectedCategory
  ) {
    throw new Error(
      `${description} contains an invalid place.`,
    );
  }

  // Images are optional. Pixabay failures must not invalidate a feed.
}

function validateStageFeed(
  stage: ExploreStage,
  feed: ExploreAPIResult['feed'],
): asserts feed is NonNullable<ExploreAPIResult['feed']> {
  if (!feed) {
    throw new Error('The Explore API returned no feed.');
  }

  if (
    !Array.isArray(feed.dailyRecs) ||
    !Array.isArray(feed.sections)
  ) {
    throw new Error('The Explore API returned an invalid feed.');
  }

  if (stage === 'initial') {
    // Groq sometimes returns a few fewer than DAILY_REC_COUNT. That's fine:
    // the Explore page just shows fewer cards. Only none at all is an error.
    if (
      feed.dailyRecs.length === 0 ||
      feed.dailyRecs.length > DAILY_REC_COUNT
    ) {
      throw new Error(
        `Daily Recs generation was incomplete: expected up to ${DAILY_REC_COUNT}, received ${feed.dailyRecs.length}.`,
      );
    }

    const expectedCounts: Record<Category, number> = {
      Travel: 5,
      Food: 5,
      'Hang Out': 5,
    };

    for (const category of CATEGORIES) {
      const categoryRecs = feed.dailyRecs.filter(
        (rec) => rec.category === category,
      );

      if (categoryRecs.length > expectedCounts[category]) {
        throw new Error(
          `Daily Recs generation returned too many for ${category}: expected at most 5, received ${categoryRecs.length}.`,
        );
      }

      categoryRecs.forEach((rec) => {
        validatePlace(rec, category, `${category} Daily Recs`);

        if (
          typeof rec.action !== 'string' ||
          !rec.action.trim()
        ) {
          throw new Error(
            `${rec.title} is missing its Daily Recs action.`,
          );
        }
      });
    }
  } else if (feed.dailyRecs.length !== 0) {
    throw new Error(
      `The ${stage} stage must not return duplicate Daily Recs.`,
    );
  }

  const expectedIds = STAGE_SECTION_IDS[stage];

  for (const expectedId of expectedIds) {
    const matches = feed.sections.filter(
      (section) => section.id === expectedId,
    );

    if (matches.length !== 1) {
      throw new Error(
        `${stage} generation is missing or duplicated the section "${expectedId}".`,
      );
    }

    const section = matches[0];

    if (!Array.isArray(section.places)) {
      throw new Error(
        `Section "${expectedId}" has an invalid places list.`,
      );
    }

    if (section.places.length !== PLACES_PER_SECTION) {
      throw new Error(
        `Section "${expectedId}" is incomplete: expected ${PLACES_PER_SECTION} places, received ${section.places.length}.`,
      );
    }

    section.places.forEach((place) => {
      validatePlace(
        place,
        section.category,
        `Section "${expectedId}"`,
      );
    });
  }

  for (const section of feed.sections) {
    if (!expectedIds.includes(section.id)) {
      throw new Error(
        `The ${stage} stage returned an unexpected section "${section.id}".`,
      );
    }
  }
}

async function requestExploreStage(
  onboarding: ExploreOnboardingData,
  homeCity: string | null | undefined,
  homeCountry: string | null | undefined,
  stage: ExploreStage,
  pendingPlaces: GeneratedPlace[] = [],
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

      // null means no GPS-derived location was available.
      // The backend then attempts Vercel IP-location fallback.
      homeCity: homeCity?.trim() || null,
      homeCountry: homeCountry?.trim() || null,

      stage,

      ...(stage === 'nearYou'
        ? {
            pendingPlaces: pendingPlaces.slice(0, 7),
          }
        : {}),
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

  if (!response.ok) {
    throw new Error(
      result.error ||
        `Explore API request failed (${response.status}).`,
    );
  }

  if (result.stage && result.stage !== stage) {
    throw new Error(
      `Explore API returned the wrong stage. Expected "${stage}", received "${result.stage}".`,
    );
  }

  validateStageFeed(stage, result.feed);

  return {
    dailyRecs: result.feed.dailyRecs,
    sections: result.feed.sections,
    imageUpdates: Array.isArray(result.imageUpdates)
      ? result.imageUpdates
      : [],
    generatedAt:
      result.generatedAt ?? new Date().toISOString(),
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

export function generateExploreNearYouFeed(
  onboarding: ExploreOnboardingData,
  homeCity?: string | null,
  homeCountry?: string | null,
  pendingPlaces: GeneratedPlace[] = [],
): Promise<GeneratedExploreFeed> {
  return requestExploreStage(
    onboarding,
    homeCity,
    homeCountry,
    'nearYou',
    pendingPlaces,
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

export function mergeGeneratedExploreFeeds(
  ...feeds: GeneratedExploreFeed[]
): GeneratedExploreFeed {
  const dailyRecs = new Map<string, GeneratedDailyRec>();
  const sections = new Map<string, GeneratedSection>();
  const imageUpdates = new Map<string, GeneratedPlace>();

  for (const feed of feeds) {
    for (const rec of feed.dailyRecs) {
      dailyRecs.set(rec.id, { ...rec });
    }

    for (const section of feed.sections) {
      sections.set(section.id, {
        ...section,
        places: section.places.map((place) => ({ ...place })),
      });
    }

    for (const update of feed.imageUpdates ?? []) {
      if (hasImage(update)) {
        imageUpdates.set(update.id, update);
      }
    }
  }

  // Apply pending image updates to Daily Recs.
  for (const [id, rec] of dailyRecs) {
    const update = imageUpdates.get(id);

    if (!update) continue;

    dailyRecs.set(id, {
      ...rec,
      imageUrl: update.imageUrl,
      photographer: update.photographer,
      photographerUrl: update.photographerUrl,
      photoUrl: update.photoUrl,
    });
  }

  // Apply pending image updates to section places.
  for (const [sectionId, section] of sections) {
    sections.set(sectionId, {
      ...section,
      places: section.places.map((place) => {
        const update = imageUpdates.get(place.id);

        if (!update) return place;

        return {
          ...place,
          imageUrl: update.imageUrl,
          photographer: update.photographer,
          photographerUrl: update.photographerUrl,
          photoUrl: update.photoUrl,
        };
      }),
    });
  }

  return {
    dailyRecs: [...dailyRecs.values()],
    sections: [...sections.values()],
    imageUpdates: [],
    generatedAt: new Date().toISOString(),
    complete: false,
  };
}

function toDailyRec(
  place: GeneratedPlace & {
    action?: string;
  },
): DailyRec {
  return {
    title: place.title,
    detail: place.detail,
    action: place.action ?? 'Start Planning',
    developer: place.developer,
    image: hasImage(place)
      ? { uri: place.imageUrl as string }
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
      flightTimeLabel: place.flightTimeLabel,
      stayLabel: place.stayLabel,
      highlights: place.highlights,
      imageUrl: hasImage(place)
        ? place.imageUrl ?? undefined
        : undefined,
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
  // Keep every locally defined section container, but clear
  // static sample places before generated content is inserted.
  const sections: ExploreSection[] =
    EXPLORE_SECTIONS[category].map((section) => ({
      ...section,
      category,
      places: [],
    }));

  for (const generatedSection of generatedSections) {
    if (generatedSection.category !== category) continue;

    const targetIndex = sections.findIndex(
      (section) => section.id === generatedSection.id,
    );

    if (targetIndex === -1) continue;

    sections[targetIndex] = {
      ...sections[targetIndex],
      title: generatedSection.title,
      subtitle: generatedSection.subtitle,
      refine: generatedSection.refine,
      places: generatedSection.places.map((place) =>
        toDailyRec(place),
      ),
    };
  }

  return sections;
}

export function mapGeneratedContent(
  generatedFeed: GeneratedExploreFeed,
): Partial<Record<Category, ExploreContent>> {
  const result: Partial<Record<Category, ExploreContent>> = {};

  for (const category of CATEGORIES) {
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

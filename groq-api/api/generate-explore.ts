
import type { VercelRequest, VercelResponse } from '@vercel/node';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const PIXABAY_API_URL = 'https://pixabay.com/api/';
const MODEL = 'openai/gpt-oss-120b';

const CATEGORIES = ['Travel', 'Food', 'Hang Out'] as const;

type Category = (typeof CATEGORIES)[number];
type Stage = 'initial' | 'nearYou' | 'additional';

type ExplorePlace = {
  id: string;
  title: string;
  detail: string;
  category: Category;
  location: string;
  description: string;
  why: string;
  bestTime: string;
  highlights: string[];
  flightTime?: string;
  stay?: string;
  flightTimeLabel?: string;
  stayLabel?: string;
  imageQuery?: string;
  action?: string;
  imageUrl?: string | null;
  photographer?: string | null;
  photographerUrl?: string | null;
  photoUrl?: string | null;
  developer?: string;
};

type ExploreSection = {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  refine: boolean;
  places: ExplorePlace[];
};

type ExploreFeed = {
  dailyRecs: ExplorePlace[];
  sections: ExploreSection[];
};

type ExploreRequest = {
  destinations: string[];
  travelScope: string[];
  travellerTypes: string[];
  homeCity: string | null;
  homeCountry: string | null;
  stage: Stage;
  pendingPlaces: ExplorePlace[];
};

type SectionDefinition = {
  id: string;
  category: Category;
  title: string;
  subtitle: string;
  refine: boolean;
};

type PixabayPhoto = {
  largeImageURL?: string;
  webformatURL?: string;
  pageURL?: string;
  user?: string;
  user_id?: number;
};

type PixabayImage = {
  imageUrl: string;
  photographer: string;
  photographerUrl: string;
  photoUrl: string;
};

type IpLocation = {
  homeCity: string | null;
  homeCountry: string | null;
};

type GroqResponse = {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
    code?: string;
    type?: string;
  };
};

/* -------------------------------------------------------------------------- */
/* SETTINGS                                                                   */
/* -------------------------------------------------------------------------- */

const MAX_RATE_LIMIT_RETRIES = 1;
const MAX_RATE_LIMIT_WAIT_MS = 8000;

const IMAGE_CACHE_TTL = 24 * 60 * 60 * 1000;
const EMPTY_CACHE_TTL = 15 * 60 * 1000;

const ALLOWED_SCOPES = ['Local', 'Domestic', 'International'];

const ALLOWED_TRAVELLER_TYPES = [
  'Frequent Traveler',
  'Local Discovery Demon',
  'Sight Seer',
  'Experience Seeker',
  'Food Lover',
  'Entertainment Driven',
];

/* -------------------------------------------------------------------------- */
/* SECTIONS                                                                   */
/* -------------------------------------------------------------------------- */

const SECTION_DEFINITIONS: SectionDefinition[] = [
  {
    id: 'travel-newly-discovered',
    category: 'Travel',
    title: 'Newly Discovered',
    subtitle: 'Discover somewhere unexpected.',
    refine: true,
  },
  {
    id: 'travel-near-you',
    category: 'Travel',
    title: 'Near You',
    subtitle: 'Places and experiences worth exploring nearby.',
    refine: false,
  },
  {
    id: 'travel-memorable-getaways',
    category: 'Travel',
    title: 'Memorable Getaways',
    subtitle: 'Adventures you simply cannot miss.',
    refine: false,
  },
  {
    id: 'food-just-opened',
    category: 'Food',
    title: 'Just Opened',
    subtitle: 'Discover somewhere new to eat.',
    refine: true,
  },
  {
    id: 'food-near-you',
    category: 'Food',
    title: 'Near You',
    subtitle: 'Food and drink worth discovering nearby.',
    refine: false,
  },
  {
    id: 'food-unforgettable-meals',
    category: 'Food',
    title: 'Unforgettable Meals',
    subtitle: 'Dining experiences worth remembering.',
    refine: false,
  },
  {
    id: 'hangout-just-opened',
    category: 'Hang Out',
    title: 'Just Opened',
    subtitle: 'Find a new place to spend your time.',
    refine: true,
  },
  {
    id: 'hangout-near-you',
    category: 'Hang Out',
    title: 'Near You',
    subtitle: 'Things to do around your area.',
    refine: false,
  },
  {
    id: 'hangout-relaxing-spaces',
    category: 'Hang Out',
    title: 'Relaxing Spaces',
    subtitle: 'Places to slow down and unwind.',
    refine: false,
  },
];

const INITIAL_SECTION_IDS = [
  'travel-newly-discovered',
  'food-just-opened',
  'hangout-just-opened',
];

const NEAR_YOU_SECTION_IDS = [
  'travel-near-you',
  'food-near-you',
  'hangout-near-you',
];

const ADDITIONAL_SECTION_IDS = [
  'travel-memorable-getaways',
  'food-unforgettable-meals',
  'hangout-relaxing-spaces',
];

function getStageSectionIds(stage: Stage): string[] {
  if (stage === 'initial') return INITIAL_SECTION_IDS;
  if (stage === 'nearYou') return NEAR_YOU_SECTION_IDS;
  return ADDITIONAL_SECTION_IDS;
}

/* -------------------------------------------------------------------------- */
/* DEV PICKS                                                                  */
/* -------------------------------------------------------------------------- */

const DEV_PICKS: Array<{
  id: string;
  category: Category;
  title: string;
  subtitle: string;
  places: ExplorePlace[];
}> = [
  {
    id: 'travel-dev-picks',
    category: 'Travel',
    title: 'Dev Picks',
    subtitle: 'Travel spots handpicked by the ROMR developers.',
    places: [
      {
        id: 'dev-pick-travel-louis',
        title: 'Japan',
        detail: 'A destination full of culture, food, and unforgettable places.',
        category: 'Travel',
        location: 'Japan',
        description: 'Explore Japan through its lively cities, historic neighbourhoods, temples, landscapes, and regional food.',
        why: 'A destination with an incredible range of experiences.',
        bestTime: 'Mar-May, Oct-Nov',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '1-2 weeks',
        stayLabel: 'Typical Stay',
        highlights: ['Tokyo city life', 'Traditional temples', 'Regional Japanese food'],
        imageQuery: 'Japan Tokyo traditional streets Mount Fuji',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-travel-tofi',
        title: 'Cancún, Mexico',
        detail: 'A coastal escape known for turquoise water and warm-weather adventures.',
        category: 'Travel',
        location: 'Cancún, Mexico',
        description: 'Discover Cancún beaches and the wider Riviera Maya.',
        why: 'A beach holiday with food, excursions, and outdoor activities.',
        bestTime: 'Dec-Apr',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '4-7 days',
        stayLabel: 'Typical Stay',
        highlights: ['Caribbean beaches', 'Riviera Maya', 'Mexican food'],
        imageQuery: 'Cancun Mexico turquoise Caribbean beach',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-travel-ren',
        title: 'Poznań, Poland',
        detail: 'A colourful Polish city with historic streets and a lively centre.',
        category: 'Travel',
        location: 'Poznań, Poland',
        description: 'Explore Poznań’s Old Market Square, cafés, architecture, and relaxed city atmosphere.',
        why: 'A city break beyond the most familiar tourist stops.',
        bestTime: 'May-Sep',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '2-4 days',
        stayLabel: 'Typical Stay',
        highlights: ['Old Market Square', 'Historic architecture', 'Local cafés'],
        imageQuery: 'Poznan Poland colorful Old Market Square',
        developer: 'Ren',
      },
    ],
  },
  {
    id: 'food-dev-picks',
    category: 'Food',
    title: 'Dev Picks',
    subtitle: 'Food spots and dishes handpicked by the ROMR developers.',
    places: [
      {
        id: 'dev-pick-food-louis',
        title: 'Tonkatsu Curry',
        detail: 'Japanese curry served with crispy breaded pork cutlet.',
        category: 'Food',
        location: 'Japan',
        description: 'Japanese curry sauce, rice, and a crisp panko-breaded pork cutlet.',
        why: 'A satisfying Japanese comfort-food classic.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: ['Crispy tonkatsu', 'Japanese curry', 'Steamed rice'],
        imageQuery: 'Japanese tonkatsu curry rice',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-food-tofi',
        title: 'Dubai Time Out Market',
        detail: 'A food hall bringing a range of dining experiences together.',
        category: 'Food',
        location: 'Dubai, United Arab Emirates',
        description: 'A collection of food and drink concepts in one lively dining destination.',
        why: 'Sample different dishes and discover several food options in one visit.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: ['Multiple food concepts', 'Shared dining', 'Varied menus'],
        imageQuery: 'Time Out Market Dubai food hall',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-food-ren',
        title: 'Mang Inasal',
        detail: 'A Filipino favourite known for grilled chicken and hearty meals.',
        category: 'Food',
        location: 'Philippines',
        description: 'A Filipino restaurant chain known for grilled chicken inasal and rice meals.',
        why: 'A popular Filipino casual-dining experience.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: ['Chicken inasal', 'Garlic rice', 'Filipino comfort food'],
        imageQuery: 'Mang Inasal Philippines chicken inasal',
        developer: 'Ren',
      },
    ],
  },
  {
    id: 'hangout-dev-picks',
    category: 'Hang Out',
    title: 'Dev Picks',
    subtitle: 'Places to explore and hang out, picked by the ROMR developers.',
    places: [
      {
        id: 'dev-pick-hangout-louis',
        title: 'Hasumi Tokyo',
        detail: 'A Tokyo pick for discovering a distinctive local spot.',
        category: 'Hang Out',
        location: 'Tokyo, Japan',
        description: 'Discover Hasumi in Tokyo as a local stop while exploring the city. Check current venue details before visiting.',
        why: 'A developer-selected Tokyo spot.',
        bestTime: 'Check venue hours before visiting',
        flightTime: 'Varies',
        flightTimeLabel: 'Recommended duration',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: ['Tokyo neighbourhood discovery', 'Local experience'],
        imageQuery: 'Hasumi Tokyo Japan restaurant',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-hangout-tofi',
        title: 'Blue Lagoon',
        detail: 'A geothermal spa surrounded by Iceland’s volcanic landscape.',
        category: 'Hang Out',
        location: 'Grindavík, Iceland',
        description: 'A geothermal bathing destination known for mineral-rich waters and lava-field surroundings.',
        why: 'A memorable way to experience Iceland’s geothermal landscape.',
        bestTime: 'Year-round; book ahead',
        flightTime: '2-3 hrs',
        flightTimeLabel: 'Recommended duration',
        stay: 'Varies by experience',
        stayLabel: 'Average cost',
        highlights: ['Geothermal waters', 'Lava-field scenery', 'Relaxation'],
        imageQuery: 'Blue Lagoon Iceland geothermal spa',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-hangout-ren',
        title: 'Praia do Flamengo',
        detail: 'A waterfront stretch in Rio with views across Guanabara Bay.',
        category: 'Hang Out',
        location: 'Rio de Janeiro, Brazil',
        description: 'A scenic waterfront beside Flamengo Park with views toward Sugarloaf Mountain.',
        why: 'A relaxed outdoor stop for enjoying Rio’s waterfront.',
        bestTime: 'Morning or late afternoon',
        flightTime: '1-2 hrs',
        flightTimeLabel: 'Recommended duration',
        stay: 'Free',
        stayLabel: 'Average cost',
        highlights: ['Guanabara Bay views', 'Flamengo Park', 'Outdoor scenery'],
        imageQuery: 'Praia do Flamengo Rio de Janeiro',
        developer: 'Ren',
      },
    ],
  },
];

function createDevPickSections(): ExploreSection[] {
  return DEV_PICKS.map((section) => ({
    id: section.id,
    title: section.title,
    subtitle: section.subtitle,
    category: section.category,
    refine: false,
    places: section.places.map((place) => ({
      ...place,
      highlights: [...place.highlights],
    })),
  }));
}

/* -------------------------------------------------------------------------- */
/* GENERAL HELPERS                                                            */
/* -------------------------------------------------------------------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeList(value: unknown): string[] {
  if (typeof value === 'string') {
    return value.trim() ? [value.trim()] : [];
  }

  if (!Array.isArray(value)) return [];

  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeDestinations(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid destinations.');
  }

  return value
    .map((item) => {
      if (typeof item === 'string') return item.trim();

      if (isRecord(item) && typeof item.name === 'string') {
        return item.name.trim();
      }

      throw new Error('Invalid destination format.');
    })
    .filter(Boolean);
}

function getHeaderValue(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) return '';

  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

function getVercelIpLocation(req: VercelRequest): IpLocation {
  const city = getHeaderValue(req.headers['x-vercel-ip-city']);
  const country = getHeaderValue(req.headers['x-vercel-ip-country']);
  const region = getHeaderValue(req.headers['x-vercel-ip-country-region']);

  return {
    homeCity: city || region || null,
    homeCountry: country || null,
  };
}

/* -------------------------------------------------------------------------- */
/* PLACE NORMALIZATION                                                        */
/* -------------------------------------------------------------------------- */

function getCategoryLabels(category: Category) {
  if (category === 'Food') {
    return { second: 'Wait time', third: 'Average cost' };
  }

  if (category === 'Hang Out') {
    return { second: 'Recommended duration', third: 'Average cost' };
  }

  return { second: 'Est. Flight time', third: 'Typical Stay' };
}

function getPlaceValidationError(value: unknown): string | null {
  if (!isRecord(value)) {
    return 'The recommendation was not a JSON object.';
  }

  for (const field of ['title', 'location', 'description', 'why', 'bestTime']) {
    if (typeof value[field] !== 'string' || !value[field].trim()) {
      return `Missing or empty required field "${field}".`;
    }
  }

  if (!Array.isArray(value.highlights)) {
    return 'The "highlights" field was not an array.';
  }

  const highlights = value.highlights.filter(
    (item) => typeof item === 'string' && !!item.trim(),
  );

  if (highlights.length < 2) {
    return 'The recommendation must contain at least two valid highlights.';
  }

  return null;
}

function normalizePlace(
  value: unknown,
  category: Category,
  index: number,
): ExplorePlace | null {
  if (!isRecord(value) || getPlaceValidationError(value)) return null;

  const title = (value.title as string).trim();
  const location = (value.location as string).trim();
  const description = (value.description as string).trim();
  const why = (value.why as string).trim();
  const bestTime = (value.bestTime as string).trim();

  const detail =
    typeof value.detail === 'string' && value.detail.trim()
      ? value.detail.trim()
      : description;

  const suppliedImageQuery =
    typeof value.imageQuery === 'string'
      ? value.imageQuery.trim()
      : typeof value.image_query === 'string'
        ? value.image_query.trim()
        : '';

  const labels = getCategoryLabels(category);

  const highlights = (value.highlights as unknown[])
    .filter(
      (item): item is string =>
        typeof item === 'string' && !!item.trim(),
    )
    .map((item) => item.trim())
    .slice(0, 5);

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return {
    id:
      typeof value.id === 'string' && value.id.trim()
        ? value.id.trim()
        : `${category.toLowerCase().replace(/\s+/g, '-')}-${index}-${slug}`,
    title,
    detail,
    category,
    location,
    description,
    why,
    bestTime,
    highlights,
    imageQuery: suppliedImageQuery || `${title} ${location}`,
    flightTime:
      typeof value.flightTime === 'string' ? value.flightTime.trim() : '',
    stay: typeof value.stay === 'string' ? value.stay.trim() : '',
    flightTimeLabel:
      typeof value.flightTimeLabel === 'string' && value.flightTimeLabel.trim()
        ? value.flightTimeLabel.trim()
        : labels.second,
    stayLabel:
      typeof value.stayLabel === 'string' && value.stayLabel.trim()
        ? value.stayLabel.trim()
        : labels.third,
    action:
      typeof value.action === 'string' ? value.action.trim() : undefined,
    developer:
      typeof value.developer === 'string'
        ? value.developer.trim()
        : undefined,
    imageUrl: null,
    photographer: null,
    photographerUrl: null,
    photoUrl: null,
  };
}

/**
 * Groq sometimes returns a real place but omits one of its descriptive
 * fields or returns an incomplete highlights array.
 *
 * This helper is intentionally used ONLY for generated section places.
 * It does not change Daily Recs or the existing Near You generation path.
 *
 * A real title and location are still mandatory. We never manufacture
 * a replacement place when those identifying fields are missing.
 */
function normalizeSectionPlace(
  value: unknown,
  category: Category,
  index: number,
): ExplorePlace | null {
  if (!isRecord(value)) return null;

  const title =
    typeof value.title === 'string' ? value.title.trim() : '';

  const location =
    typeof value.location === 'string' ? value.location.trim() : '';

  if (!title || !location) {
    console.warn('[Explore] Section place is missing its title or location:', {
      index: index + 1,
      hasTitle: !!title,
      hasLocation: !!location,
    });

    return null;
  }

  const description =
    typeof value.description === 'string' && value.description.trim()
      ? value.description.trim()
      : `${title} is a place to discover in ${location}.`;

  const why =
    typeof value.why === 'string' && value.why.trim()
      ? value.why.trim()
      : `A place worth considering when exploring ${location}.`;

  const bestTime =
    typeof value.bestTime === 'string' && value.bestTime.trim()
      ? value.bestTime.trim()
      : 'Check local conditions and availability before visiting.';

  const rawHighlights = Array.isArray(value.highlights)
    ? value.highlights
        .filter(
          (item): item is string =>
            typeof item === 'string' && !!item.trim(),
        )
        .map((item) => item.trim())
    : [];

  const highlights = [...rawHighlights];

  if (highlights.length === 0) {
    highlights.push(
      `Discover ${title}`,
      `Explore the surrounding area of ${location}`,
    );
  } else if (highlights.length === 1) {
    highlights.push(`Explore more of ${location}`);
  }

  const repairedValue: Record<string, unknown> = {
    ...value,
    title,
    location,
    description,
    why,
    bestTime,
    detail:
      typeof value.detail === 'string' && value.detail.trim()
        ? value.detail.trim()
        : description,
    highlights,
  };

  const normalized = normalizePlace(repairedValue, category, index);

  if (!normalized) {
    console.warn('[Explore] Could not normalize section place:', {
      title,
      location,
      validationError: getPlaceValidationError(repairedValue),
    });
  }

  return normalized;
}

/* -------------------------------------------------------------------------- */
/* REQUEST VALIDATION                                                         */
/* -------------------------------------------------------------------------- */

function validateRequest(
  value: unknown,
  ipLocation: IpLocation,
): ExploreRequest {
  if (!isRecord(value)) {
    throw new Error('Invalid onboarding preferences.');
  }

  const onboarding = isRecord(value.onboarding) ? value.onboarding : value;

  const destinations = normalizeDestinations(onboarding.destinations);
  const travelScope = normalizeList(onboarding.travelScope);
  const travellerTypes = normalizeList(onboarding.travellerTypes);

  if (
    destinations.length > 5 ||
    destinations.some((item) => item.length > 120)
  ) {
    throw new Error('Invalid destinations.');
  }

  if (
    travelScope.length === 0 ||
    !travelScope.every((item) => ALLOWED_SCOPES.includes(item))
  ) {
    throw new Error('Invalid travel preferences.');
  }

  if (
    !travellerTypes.every((item) => ALLOWED_TRAVELLER_TYPES.includes(item))
  ) {
    throw new Error('Invalid traveller types.');
  }

  const suppliedHomeCity =
    typeof value.homeCity === 'string'
      ? value.homeCity.trim()
      : typeof onboarding.homeCity === 'string'
        ? onboarding.homeCity.trim()
        : '';

  const suppliedHomeCountry =
    typeof value.homeCountry === 'string'
      ? value.homeCountry.trim()
      : typeof onboarding.homeCountry === 'string'
        ? onboarding.homeCountry.trim()
        : '';

  const homeCity = suppliedHomeCity || ipLocation.homeCity || '';
  const homeCountry = suppliedHomeCountry || ipLocation.homeCountry || '';

  if (homeCity.length > 120 || homeCountry.length > 120) {
    throw new Error('Invalid home location.');
  }

  const stage = value.stage;

  if (stage !== 'initial' && stage !== 'nearYou' && stage !== 'additional') {
    throw new Error('Invalid generation stage.');
  }

  const rawPendingPlaces = Array.isArray(value.pendingPlaces)
    ? value.pendingPlaces
    : [];

  if (stage !== 'nearYou' && rawPendingPlaces.length > 0) {
    throw new Error(
      'Pending image places are only accepted during the Near You stage.',
    );
  }

  if (rawPendingPlaces.length > 7) {
    throw new Error('The Near You stage accepts a maximum of 7 pending image places.');
  }

  const pendingPlaces: ExplorePlace[] = rawPendingPlaces.map(
    (rawPlace, index) => {
      if (
        !isRecord(rawPlace) ||
        typeof rawPlace.category !== 'string' ||
        !CATEGORIES.includes(rawPlace.category as Category)
      ) {
        throw new Error(`Pending image place ${index + 1} has an invalid category.`);
      }

      if (typeof rawPlace.id !== 'string' || !rawPlace.id.trim()) {
        throw new Error(`Pending image place ${index + 1} is missing its ID.`);
      }

      const place = normalizePlace(
        rawPlace,
        rawPlace.category as Category,
        index,
      );

      if (!place) {
        throw new Error(`Pending image place ${index + 1} is invalid.`);
      }

      place.id = rawPlace.id.trim();
      place.imageUrl = null;
      place.photographer = null;
      place.photographerUrl = null;
      place.photoUrl = null;

      return place;
    },
  );

  if (stage === 'nearYou' && !homeCity && !homeCountry) {
    throw new Error(
      'We could not determine your approximate location. Please enable location access or try again from a network where location information is available.',
    );
  }

  return {
    destinations,
    travelScope,
    travellerTypes,
    homeCity: homeCity || null,
    homeCountry: homeCountry || null,
    stage,
    pendingPlaces,
  };
}

/* -------------------------------------------------------------------------- */
/* COMPACT GROQ PROMPT                                                        */
/* -------------------------------------------------------------------------- */

function getSystemPrompt(stage: Stage): string {
  const ids = getStageSectionIds(stage);

  const sections = SECTION_DEFINITIONS
    .filter((section) => ids.includes(section.id))
    .map(
      (section) =>
        `{"id":"${section.id}","title":"${section.title}","category":"${section.category}","places":[EXACTLY 3 places]}`,
    )
    .join('\n');

  const dailyInstruction =
    stage === 'initial'
      ? `dailyRecs: EXACTLY 15 places, in this category order: 5 Travel, 5 Food, 5 Hang Out. Every one must have action "Start Planning".`
      : `dailyRecs: an empty array.`;

  const locationInstruction =
    stage === 'nearYou'
      ? `LOCAL REQUIREMENT: Recommend places genuinely near the supplied home city/region/country. Prioritize the supplied city. Do not recommend another country or pretend distant places are nearby.`
      : '';

  return `
You are ROMR, a travel, food and local discovery recommendation engine.

Return ONE valid JSON object. No Markdown, no commentary.

The object must contain exactly:
{"dailyRecs":[],"sections":[]}

${dailyInstruction}

Generate exactly these sections, each with EXACTLY 3 complete and different places:
${sections}

${locationInstruction}

Use the supplied preferences and real, recognizable places, attractions, dishes, venues and activities. Do not invent businesses or attractions. Do not invent addresses, opening hours, ratings, live availability or current schedules.

Every place must be a JSON object with:
- id: short unique string
- title: real name
- location: city and country, or most specific known location
- description: concise factual description
- why: concise reason to visit
- bestTime: useful season, time or visiting period
- highlights: array of at least 2 short factual highlights
- imageQuery: specific image search phrase naming the actual subject and location
- detail: one concise sentence
- flightTime: short estimate or "Varies"
- stay: short estimate or "Varies"

For Travel, flightTime is an estimated flight time and stay is a typical stay.
For Food, flightTime is wait time and stay is average cost.
For Hang Out, flightTime is recommended duration and stay is average cost.

Keep every value concise. Do not omit fields. Do not use empty strings or null for required fields. Do not return empty array entries. Do not duplicate places.

Return exactly the requested section IDs. Do not add other sections.
`;
}

/* -------------------------------------------------------------------------- */
/* FEED PARSING                                                               */
/* -------------------------------------------------------------------------- */

function parseFeed(content: string, stage: Stage): ExploreFeed {
  const cleaned = content
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  let parsed: unknown;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    console.error('[Explore] Invalid Groq JSON:', cleaned.slice(0, 5000));
    throw new Error('The AI returned invalid or incomplete JSON.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Groq returned an unexpected Explore response.');
  }

  if (!Array.isArray(parsed.sections)) {
    throw new Error('The AI response is missing its sections array.');
  }

  const rawDaily = Array.isArray(parsed.dailyRecs) ? parsed.dailyRecs : [];
  const rawSections = parsed.sections;

  const dailyRecs: ExplorePlace[] = [];

  // Daily Recs parsing is intentionally unchanged.
  if (stage === 'initial') {
    if (rawDaily.length < 15) {
      throw new Error(
        `Daily Recs incomplete: expected 15 but received ${rawDaily.length}.`,
      );
    }

    const categories: Category[] = [
      ...Array<Category>(5).fill('Travel'),
      ...Array<Category>(5).fill('Food'),
      ...Array<Category>(5).fill('Hang Out'),
    ];

    for (let i = 0; i < 15; i += 1) {
      const place = normalizePlace(rawDaily[i], categories[i], i);

      if (!place) {
        throw new Error(
          `Daily Rec ${i + 1} is incomplete or invalid. Please try again.`,
        );
      }

      place.action = 'Start Planning';
      dailyRecs.push(place);
    }
  }

  const expectedIds = getStageSectionIds(stage);
  const sections: ExploreSection[] = [];

  for (const id of expectedIds) {
    const definition = SECTION_DEFINITIONS.find((item) => item.id === id);

    if (!definition) {
      throw new Error(`Missing section definition: ${id}`);
    }

    const matches = rawSections.filter(
      (section) => isRecord(section) && section.id === id,
    );

    if (matches.length !== 1) {
      throw new Error(
        `The AI returned ${matches.length} copies of section "${definition.title}". Expected exactly one.`,
      );
    }

    const rawSection = matches[0];

    if (!isRecord(rawSection) || !Array.isArray(rawSection.places)) {
      throw new Error(`Section "${definition.title}" has no valid places array.`);
    }

    if (rawSection.places.length < 3) {
      throw new Error(
        `Section "${definition.title}" is incomplete: expected 3 places but received ${rawSection.places.length}.`,
      );
    }

    const places: ExplorePlace[] = [];

    // Keep exactly three places. Extra model output is ignored.
    for (let i = 0; i < 3; i += 1) {
      // Section-specific normalization repairs missing descriptive fields
      // without changing the Daily Recs or pending Near You validation.
      const place = normalizeSectionPlace(
        rawSection.places[i],
        definition.category,
        i,
      );

      if (!place) {
        throw new Error(
          `Section "${definition.title}" contains a place without a valid title or location at position ${i + 1}.`,
        );
      }

      places.push(place);
    }

    sections.push({
      id: definition.id,
      title: definition.title,
      subtitle: definition.subtitle,
      category: definition.category,
      refine: definition.refine,
      places,
    });
  }

  // Dev Picks are never generated by Groq. The backend always adds them.
  if (stage === 'additional') {
    sections.push(...createDevPickSections());
  }

  return { dailyRecs, sections };
}

/* -------------------------------------------------------------------------- */
/* FINAL VALIDATION                                                           */
/* -------------------------------------------------------------------------- */

function validateGeneratedFeed(feed: ExploreFeed, stage: Stage): void {
  const expectedIds = getStageSectionIds(stage);
  const expectedDailyCount = stage === 'initial' ? 15 : 0;
  const expectedSectionCount =
    expectedIds.length + (stage === 'additional' ? 3 : 0);

  if (feed.dailyRecs.length !== expectedDailyCount) {
    throw new Error(
      `${stage} must contain ${expectedDailyCount} Daily Recs; received ${feed.dailyRecs.length}.`,
    );
  }

  if (stage === 'initial') {
    const categories: Category[] = [
      ...Array<Category>(5).fill('Travel'),
      ...Array<Category>(5).fill('Food'),
      ...Array<Category>(5).fill('Hang Out'),
    ];

    feed.dailyRecs.forEach((place, index) => {
      if (place.category !== categories[index]) {
        throw new Error(`Daily Rec ${index + 1} has an incorrect category.`);
      }

      if (place.action !== 'Start Planning') {
        throw new Error(`Daily Rec ${index + 1} is missing its action.`);
      }
    });
  }

  if (feed.sections.length !== expectedSectionCount) {
    throw new Error(
      `${stage} must contain ${expectedSectionCount} sections; received ${feed.sections.length}.`,
    );
  }

  for (const id of expectedIds) {
    const section = feed.sections.find((item) => item.id === id);

    if (!section || section.places.length !== 3) {
      throw new Error(`Section "${id}" must contain exactly 3 places.`);
    }
  }

  if (stage === 'additional') {
    for (const pick of DEV_PICKS) {
      const section = feed.sections.find((item) => item.id === pick.id);

      if (!section || section.places.length !== 3) {
        throw new Error(`Dev Picks section "${pick.id}" is missing or incomplete.`);
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/* GROQ RATE LIMIT HANDLING                                                   */
/* -------------------------------------------------------------------------- */

function getRetryDelayMs(message: string): number | null {
  const match = message.match(/try again in\s+([\d.]+)\s*s/i);

  if (!match) return null;

  const seconds = Number(match[1]);

  if (!Number.isFinite(seconds) || seconds <= 0) return null;

  return Math.ceil(seconds * 1000) + 500;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/*
 * The model occasionally answers with a short or malformed batch (e.g. 13
 * Daily Recs instead of 15). That's random, so a fresh attempt usually fixes
 * it: try up to 3 times before giving up. Only that case is retried; API
 * errors and rate limits still stop straight away, so tokens aren't burned.
 * Still ONE Groq request per attempt, never split.
 */
const MAX_GROQ_ATTEMPTS = 3;
const INCOMPLETE_FEED = 'IncompleteFeedError';

async function requestGroqFeed(
  apiKey: string,
  preferences: ExploreRequest,
): Promise<ExploreFeed> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await requestGroqFeedOnce(apiKey, preferences);
    } catch (error) {
      const incomplete = error instanceof Error && error.name === INCOMPLETE_FEED;

      if (!incomplete || attempt >= MAX_GROQ_ATTEMPTS) throw error;

      console.warn(`[Explore] Incomplete feed on attempt ${attempt}/${MAX_GROQ_ATTEMPTS}, retrying:`, {
        stage: preferences.stage,
        reason: error.message,
      });
    }
  }
}

async function requestGroqFeedOnce(
  apiKey: string,
  preferences: ExploreRequest,
): Promise<ExploreFeed> {
  const stage = preferences.stage;

  const userMessage = {
    onboardingPreferences: {
      destinations: preferences.destinations,
      travelScope: preferences.travelScope,
      travellerTypes: preferences.travellerTypes,
      homeCity: preferences.homeCity,
      homeCountry: preferences.homeCountry,
    },
    instruction:
      stage === 'initial'
        ? 'Generate the complete initial feed: exactly 15 Daily Recs in the required category order and exactly three initial sections with three places each.'
        : stage === 'nearYou'
          ? 'Generate the three Near You sections with exactly three genuinely local places each. Return an empty dailyRecs array.'
          : 'Generate the three additional sections with exactly three places each. Return an empty dailyRecs array. The backend will append the three Dev Picks sections.',
  };

  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
    console.log('[Explore] Sending Groq request:', {
      stage,
      attempt: attempt + 1,
      maxAttempts: MAX_RATE_LIMIT_RETRIES + 1,
    });

    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: 'system',
            content: getSystemPrompt(stage),
          },
          {
            role: 'user',
            content: JSON.stringify(userMessage),
          },
        ],
        response_format: { type: 'json_object' },
        include_reasoning: false,
        reasoning_effort: 'low',
        max_completion_tokens: stage === 'initial' ? 9000 : 4500,
        temperature: 0.2,
      }),
    });

    const responseText = await response.text();

    let result: GroqResponse;

    try {
      result = JSON.parse(responseText) as GroqResponse;
    } catch {
      console.error('[Explore] Groq returned a non-JSON API response:', responseText);
      throw new Error('Groq returned an invalid API response.');
    }

    if (!response.ok) {
      const message =
        result.error?.message ?? `Groq request failed (${response.status}).`;

      console.error('[Explore] Groq API error:', {
        stage,
        status: response.status,
        message,
      });

      if (response.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
        const retryDelay = getRetryDelayMs(message);

        if (retryDelay !== null && retryDelay <= MAX_RATE_LIMIT_WAIT_MS) {
          console.warn('[Explore] Rate limited. Waiting before one retry:', {
            stage,
            waitMs: retryDelay,
          });

          await sleep(retryDelay);
          continue;
        }
      }

      if (response.status === 429) {
        throw new Error(
          'Groq rate limit reached. ROMR stopped instead of repeatedly retrying and consuming more tokens. Please wait before generating this section again.',
        );
      }

      throw new Error(message);
    }

    const choice = result.choices?.[0];
    const content = choice?.message?.content;

    console.log('[Explore] Groq response:', {
      stage,
      finishReason: choice?.finish_reason,
      contentLength: content?.length ?? 0,
    });

    if (!content?.trim()) {
      throw new Error('Groq returned an empty Explore feed.');
    }

    if (choice?.finish_reason === 'length') {
      throw new Error(
        'Groq reached its output limit. The response was incomplete; no partial feed was returned.',
      );
    }

    let feed: ExploreFeed;

    try {
      feed = parseFeed(content, stage);
      validateGeneratedFeed(feed, stage);
    } catch (error) {
      // Groq answered, but not with a complete feed: worth another attempt.
      const incomplete = new Error(error instanceof Error ? error.message : String(error));
      incomplete.name = INCOMPLETE_FEED;
      throw incomplete;
    }

    console.log('[Explore] Exact-count validation passed:', {
      stage,
      dailyRecs: feed.dailyRecs.length,
      sections: feed.sections.map((section) => ({
        id: section.id,
        count: section.places.length,
      })),
    });

    return feed;
  }

  throw new Error('Groq could not generate the Explore feed.');
}

/* -------------------------------------------------------------------------- */
/* PIXABAY                                                                    */
/* -------------------------------------------------------------------------- */

const imageCache = new Map<
  string,
  { image: PixabayImage | null; expiresAt: number }
>();

function normalizeImageQuery(value: string): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, 100);
}

function getCachedImage(query: string): PixabayImage | null | undefined {
  const cached = imageCache.get(query);

  if (!cached) return undefined;

  if (cached.expiresAt <= Date.now()) {
    imageCache.delete(query);
    return undefined;
  }

  return cached.image;
}

function cacheImage(query: string, image: PixabayImage | null): void {
  imageCache.set(query, {
    image,
    expiresAt: Date.now() + (image ? IMAGE_CACHE_TTL : EMPTY_CACHE_TTL),
  });
}

async function searchPixabay(query: string): Promise<PixabayImage | null> {
  const normalized = normalizeImageQuery(query);

  if (!normalized) return null;

  const cached = getCachedImage(normalized);
  if (cached !== undefined) return cached;

  const apiKey = process.env.PIXABAY_API_KEY;

  if (!apiKey) {
    throw new Error('PIXABAY_API_KEY is not configured.');
  }

  const url = new URL(PIXABAY_API_URL);
  url.searchParams.set('key', apiKey);
  url.searchParams.set('q', normalized);
  url.searchParams.set('image_type', 'photo');
  url.searchParams.set('orientation', 'horizontal');
  url.searchParams.set('safesearch', 'true');
  url.searchParams.set('per_page', '5');
  url.searchParams.set('min_width', '640');

  const response = await fetch(url.toString());

  if (!response.ok) {
    const errorText = await response.text();

    console.error('[Explore] Pixabay error:', response.status, errorText);

    if (response.status === 429) {
      throw new Error('PIXABAY_RATE_LIMITED');
    }

    throw new Error(`Pixabay image search failed (${response.status}).`);
  }

  const data = (await response.json()) as { hits?: PixabayPhoto[] };

  const photo = data.hits?.find(
    (hit) => !!(hit.largeImageURL ?? hit.webformatURL),
  );

  const imageUrl = photo?.largeImageURL ?? photo?.webformatURL;

  if (!photo || !imageUrl) {
    cacheImage(normalized, null);
    return null;
  }

  const username = photo.user;
  const userId = photo.user_id;

  const photographerUrl =
    username && typeof userId === 'number'
      ? `https://pixabay.com/users/${encodeURIComponent(username)}-${userId}/`
      : 'https://pixabay.com/';

  const image: PixabayImage = {
    imageUrl,
    photographer: username ?? 'Pixabay contributor',
    photographerUrl,
    photoUrl: photo.pageURL ?? 'https://pixabay.com/',
  };

  cacheImage(normalized, image);
  return image;
}

function getPlaceImageQuery(place: ExplorePlace): string {
  return normalizeImageQuery(place.imageQuery || `${place.title} ${place.location}`);
}

function applyImageToPlace(place: ExplorePlace, image: PixabayImage): void {
  place.imageUrl = image.imageUrl;
  place.photographer = image.photographer;
  place.photographerUrl = image.photographerUrl;
  place.photoUrl = image.photoUrl;
}

async function attachImages(
  places: ExplorePlace[],
  maxNewSearches: number,
): Promise<void> {
  if (places.length === 0) return;

  const grouped = new Map<string, { query: string; places: ExplorePlace[] }>();

  for (const place of places) {
    const query = getPlaceImageQuery(place);
    if (!query) continue;

    const key = query.toLowerCase();
    const existing = grouped.get(key);

    if (existing) {
      existing.places.push(place);
    } else {
      grouped.set(key, { query, places: [place] });
    }
  }

  const jobs: Array<{
    query: string;
    places: ExplorePlace[];
  }> = [];

  let cacheHits = 0;

  for (const group of grouped.values()) {
    const cached = getCachedImage(group.query);

    if (cached === undefined) {
      jobs.push(group);
      continue;
    }

    if (cached) {
      cacheHits += 1;

      for (const place of group.places) {
        applyImageToPlace(place, cached);
      }
    }
  }

  const selectedJobs = jobs.slice(0, Math.max(0, maxNewSearches));

  let nextJob = 0;
  let rateLimited = false;
  let successfulSearches = 0;

  const worker = async (): Promise<void> => {
    while (!rateLimited) {
      const index = nextJob++;
      if (index >= selectedJobs.length) return;

      const job = selectedJobs[index];

      try {
        const image = await searchPixabay(job.query);

        if (!image) {
          console.warn('[Explore] No Pixabay image found:', job.query);
          continue;
        }

        successfulSearches += 1;

        for (const place of job.places) {
          applyImageToPlace(place, image);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);

        if (message === 'PIXABAY_RATE_LIMITED') {
          rateLimited = true;
          console.warn('[Explore] Pixabay rate limit reached. Stopping image searches.');
          return;
        }

        console.error('[Explore] Image search failed:', {
          query: job.query,
          error: message,
        });
      }
    }
  };

  await Promise.all(
    Array.from(
      { length: Math.min(2, selectedJobs.length) },
      () => worker(),
    ),
  );

  const missing = places.filter(
    (place) => !place.imageUrl || !place.imageUrl.trim(),
  );

  console.log('[Explore] Image attachment summary:', {
    totalPlaces: places.length,
    uniqueQueries: grouped.size,
    cacheHits,
    newSearches: selectedJobs.length,
    successfulSearches,
    rateLimited,
    missingImages: missing.length,
  });
}

/* -------------------------------------------------------------------------- */
/* API HANDLER                                                                */
/* -------------------------------------------------------------------------- */

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const ipLocation = getVercelIpLocation(req);
    const preferences = validateRequest(req.body, ipLocation);

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: 'Groq API key is not configured.',
      });
    }

    if (!process.env.PIXABAY_API_KEY) {
      return res.status(500).json({
        error: 'Pixabay API key is not configured.',
      });
    }

    const body = isRecord(req.body) ? req.body : {};
    const onboarding = isRecord(body.onboarding) ? body.onboarding : body;

    const requestHasLocation =
      (typeof body.homeCity === 'string' && !!body.homeCity.trim()) ||
      (typeof body.homeCountry === 'string' && !!body.homeCountry.trim()) ||
      (typeof onboarding.homeCity === 'string' && !!onboarding.homeCity.trim()) ||
      (typeof onboarding.homeCountry === 'string' && !!onboarding.homeCountry.trim());

    const ipHasLocation = !!ipLocation.homeCity || !!ipLocation.homeCountry;

    console.log('ROMR: starting Explore generation', {
      stage: preferences.stage,
      homeCity: preferences.homeCity,
      homeCountry: preferences.homeCountry,
      locationSource: requestHasLocation
        ? 'request'
        : ipHasLocation
          ? 'vercel-ip'
          : 'unavailable',
      destinations: preferences.destinations,
      travelScope: preferences.travelScope,
      travellerTypes: preferences.travellerTypes,
      pendingPlaces: preferences.pendingPlaces.length,
    });

    const feed = await requestGroqFeed(apiKey, preferences);

    validateGeneratedFeed(feed, preferences.stage);

    const generatedPlaces = [
      ...feed.dailyRecs,
      ...feed.sections.flatMap((section) => section.places),
    ];

    let imageUpdates: ExplorePlace[] = [];

    if (preferences.stage === 'initial') {
      // 15 Daily Recs + 9 section places.
      await attachImages(generatedPlaces, 17);
    } else if (preferences.stage === 'nearYou') {
      // Pending image updates + 9 newly generated places.
      await attachImages(
        [...preferences.pendingPlaces, ...generatedPlaces],
        16,
      );

      imageUpdates = preferences.pendingPlaces
        .filter((place) => !!place.imageUrl?.trim())
        .map((place) => ({ ...place }));
    } else {
      // 9 generated places + 9 Dev Picks.
      // Dev Picks are already inside generatedPlaces.
      await attachImages(generatedPlaces, 18);
    }

    validateGeneratedFeed(feed, preferences.stage);

    const allPlaces = [
      ...feed.dailyRecs,
      ...feed.sections.flatMap((section) => section.places),
    ];

    const imagesAttached = allPlaces.filter(
      (place) => !!place.imageUrl?.trim(),
    ).length;

    console.log('ROMR: Explore stage completed', {
      stage: preferences.stage,
      dailyRecs: feed.dailyRecs.length,
      sections: feed.sections.map((section) => ({
        id: section.id,
        places: section.places.length,
      })),
      totalPlaces: allPlaces.length,
      imagesAttached,
      missingImages: allPlaces.length - imagesAttached,
      pendingImageUpdates: imageUpdates.length,
    });

    return res.status(200).json({
      feed,
      imageUpdates,
      stage: preferences.stage,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Explore] Generation error:', error);

    const message =
      error instanceof Error
        ? error.message
        : 'Something went wrong generating Explore.';

    if (
      message.toLowerCase().includes('approximate location') ||
      message.toLowerCase().includes('home location could not be determined')
    ) {
      return res.status(422).json({ error: message });
    }

    if (message.toLowerCase().includes('rate limit')) {
      return res.status(429).json({
        error: message,
        retryable: true,
      });
    }

    return res.status(500).json({ error: message });
  }
}

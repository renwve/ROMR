
import type { VercelRequest, VercelResponse } from '@vercel/node';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const PIXABAY_API_URL = 'https://pixabay.com/api/';
const MODEL = 'openai/gpt-oss-120b';

const CATEGORIES = ['Travel', 'Food', 'Hang Out'] as const;

type Category = (typeof CATEGORIES)[number];
type Stage = 'initial' | 'nearYou' | 'additional';

type ExploreRequest = {
  destinations: string[];
  travelScope: string[];
  travellerTypes: string[];
  homeCity: string | null;
  homeCountry: string | null;
  stage: Stage;
  pendingPlaces: ExplorePlace[];
};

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

type SectionDefinition = {
  id: string;
  category: Category;
  title: string;
  subtitle: string;
  refine: boolean;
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
  };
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

/* -------------------------------------------------------------------------- */
/* GENERATION SETTINGS                                                        */
/* -------------------------------------------------------------------------- */

const MAX_GENERATION_ATTEMPTS = 3;

/* -------------------------------------------------------------------------- */
/* SECTION DEFINITIONS                                                        */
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

const ALLOWED_SCOPES = ['Local', 'Domestic', 'International'];

const ALLOWED_TRAVELLER_TYPES = [
  'Frequent Traveler',
  'Local Discovery Demon',
  'Sight Seer',
  'Experience Seeker',
  'Food Lover',
  'Entertainment Driven',
];

const IMAGE_CACHE_TTL = 24 * 60 * 60 * 1000;
const EMPTY_CACHE_TTL = 15 * 60 * 1000;

const imageCache = new Map<
  string,
  {
    image: PixabayImage | null;
    expiresAt: number;
  }
>();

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
        description:
          'Explore Japan through its lively cities, historic neighbourhoods, temples, landscapes, and regional food.',
        why: 'A destination with an incredible range of experiences.',
        bestTime: 'Mar-May, Oct-Nov',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '1-2 weeks',
        stayLabel: 'Typical Stay',
        highlights: [
          'Tokyo city life',
          'Traditional temples',
          'Regional Japanese food',
        ],
        imageQuery: 'Japan Tokyo traditional streets Mount Fuji',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-travel-tofi',
        title: 'Cancún, Mexico',
        detail:
          'A coastal escape known for turquoise water and warm-weather adventures.',
        category: 'Travel',
        location: 'Cancún, Mexico',
        description: 'Discover Cancún beaches and the wider Riviera Maya.',
        why: 'A beach holiday with food, excursions, and outdoor activities.',
        bestTime: 'Dec-Apr',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '4-7 days',
        stayLabel: 'Typical Stay',
        highlights: [
          'Caribbean beaches',
          'Riviera Maya',
          'Mexican food',
        ],
        imageQuery: 'Cancun Mexico turquoise Caribbean beach',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-travel-ren',
        title: 'Poznań, Poland',
        detail:
          'A colourful Polish city with historic streets and a lively centre.',
        category: 'Travel',
        location: 'Poznań, Poland',
        description:
          'Explore Poznań’s Old Market Square, cafés, architecture, and relaxed city atmosphere.',
        why: 'A city break beyond the most familiar tourist stops.',
        bestTime: 'May-Sep',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '2-4 days',
        stayLabel: 'Typical Stay',
        highlights: [
          'Old Market Square',
          'Historic architecture',
          'Local cafés',
        ],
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
        description:
          'Japanese curry sauce, rice, and a crisp panko-breaded pork cutlet.',
        why: 'A satisfying Japanese comfort-food classic.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: [
          'Crispy tonkatsu',
          'Japanese curry',
          'Steamed rice',
        ],
        imageQuery: 'Japanese tonkatsu curry rice',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-food-tofi',
        title: 'Dubai Time Out Market',
        detail:
          'A food hall bringing a range of dining experiences together.',
        category: 'Food',
        location: 'Dubai, United Arab Emirates',
        description:
          'A collection of food and drink concepts in one lively dining destination.',
        why:
          'Sample different dishes and discover several food options in one visit.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: [
          'Multiple food concepts',
          'Shared dining',
          'Varied menus',
        ],
        imageQuery: 'Time Out Market Dubai food hall',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-food-ren',
        title: 'Mang Inasal',
        detail:
          'A Filipino favourite known for grilled chicken and hearty meals.',
        category: 'Food',
        location: 'Philippines',
        description:
          'A Filipino restaurant chain known for grilled chicken inasal and rice meals.',
        why: 'A popular Filipino casual-dining experience.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: [
          'Chicken inasal',
          'Garlic rice',
          'Filipino comfort food',
        ],
        imageQuery: 'Mang Inasal Philippines chicken inasal',
        developer: 'Ren',
      },
    ],
  },
  {
    id: 'hangout-dev-picks',
    category: 'Hang Out',
    title: 'Dev Picks',
    subtitle:
      'Places to explore and hang out, picked by the ROMR developers.',
    places: [
      {
        id: 'dev-pick-hangout-louis',
        title: 'Hasumi Tokyo',
        detail:
          'A Tokyo pick for discovering a distinctive local spot.',
        category: 'Hang Out',
        location: 'Tokyo, Japan',
        description:
          'Discover Hasumi in Tokyo as a local stop while exploring the city. Check current venue details before visiting.',
        why: 'A developer-selected Tokyo spot.',
        bestTime: 'Check venue hours before visiting',
        flightTime: 'Varies',
        flightTimeLabel: 'Recommended duration',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: [
          'Tokyo neighbourhood discovery',
          'Local experience',
        ],
        imageQuery: 'Hasumi Tokyo Japan restaurant',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-hangout-tofi',
        title: 'Blue Lagoon',
        detail:
          'A geothermal spa surrounded by Iceland’s volcanic landscape.',
        category: 'Hang Out',
        location: 'Grindavík, Iceland',
        description:
          'A geothermal bathing destination known for mineral-rich waters and lava-field surroundings.',
        why:
          'A memorable way to experience Iceland’s geothermal landscape.',
        bestTime: 'Year-round; book ahead',
        flightTime: '2-3 hrs',
        flightTimeLabel: 'Recommended duration',
        stay: 'Varies by experience',
        stayLabel: 'Average cost',
        highlights: [
          'Geothermal waters',
          'Lava-field scenery',
          'Relaxation',
        ],
        imageQuery: 'Blue Lagoon Iceland geothermal spa',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-hangout-ren',
        title: 'Praia do Flamengo',
        detail:
          'A waterfront stretch in Rio with views across Guanabara Bay.',
        category: 'Hang Out',
        location: 'Rio de Janeiro, Brazil',
        description:
          'A scenic waterfront beside Flamengo Park with views toward Sugarloaf Mountain.',
        why:
          'A relaxed outdoor stop for enjoying Rio’s waterfront.',
        bestTime: 'Morning or late afternoon',
        flightTime: '1-2 hrs',
        flightTimeLabel: 'Recommended duration',
        stay: 'Free',
        stayLabel: 'Average cost',
        highlights: [
          'Guanabara Bay views',
          'Flamengo Park',
          'Outdoor scenery',
        ],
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
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function normalizeList(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value.trim()].filter(Boolean);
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

function getStageSectionIds(stage: Stage): string[] {
  if (stage === 'initial') return INITIAL_SECTION_IDS;
  if (stage === 'nearYou') return NEAR_YOU_SECTION_IDS;
  return ADDITIONAL_SECTION_IDS;
}

function getHeaderValue(
  value: string | string[] | undefined,
): string {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) return '';

  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

/**
 * Vercel supplies approximate location headers for requests.
 * No raw IP address is read, stored, or sent to Groq.
 */
function getVercelIpLocation(req: VercelRequest): IpLocation {
  const city = getHeaderValue(req.headers['x-vercel-ip-city']);
  const country = getHeaderValue(req.headers['x-vercel-ip-country']);
  const region = getHeaderValue(
    req.headers['x-vercel-ip-country-region'],
  );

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
    return {
      second: 'Wait time',
      third: 'Average cost',
    };
  }

  if (category === 'Hang Out') {
    return {
      second: 'Recommended duration',
      third: 'Average cost',
    };
  }

  return {
    second: 'Est. Flight time',
    third: 'Typical Stay',
  };
}

function getPlaceValidationError(value: unknown): string | null {
  if (!isRecord(value)) {
    return 'The recommendation was not a JSON object.';
  }

  const requiredFields = [
    'title',
    'location',
    'description',
    'why',
    'bestTime',
  ] as const;

  for (const field of requiredFields) {
    if (
      typeof value[field] !== 'string' ||
      !value[field].trim()
    ) {
      return `Missing or empty required field "${field}".`;
    }
  }

  if (!Array.isArray(value.highlights)) {
    return 'The "highlights" field was not an array.';
  }

  const validHighlights = value.highlights.filter(
    (item) => typeof item === 'string' && !!item.trim(),
  );

  if (validHighlights.length === 0) {
    return 'The recommendation did not contain any valid highlights.';
  }

  return null;
}

function normalizePlace(
  value: unknown,
  category: Category,
  index: number,
): ExplorePlace | null {
  if (!isRecord(value)) return null;

  if (getPlaceValidationError(value)) return null;

  const title = (value.title as string).trim();
  const location = (value.location as string).trim();
  const description = (value.description as string).trim();
  const why = (value.why as string).trim();
  const bestTime = (value.bestTime as string).trim();

  const detail =
    typeof value.detail === 'string' ? value.detail.trim() : '';

  const suppliedImageQuery =
    typeof value.imageQuery === 'string'
      ? value.imageQuery.trim()
      : typeof value.image_query === 'string'
        ? value.image_query.trim()
        : '';

  const imageQuery = suppliedImageQuery || `${title} ${location}`;
  const labels = getCategoryLabels(category);

  const highlights = (value.highlights as unknown[])
    .filter(
      (item): item is string =>
        typeof item === 'string' && !!item.trim(),
    )
    .map((item) => item.trim());

  const id =
    typeof value.id === 'string' && value.id.trim()
      ? value.id.trim()
      : `${category.toLowerCase().replace(/\s+/g, '-')}-${index}-${title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}`;

  return {
    id,
    title,
    detail: detail || description,
    category,
    location,
    description,
    why,
    bestTime,
    highlights,
    imageQuery,
    flightTime:
      typeof value.flightTime === 'string'
        ? value.flightTime.trim()
        : '',
    stay:
      typeof value.stay === 'string' ? value.stay.trim() : '',
    flightTimeLabel:
      typeof value.flightTimeLabel === 'string' &&
      value.flightTimeLabel.trim()
        ? value.flightTimeLabel.trim()
        : labels.second,
    stayLabel:
      typeof value.stayLabel === 'string' && value.stayLabel.trim()
        ? value.stayLabel.trim()
        : labels.third,
    action:
      typeof value.action === 'string'
        ? value.action.trim()
        : undefined,
    developer:
      typeof value.developer === 'string'
        ? value.developer.trim()
        : undefined,
    imageUrl:
      typeof value.imageUrl === 'string' ? value.imageUrl : null,
    photographer:
      typeof value.photographer === 'string'
        ? value.photographer
        : null,
    photographerUrl:
      typeof value.photographerUrl === 'string'
        ? value.photographerUrl
        : null,
    photoUrl:
      typeof value.photoUrl === 'string' ? value.photoUrl : null,
  };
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

  const onboarding = isRecord(value.onboarding)
    ? value.onboarding
    : value;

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
    !travelScope.length ||
    !travelScope.every((item) => ALLOWED_SCOPES.includes(item))
  ) {
    throw new Error('Invalid travel preferences.');
  }

  if (
    !travellerTypes.every((item) =>
      ALLOWED_TRAVELLER_TYPES.includes(item),
    )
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
  const homeCountry =
    suppliedHomeCountry || ipLocation.homeCountry || '';

  if (homeCity.length > 120 || homeCountry.length > 120) {
    throw new Error('Invalid home location.');
  }

  const stage = value.stage;

  if (
    stage !== 'initial' &&
    stage !== 'nearYou' &&
    stage !== 'additional'
  ) {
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
    throw new Error(
      'The Near You stage accepts a maximum of 7 pending image places.',
    );
  }

  const pendingPlaces: ExplorePlace[] = rawPendingPlaces.map(
    (rawPlace, index) => {
      if (
        !isRecord(rawPlace) ||
        typeof rawPlace.category !== 'string' ||
        !CATEGORIES.includes(rawPlace.category as Category)
      ) {
        throw new Error(
          `Pending image place ${index + 1} has an invalid category.`,
        );
      }

      if (
        typeof rawPlace.id !== 'string' ||
        !rawPlace.id.trim()
      ) {
        throw new Error(
          `Pending image place ${index + 1} is missing its ID.`,
        );
      }

      const category = rawPlace.category as Category;
      const place = normalizePlace(rawPlace, category, index);

      if (!place) {
        throw new Error(
          `Pending image place ${index + 1} is invalid.`,
        );
      }

      place.id = rawPlace.id.trim();
      place.imageQuery =
        typeof rawPlace.imageQuery === 'string' &&
        rawPlace.imageQuery.trim()
          ? rawPlace.imageQuery.trim()
          : place.imageQuery;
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
/* PROMPT                                                                     */
/* -------------------------------------------------------------------------- */

function getSystemPrompt(stage: Stage): string {
  const expectedIds = getStageSectionIds(stage);

  const definitions = SECTION_DEFINITIONS.filter((section) =>
    expectedIds.includes(section.id),
  );

  const sectionsPrompt = definitions
    .map(
      (section) => `
- ID: "${section.id}"
  Category: "${section.category}"
  Title: "${section.title}"
  Generate EXACTLY 3 different places.
`,
    )
    .join('');

  const dailyPrompt =
    stage === 'initial'
      ? `
DAILY RECS — MANDATORY:

Generate EXACTLY 15 complete Daily Rec objects.

The category order is STRICT:
- Positions 1-5: Travel.
- Positions 6-10: Food.
- Positions 11-15: Hang Out.

Return exactly 15 objects. NOT 14. NOT 16. NOT 20.

Every Daily Rec MUST contain:
- id
- title
- category
- location
- description
- why
- bestTime
- highlights
- imageQuery
- detail
- action

Every Daily Rec MUST have action set to "Start Planning".
Do not abbreviate Daily Rec objects.
Do not omit required fields.
Do not use null or empty strings for required fields.
`
      : `
DAILY RECS:

Return "dailyRecs": [].
Do not generate Daily Recs during this stage.
`;

  const nearYouPrompt =
    stage === 'nearYou'
      ? `
NEAR YOU IS A STRICT LOCAL DISCOVERY REQUEST.

The user's approximate home location is provided in the user message.
It may be a city, region, and/or country depending on available location data.

Prioritize places in the supplied city. If only a region is available,
prioritize places in that region. If only a country is available, do not
pretend that distant places are nearby; recommend only places that can
reasonably be considered local to the supplied information.

Do not recommend places in another country.
Do not invent distances or claim a place is nearby without support.
`
      : '';

  return `
You are ROMR, a high-quality worldwide travel and local-discovery recommendation engine.

You are handling the "${stage}" generation request.

Generate ONLY the content belonging to the current request.
Do not combine stages.
Do not generate content for another stage.

Use the supplied onboarding preferences.
Support destinations worldwide.
Do not assume default destinations.
Do not invent recommendations just to fill space.

TRAVEL SCOPE:
- Local prioritizes the supplied home city and nearby area.
- Domestic prioritizes places within the supplied home country.
- International prioritizes places outside the supplied home country.

Use real, recognizable destinations, venues, food experiences, and activities.
Do not invent businesses, attractions, or venues.
Do not invent precise addresses, opening hours, live availability, ratings, or current schedules.

Keep descriptions concise and useful.
Every place must match its category.
Every place must have a specific imageQuery that describes the actual subject to photograph.

REQUIRED FIELDS FOR EVERY PLACE:
- id: a unique identifier.
- title: the actual name of the place, destination, dish, or activity.
- category: the correct category.
- location: the city and country, or the most specific known location.
- description: a useful factual description.
- why: why this recommendation is worth considering.
- bestTime: a useful season, time of day, or visiting period.
- highlights: an array containing at least two concise factual highlights.
- imageQuery: a specific image search phrase describing the actual place or subject.
- detail: one concise sentence.

NEVER OMIT REQUIRED FIELDS.
NEVER RETURN NULL OR EMPTY STRINGS FOR REQUIRED FIELDS.
NEVER RETURN PARTIAL OR ABBREVIATED PLACE OBJECTS.

IMAGE QUERY REQUIREMENTS:
- Use a specific search phrase.
- Include the actual place, dish, attraction, or activity.
- Include the city or country when it helps identify the correct subject.
- Avoid generic phrases such as "beautiful travel destination" or "best restaurant".
- Do not put image URLs in imageQuery.

CATEGORY-SPECIFIC FIELDS:

TRAVEL:
- bestTime: a season or abbreviated months.
- flightTime: an estimate from the supplied home city when possible.
- flightTimeLabel: "Est. Flight time".
- stay: a typical stay.
- stayLabel: "Typical Stay".

FOOD:
- bestTime: a useful dining time.
- flightTime: a general wait estimate or "Varies".
- flightTimeLabel: "Wait time".
- stay: approximate cost per person or "Varies".
- stayLabel: "Average cost".

HANG OUT:
- bestTime: the best time to enjoy the activity.
- flightTime: recommended duration.
- flightTimeLabel: "Recommended duration".
- stay: approximate cost or "Varies".
- stayLabel: "Average cost".

REQUESTED SECTIONS:
${sectionsPrompt}

${dailyPrompt}
${nearYouPrompt}

SECTION OBJECT REQUIREMENTS:
Every section must contain:
- id
- title
- category
- places

Every section must contain EXACTLY 3 complete place objects.
Every place inside a section must contain all required place fields.
Do not return an empty places array.
Do not return fewer than 3 places.
Do not return more than 3 places.

JSON OUTPUT FORMAT:

Return one root JSON object with exactly these two properties:
- dailyRecs
- sections

INITIAL:
- dailyRecs MUST contain EXACTLY 15 complete recommendation objects.
- The first 5 must be Travel.
- The next 5 must be Food.
- The final 5 must be Hang Out.
- Every Daily Rec must have action "Start Planning".
- sections MUST contain EXACTLY the 3 requested initial sections.
- Each section MUST contain EXACTLY 3 complete places.

NEAR YOU:
- dailyRecs MUST be an empty array.
- sections MUST contain EXACTLY the 3 requested Near You sections.
- Each section MUST contain EXACTLY 3 complete places.
- Every recommendation must genuinely match the supplied home location.

ADDITIONAL:
- dailyRecs MUST be an empty array.
- sections MUST contain EXACTLY the 3 requested additional sections.
- Each section MUST contain EXACTLY 3 complete places.
- Do not generate Dev Picks. The backend appends those separately.

ALL STAGES:
- Return every requested section ID exactly once.
- Do not return unrelated sections.
- Do not duplicate places within a section.
- Do not rename section IDs.
- Do not omit required fields.
- Every place must have at least two highlights.
- Return valid JSON only.
- No Markdown fences.
- No explanations outside the JSON.
`;
}

/* -------------------------------------------------------------------------- */
/* FINAL FEED VALIDATION                                                      */
/* -------------------------------------------------------------------------- */

function validateGeneratedFeed(
  feed: ExploreFeed,
  stage: Stage,
): void {
  const expectedIds = getStageSectionIds(stage);
  const expectedDailyCount = stage === 'initial' ? 15 : 0;

  if (feed.dailyRecs.length !== expectedDailyCount) {
    throw new Error(
      `${stage} must contain exactly ${expectedDailyCount} Daily Recs. Received ${feed.dailyRecs.length}.`,
    );
  }

  if (stage === 'initial') {
    const expectedCategories: Category[] = [
      ...Array<Category>(5).fill('Travel'),
      ...Array<Category>(5).fill('Food'),
      ...Array<Category>(5).fill('Hang Out'),
    ];

    for (let index = 0; index < 15; index += 1) {
      if (
        feed.dailyRecs[index].category !==
        expectedCategories[index]
      ) {
        throw new Error(
          `Daily Rec ${index + 1} has the wrong category. Expected ${expectedCategories[index]}.`,
        );
      }

      if (feed.dailyRecs[index].action !== 'Start Planning') {
        throw new Error(
          `Daily Rec ${index + 1} is missing the required Start Planning action.`,
        );
      }
    }
  }

  const expectedSectionCount =
    expectedIds.length + (stage === 'additional' ? 3 : 0);

  if (feed.sections.length !== expectedSectionCount) {
    throw new Error(
      `${stage} must contain exactly ${expectedSectionCount} sections. Received ${feed.sections.length}.`,
    );
  }

  for (const id of expectedIds) {
    const matchingSections = feed.sections.filter(
      (section) => section.id === id,
    );

    if (matchingSections.length !== 1) {
      throw new Error(
        `Expected exactly one section "${id}". Received ${matchingSections.length}.`,
      );
    }

    if (matchingSections[0].places.length !== 3) {
      throw new Error(
        `Section "${id}" must contain exactly 3 places. Received ${matchingSections[0].places.length}.`,
      );
    }
  }

  if (stage === 'additional') {
    for (const devPick of DEV_PICKS) {
      const matchingSections = feed.sections.filter(
        (section) => section.id === devPick.id,
      );

      if (
        matchingSections.length !== 1 ||
        matchingSections[0].places.length !== 3
      ) {
        throw new Error(
          `Dev Picks section "${devPick.id}" must contain exactly 3 places.`,
        );
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/* GROQ RESPONSE PARSING                                                      */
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
    console.error(
      '[Explore] Groq returned invalid JSON:',
      cleaned.slice(0, 12000),
    );
    throw new Error('The AI returned invalid JSON.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Groq returned an unexpected Explore response.');
  }

  if (
    !Object.prototype.hasOwnProperty.call(parsed, 'dailyRecs') ||
    !Object.prototype.hasOwnProperty.call(parsed, 'sections')
  ) {
    throw new Error(
      'The AI response is missing required feed properties.',
    );
  }

  const rawDaily = Array.isArray(parsed.dailyRecs)
    ? parsed.dailyRecs
    : [];

  const rawSections = Array.isArray(parsed.sections)
    ? parsed.sections
    : [];

  const dailyRecs: ExplorePlace[] = [];

  if (stage === 'initial') {
    if (rawDaily.length < 15) {
      throw new Error(
        `Daily Recs generation was incomplete. Expected 15 recommendations but received ${rawDaily.length}.`,
      );
    }

    if (rawDaily.length > 15) {
      console.warn(
        `[Explore] Groq returned ${rawDaily.length} Daily Recs. Keeping exactly 15 and discarding ${rawDaily.length - 15} extras.`,
      );
    }

    const exactDailyRecs = rawDaily.slice(0, 15);

    const dailyCategories: Category[] = [
      ...Array<Category>(5).fill('Travel'),
      ...Array<Category>(5).fill('Food'),
      ...Array<Category>(5).fill('Hang Out'),
    ];

    for (let index = 0; index < 15; index += 1) {
      const category = dailyCategories[index];
      const rawPlace = exactDailyRecs[index];
      const validationError = getPlaceValidationError(rawPlace);
      const place = normalizePlace(rawPlace, category, index);

      if (!place) {
        console.error('[Explore] Invalid Daily Rec:', {
          category,
          position: index + 1,
          validationError:
            validationError ?? 'Unknown normalization error.',
          rawRecommendation: rawPlace,
        });

        throw new Error(
          `Daily Recs generation returned an invalid ${category} recommendation at position ${index + 1}. ${validationError ?? 'Check the Vercel logs for the rejected recommendation.'}`,
        );
      }

      place.action = 'Start Planning';
      dailyRecs.push(place);
    }
  } else if (rawDaily.length > 0) {
    console.warn(
      `[Explore] Groq unexpectedly returned ${rawDaily.length} Daily Recs during ${stage}. Ignoring them.`,
    );
  }

  const expectedIds = getStageSectionIds(stage);
  const sections: ExploreSection[] = [];

  for (const id of expectedIds) {
    const definition = SECTION_DEFINITIONS.find(
      (section) => section.id === id,
    );

    if (!definition) {
      throw new Error(`Missing section definition: ${id}`);
    }

    const matchingSections = rawSections.filter(
      (section) => isRecord(section) && section.id === id,
    );

    if (matchingSections.length !== 1) {
      console.error('[Explore] Section count mismatch:', {
        stage,
        sectionId: id,
        matches: matchingSections.length,
        receivedSectionIds: rawSections
          .filter(isRecord)
          .map((section) => section.id),
      });

      throw new Error(
        `The AI did not return exactly one "${definition.title}" section (${id}).`,
      );
    }

    const rawSection = matchingSections[0];

    if (
      !isRecord(rawSection) ||
      !Array.isArray(rawSection.places)
    ) {
      throw new Error(
        `The "${definition.title}" section did not contain a valid places array.`,
      );
    }

    if (rawSection.places.length < 3) {
      throw new Error(
        `The "${definition.title}" section is incomplete. Expected 3 places but received ${rawSection.places.length}.`,
      );
    }

    if (rawSection.places.length > 3) {
      console.warn(
        `[Explore] "${definition.title}" returned ${rawSection.places.length} places. Keeping exactly 3 and discarding ${rawSection.places.length - 3} extras.`,
      );
    }

    const exactPlaces = rawSection.places.slice(0, 3);
    const places: ExplorePlace[] = [];

    for (let index = 0; index < 3; index += 1) {
      const rawPlace = exactPlaces[index];
      const validationError = getPlaceValidationError(rawPlace);
      const place = normalizePlace(
        rawPlace,
        definition.category,
        index,
      );

      if (!place) {
        console.error('[Explore] Invalid section place:', {
          sectionId: id,
          category: definition.category,
          position: index + 1,
          validationError:
            validationError ?? 'Unknown normalization error.',
          rawRecommendation: rawPlace,
        });

        throw new Error(
          `The "${definition.title}" section contains an invalid place at position ${index + 1}. ${validationError ?? 'Check the Vercel logs for the rejected recommendation.'}`,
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

  if (stage === 'additional') {
    sections.push(...createDevPickSections());
  }

  return { dailyRecs, sections };
}

/* -------------------------------------------------------------------------- */
/* PIXABAY                                                                    */
/* -------------------------------------------------------------------------- */

function normalizeImageQuery(value: string): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, 100);
}

function getCachedImage(
  query: string,
): PixabayImage | null | undefined {
  const cached = imageCache.get(query);

  if (!cached) return undefined;

  if (cached.expiresAt <= Date.now()) {
    imageCache.delete(query);
    return undefined;
  }

  return cached.image;
}

function cacheImage(
  query: string,
  image: PixabayImage | null,
): void {
  imageCache.set(query, {
    image,
    expiresAt:
      Date.now() + (image ? IMAGE_CACHE_TTL : EMPTY_CACHE_TTL),
  });
}

async function searchPixabay(
  query: string,
): Promise<PixabayImage | null> {
  const normalized = normalizeImageQuery(query);

  if (!normalized) return null;

  const cached = getCachedImage(normalized);
  if (cached !== undefined) return cached;

  const apiKey = process.env.PIXABAY_API_KEY;

  if (!apiKey) {
    throw new Error(
      'PIXABAY_API_KEY is not configured in the Vercel environment variables.',
    );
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

    console.error(
      '[Explore] Pixabay search failed:',
      response.status,
      errorText,
    );

    if (response.status === 429) {
      throw new Error('PIXABAY_RATE_LIMITED');
    }

    throw new Error(
      `Pixabay image search failed (${response.status}).`,
    );
  }

  const data = (await response.json()) as {
    hits?: PixabayPhoto[];
  };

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
  return normalizeImageQuery(
    place.imageQuery || `${place.title} ${place.location}`,
  );
}

function applyImageToPlace(
  place: ExplorePlace,
  image: PixabayImage,
): void {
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

  const grouped = new Map<
    string,
    {
      query: string;
      places: ExplorePlace[];
    }
  >();

  for (const place of places) {
    const query = getPlaceImageQuery(place);

    if (!query) {
      console.warn(
        '[Explore] Place has no usable image query:',
        place.title,
      );
      continue;
    }

    const key = query.toLowerCase();
    const existing = grouped.get(key);

    if (existing) {
      existing.places.push(place);
    } else {
      grouped.set(key, { query, places: [place] });
    }
  }

  const uncachedJobs: Array<{
    key: string;
    query: string;
    places: ExplorePlace[];
  }> = [];

  let cacheHits = 0;
  let cachedMisses = 0;

  for (const [key, group] of grouped) {
    const cached = getCachedImage(group.query);

    if (cached === undefined) {
      uncachedJobs.push({
        key,
        query: group.query,
        places: group.places,
      });
      continue;
    }

    if (cached) {
      cacheHits += 1;

      for (const place of group.places) {
        applyImageToPlace(place, cached);
      }
    } else {
      cachedMisses += 1;
    }
  }

  const jobs = uncachedJobs.slice(
    0,
    Math.max(0, maxNewSearches),
  );

  let nextJob = 0;
  let attempts = 0;
  let successes = 0;
  let rateLimited = false;

  const worker = async (): Promise<void> => {
    while (true) {
      if (rateLimited) return;

      const index = nextJob++;
      if (index >= jobs.length) return;

      const job = jobs[index];
      attempts += 1;

      try {
        const image = await searchPixabay(job.query);

        if (image?.imageUrl) {
          successes += 1;

          for (const place of job.places) {
            applyImageToPlace(place, image);
          }
        } else {
          cacheImage(job.query, null);

          console.warn(
            '[Explore] Pixabay returned no matching image:',
            {
              query: job.query,
              places: job.places.map((place) => place.title),
            },
          );
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : String(error);

        if (message === 'PIXABAY_RATE_LIMITED') {
          rateLimited = true;

          console.warn(
            '[Explore] Pixabay rate limit reached. Stopping additional image searches for this stage.',
          );

          return;
        }

        cacheImage(job.query, null);

        console.error('[Explore] Pixabay image search error:', {
          query: job.query,
          error: message,
        });
      }
    }
  };

  await Promise.all(
    Array.from(
      { length: Math.min(2, jobs.length) },
      () => worker(),
    ),
  );

  const missingPlaces = places.filter(
    (place) =>
      typeof place.imageUrl !== 'string' ||
      !place.imageUrl.trim(),
  );

  console.log('[Explore] Image attachment summary:', {
    totalPlaces: places.length,
    uniqueQueries: grouped.size,
    cacheHits,
    cachedMisses,
    newSearchLimit: maxNewSearches,
    attemptedSearches: attempts,
    successfulSearches: successes,
    rateLimited,
    missingImages: missingPlaces.length,
    missingPlaceTitles: missingPlaces.map((place) => place.title),
  });
}

/* -------------------------------------------------------------------------- */
/* GROQ REQUEST                                                               */
/* -------------------------------------------------------------------------- */

async function requestGroqFeedOnce(
  apiKey: string,
  preferences: ExploreRequest,
): Promise<ExploreFeed> {
  const stage = preferences.stage;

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
          content: JSON.stringify({
            onboardingPreferences: {
              destinations: preferences.destinations,
              travelScope: preferences.travelScope,
              travellerTypes: preferences.travellerTypes,
              homeCity: preferences.homeCity,
              homeCountry: preferences.homeCountry,
            },
            instruction:
              stage === 'initial'
                ? 'Generate the complete INITIAL Explore batch in this single request. Return exactly 15 fully populated Daily Rec objects in the required category order, plus all three initial sections with exactly three fully populated places each. Do not return more or fewer objects.'
                : stage === 'nearYou'
                  ? 'Generate the complete NEAR YOU Explore batch in this single request. Return the three requested Near You sections, each containing exactly three fully populated places. Return an empty dailyRecs array. Every place must genuinely be local to the supplied home location.'
                  : 'Generate the complete ADDITIONAL Explore batch in this single request. Return the three requested additional sections, each containing exactly three fully populated places. Return an empty dailyRecs array. Do not generate Dev Picks because the backend adds them separately.',
          }),
        },
      ],
      response_format: {
        type: 'json_object',
      },
      include_reasoning: false,
      reasoning_effort: 'low',
      max_completion_tokens:
        stage === 'initial' ? 24000 : 10000,
      temperature: 0.4,
    }),
  });

  const responseText = await response.text();

  let result: GroqResponse;

  try {
    result = JSON.parse(responseText) as GroqResponse;
  } catch {
    console.error(
      '[Explore] Groq returned a non-JSON API response:',
      responseText,
    );

    throw new Error('Groq returned an invalid API response.');
  }

  if (!response.ok) {
    console.error('[Explore] Groq API error:', {
      stage,
      status: response.status,
      result,
    });

    throw new Error(
      result.error?.message ??
        'Groq could not generate the Explore feed.',
    );
  }

  const choice = result.choices?.[0];
  const content = choice?.message?.content;

  console.log('[Explore] Groq generation finished:', {
    stage,
    finishReason: choice?.finish_reason,
    contentLength: content?.length ?? 0,
    hasContent: !!content?.trim(),
  });

  if (!content?.trim()) {
    console.error('[Explore] Groq returned no message content:', {
      stage,
      choice,
      apiResponse: responseText.slice(0, 12000),
    });

    throw new Error('The AI returned an empty Explore feed.');
  }

  if (choice?.finish_reason === 'length') {
    console.error('[Explore] Groq hit its output token limit:', {
      stage,
      contentLength: content.length,
      contentPreview: content.slice(0, 20000),
    });

    throw new Error(
      'Groq reached its output token limit before completing this batch.',
    );
  }

  console.log(
    '[Explore] RAW GROQ CONTENT:',
    content.slice(0, 30000),
  );

  return parseFeed(content, stage);
}

/**
 * Generate, validate, and retry incomplete batches.
 *
 * Excess recommendations are trimmed by parseFeed.
 * Incomplete or invalid recommendations cause another generation attempt.
 */
async function requestGroqFeed(
  apiKey: string,
  preferences: ExploreRequest,
): Promise<ExploreFeed> {
  let lastError: unknown;

  for (
    let attempt = 1;
    attempt <= MAX_GENERATION_ATTEMPTS;
    attempt += 1
  ) {
    try {
      console.log('[Explore] Starting generation attempt:', {
        stage: preferences.stage,
        attempt,
        maxAttempts: MAX_GENERATION_ATTEMPTS,
      });

      const feed = await requestGroqFeedOnce(
        apiKey,
        preferences,
      );

      validateGeneratedFeed(feed, preferences.stage);

      console.log('[Explore] Generation passed exact-count validation:', {
        stage: preferences.stage,
        attempt,
        dailyRecs: feed.dailyRecs.length,
        sections: feed.sections.map((section) => ({
          id: section.id,
          places: section.places.length,
        })),
      });

      return feed;
    } catch (error) {
      lastError = error;

      const message =
        error instanceof Error ? error.message : String(error);

      console.error('[Explore] Generation attempt failed:', {
        stage: preferences.stage,
        attempt,
        maxAttempts: MAX_GENERATION_ATTEMPTS,
        error: message,
      });

      if (attempt < MAX_GENERATION_ATTEMPTS) {
        console.warn(
          `[Explore] Retrying generation. Attempt ${attempt + 1} of ${MAX_GENERATION_ATTEMPTS}.`,
        );
      }
    }
  }

  const finalMessage =
    lastError instanceof Error
      ? lastError.message
      : 'The AI could not generate a complete Explore feed.';

  throw new Error(
    `Explore generation failed after ${MAX_GENERATION_ATTEMPTS} attempts. ${finalMessage}`,
  );
}

/* -------------------------------------------------------------------------- */
/* API HANDLER                                                                */
/* -------------------------------------------------------------------------- */

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Allow-Methods',
    'POST, OPTIONS',
  );
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization',
  );

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method not allowed.',
    });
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
        error:
          'Pixabay API key is not configured. Add PIXABAY_API_KEY to your Vercel environment variables.',
      });
    }

    const body = isRecord(req.body) ? req.body : {};
    const onboarding = isRecord(body.onboarding)
      ? body.onboarding
      : body;

    const requestHasLocation =
      (typeof body.homeCity === 'string' &&
        !!body.homeCity.trim()) ||
      (typeof body.homeCountry === 'string' &&
        !!body.homeCountry.trim()) ||
      (typeof onboarding.homeCity === 'string' &&
        !!onboarding.homeCity.trim()) ||
      (typeof onboarding.homeCountry === 'string' &&
        !!onboarding.homeCountry.trim());

    const ipHasLocation =
      !!ipLocation.homeCity || !!ipLocation.homeCountry;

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

    // Final exact-count validation before image processing and response.
    validateGeneratedFeed(feed, preferences.stage);

    const newPlaces = [
      ...feed.dailyRecs,
      ...feed.sections.flatMap((section) => section.places),
    ];

    let imageUpdates: ExplorePlace[] = [];

    if (preferences.stage === 'initial') {
      // 15 Daily Recs + 9 section places = 24 places.
      // Maximum 17 new image searches.
      await attachImages(newPlaces, 17);
    } else if (preferences.stage === 'nearYou') {
      // Up to 7 pending places plus 9 new places.
      await attachImages(
        [...preferences.pendingPlaces, ...newPlaces],
        16,
      );

      imageUpdates = preferences.pendingPlaces
        .filter(
          (place) =>
            typeof place.imageUrl === 'string' &&
            !!place.imageUrl.trim(),
        )
        .map((place) => ({ ...place }));
    } else {
      // 9 generated places + 9 Dev Picks.
      await attachImages(newPlaces, 18);

      // Dev Picks are included in feed.sections, so include their
      // places in the image attachment process as well.
      const devPickPlaces = feed.sections
        .filter((section) =>
          DEV_PICKS.some((pick) => pick.id === section.id),
        )
        .flatMap((section) => section.places);

      await attachImages(devPickPlaces, 18);
    }

    validateGeneratedFeed(feed, preferences.stage);

    const allPlaces = [
      ...feed.dailyRecs,
      ...feed.sections.flatMap((section) => section.places),
    ];

    const imagesAttached = allPlaces.filter(
      (place) =>
        typeof place.imageUrl === 'string' &&
        !!place.imageUrl.trim(),
    ).length;

    console.log('ROMR: Explore stage completed', {
      stage: preferences.stage,
      dailyRecs: feed.dailyRecs.length,
      sections: feed.sections.length,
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
    console.error('Explore generation error:', error);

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

    return res.status(500).json({
      error: message,
    });
  }
}

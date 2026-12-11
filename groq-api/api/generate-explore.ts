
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

const ALLOWED_SCOPES = [
  'Local',
  'Domestic',
  'International',
];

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

/* -------------------------------------------------------------------------- */
/* REQUEST VALIDATION                                                         */
/* -------------------------------------------------------------------------- */

function validateRequest(value: unknown): ExploreRequest {
  if (!isRecord(value)) {
    throw new Error('Invalid onboarding preferences.');
  }

  const onboarding = isRecord(value.onboarding)
    ? value.onboarding
    : value;

  const destinations = normalizeDestinations(
    onboarding.destinations,
  );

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

  const homeCity =
    typeof value.homeCity === 'string'
      ? value.homeCity.trim()
      : typeof onboarding.homeCity === 'string'
        ? onboarding.homeCity.trim()
        : '';

  const homeCountry =
    typeof value.homeCountry === 'string'
      ? value.homeCountry.trim()
      : typeof onboarding.homeCountry === 'string'
        ? onboarding.homeCountry.trim()
        : '';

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

  if (stage === 'nearYou' && !homeCity && !homeCountry) {
    throw new Error(
      'A home location is required to generate Near You recommendations. Please enable location access or provide your home city.',
    );
  }

  return {
    destinations,
    travelScope,
    travellerTypes,
    homeCity: homeCity || null,
    homeCountry: homeCountry || null,
    stage,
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

  const highlights = value.highlights;

  if (!Array.isArray(highlights)) {
    return 'The "highlights" field was not an array.';
  }

  const validHighlights = highlights.filter(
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

  const validationError = getPlaceValidationError(value);

  if (validationError) {
    return null;
  }

  const title = (value.title as string).trim();
  const location = (value.location as string).trim();
  const description = (value.description as string).trim();
  const why = (value.why as string).trim();
  const bestTime = (value.bestTime as string).trim();

  const detail =
    typeof value.detail === 'string'
      ? value.detail.trim()
      : '';

  const suppliedImageQuery =
    typeof value.imageQuery === 'string'
      ? value.imageQuery.trim()
      : typeof value.image_query === 'string'
        ? value.image_query.trim()
        : '';

  const imageQuery =
    suppliedImageQuery ||
    `${title} ${location}`;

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
      : `${category
          .toLowerCase()
          .replace(/\s+/g, '-')}-${index}-${title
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
      typeof value.stay === 'string'
        ? value.stay.trim()
        : '',
    flightTimeLabel:
      typeof value.flightTimeLabel === 'string' &&
      value.flightTimeLabel.trim()
        ? value.flightTimeLabel.trim()
        : labels.second,
    stayLabel:
      typeof value.stayLabel === 'string' &&
      value.stayLabel.trim()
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

Every Daily Rec MUST contain all of these fields:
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

Do not return abbreviated Daily Rec objects.
Do not return objects containing only id, title, category, and action.
Do not omit location, description, why, bestTime, highlights, or imageQuery.
Do not use null or empty strings for required fields.

IMPORTANT: The Daily Recs are full recommendation objects, not simple titles or references to places.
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

The user's home city and country are provided in the user message.
Every recommendation must be located in or genuinely close to that home location.

Do not recommend places in another city or country.
Do not treat an entire country as a nearby location.
Do not invent distances or claim a place is nearby unless its location supports that.
If the home location is insufficient to make a genuine local recommendation, do not invent one.
`
      : '';

  const dailyExample =
    stage === 'initial'
      ? `
DAILY REC EXAMPLE:

Each of the 15 objects must follow this complete structure.
This is an example of ONE Daily Rec object, not the complete array.

{
  "id": "daily-travel-1",
  "title": "Example destination",
  "category": "Travel",
  "location": "Kyoto, Japan",
  "description": "A historic Japanese city known for its temples, traditional streets, gardens, and cultural landmarks.",
  "why": "It offers a distinctive mix of traditional architecture, cultural experiences, and memorable neighbourhoods.",
  "bestTime": "March-May and October-November",
  "highlights": [
    "Historic temples and shrines",
    "Traditional streets and gardens",
    "Local Japanese food"
  ],
  "imageQuery": "Kyoto Japan traditional streets temples",
  "detail": "Explore Kyoto's historic streets, temples, gardens, and local food.",
  "flightTime": "Varies by departure city",
  "flightTimeLabel": "Est. Flight time",
  "stay": "2-4 days",
  "stayLabel": "Typical Stay",
  "action": "Start Planning"
}

The actual response MUST contain 15 complete objects, not just this example.
`
      : '';

  return `
You are ROMR, a high-quality worldwide travel and local-discovery recommendation engine.

You are handling the "${stage}" generation request.

IMPORTANT:
ROMR uses exactly three separate generation requests:
1. Initial.
2. Near You.
3. Additional.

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

NEVER OMIT THESE REQUIRED FIELDS.
NEVER RETURN NULL OR EMPTY STRINGS FOR REQUIRED FIELDS.
NEVER RETURN PARTIAL OR ABBREVIATED PLACE OBJECTS.
NEVER RETURN A PLACE OBJECT WITH ONLY A TITLE AND CATEGORY.
NEVER USE A PLACE TITLE AS A SUBSTITUTE FOR ITS LOCATION OR DESCRIPTION.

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

${dailyExample}

${nearYouPrompt}

SECTION OBJECT REQUIREMENTS:

Every section must contain:
- id
- title
- category
- places

Every section must contain EXACTLY 3 complete place objects.

Every place inside a section must contain all the required place fields listed above.
Do not return a section with abbreviated places.
Do not return an empty places array.
Do not return fewer than 3 places.

JSON OUTPUT FORMAT:

Return one root JSON object with exactly these two properties:
- dailyRecs
- sections

The following is the required structure for the initial request:

{
  "dailyRecs": [
    {
      "id": "daily-travel-1",
      "title": "Example destination",
      "category": "Travel",
      "location": "Kyoto, Japan",
      "description": "A historic Japanese city known for its temples, traditional streets, gardens, and cultural landmarks.",
      "why": "It offers a distinctive mix of traditional architecture, cultural experiences, and memorable neighbourhoods.",
      "bestTime": "March-May and October-November",
      "highlights": [
        "Historic temples and shrines",
        "Traditional streets and gardens"
      ],
      "imageQuery": "Kyoto Japan traditional streets temples",
      "detail": "Explore Kyoto's historic streets, temples, gardens, and local food.",
      "flightTime": "Varies by departure city",
      "flightTimeLabel": "Est. Flight time",
      "stay": "2-4 days",
      "stayLabel": "Typical Stay",
      "action": "Start Planning"
    }
  ],
  "sections": [
    {
      "id": "travel-newly-discovered",
      "title": "Newly Discovered",
      "category": "Travel",
      "places": [
        {
          "id": "section-travel-1",
          "title": "Example place",
          "detail": "A concise description of the place.",
          "category": "Travel",
          "location": "City, Country",
          "description": "A useful factual description.",
          "why": "Why this place is worth visiting.",
          "bestTime": "May-October",
          "flightTime": "2-3 hours",
          "flightTimeLabel": "Est. Flight time",
          "stay": "2-3 days",
          "stayLabel": "Typical Stay",
          "highlights": [
            "First factual highlight",
            "Second factual highlight"
          ],
          "imageQuery": "Specific place and location image search phrase"
        }
      ]
    }
  ]
}

The example above illustrates the object structure only.
Do not return just one Daily Rec or one section place.
Follow the exact counts specified below.

STRICT OUTPUT REQUIREMENTS:

ROOT:
- The root JSON object MUST contain "dailyRecs".
- The root JSON object MUST contain "sections".
- Never wrap the response inside "data", "feed", or another object.
- Never rename "dailyRecs" or "sections".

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
- Do not return incomplete objects to save output tokens.
- Return valid JSON only.
- No Markdown fences.
- No explanations outside the JSON.
`;
}

/* -------------------------------------------------------------------------- */
/* GROQ RESPONSE PARSING                                                       */
/* -------------------------------------------------------------------------- */

function parseFeed(
  content: string,
  stage: Stage,
): ExploreFeed {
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
    console.error(
      '[Explore] Parsed Groq response is not an object:',
      parsed,
    );

    throw new Error(
      'Groq returned an unexpected Explore response.',
    );
  }

  console.log('[Explore] Parsed Groq response structure:', {
    stage,
    rootKeys: Object.keys(parsed),
    dailyRecsType: Array.isArray(parsed.dailyRecs)
      ? 'array'
      : typeof parsed.dailyRecs,
    dailyRecsCount: Array.isArray(parsed.dailyRecs)
      ? parsed.dailyRecs.length
      : 0,
    sectionsType: Array.isArray(parsed.sections)
      ? 'array'
      : typeof parsed.sections,
    sectionsCount: Array.isArray(parsed.sections)
      ? parsed.sections.length
      : 0,
  });

  const rawDaily = Array.isArray(parsed.dailyRecs)
    ? parsed.dailyRecs
    : [];

  const rawSections = Array.isArray(parsed.sections)
    ? parsed.sections
    : [];

  if (!Object.prototype.hasOwnProperty.call(parsed, 'dailyRecs')) {
    throw new Error(
      'The AI response is missing the required "dailyRecs" property.',
    );
  }

  if (!Object.prototype.hasOwnProperty.call(parsed, 'sections')) {
    throw new Error(
      'The AI response is missing the required "sections" property.',
    );
  }

  const dailyRecs: ExplorePlace[] = [];

  if (stage === 'initial') {
    /*
     * Groq sometimes returns fewer than 15. Keep whatever complete Daily Recs
     * it gave rather than failing: each one is filed under the category it
     * declares (falling back to its position in the requested order), and
     * each category is capped at 5. The app shows fewer cards for a short
     * category. Only an empty batch is an error, so the request is retried.
     */
    if (rawDaily.length === 0) {
      console.error('[Explore] Daily Recs came back empty:', {
        rootKeys: Object.keys(parsed),
        responsePreview: cleaned.slice(0, 20000),
      });

      throw new Error(
        'Daily Recs generation returned no recommendations. Check the Vercel logs for the raw Groq response.',
      );
    }

    if (rawDaily.length !== 15) {
      console.warn('[Explore] Daily Recs count mismatch, using what was returned:', {
        expected: 15,
        received: rawDaily.length,
      });
    }

    const positionalCategories: Category[] = [
      ...Array<Category>(5).fill('Travel'),
      ...Array<Category>(5).fill('Food'),
      ...Array<Category>(5).fill('Hang Out'),
    ];

    const perCategory: Record<Category, number> = {
      Travel: 0,
      Food: 0,
      'Hang Out': 0,
    };

    for (let index = 0; index < rawDaily.length; index += 1) {
      const rawPlace = rawDaily[index];

      const declared =
        isRecord(rawPlace) &&
        (rawPlace.category === 'Travel' ||
          rawPlace.category === 'Food' ||
          rawPlace.category === 'Hang Out')
          ? rawPlace.category
          : null;

      const category = declared ?? positionalCategories[index];

      // Past 15, or past 5 in one category: drop the extras.
      if (!category || perCategory[category] >= 5) continue;

      const validationError =
        getPlaceValidationError(rawPlace);

      const place = normalizePlace(
        rawPlace,
        category,
        index,
      );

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

      perCategory[category] += 1;
      dailyRecs.push(place);
    }
  } else if (rawDaily.length > 0) {
    throw new Error(
      `The ${stage} stage unexpectedly returned Daily Recs.`,
    );
  }

  const expectedIds = getStageSectionIds(stage);
  const sections: ExploreSection[] = [];

  for (const id of expectedIds) {
    const definition = SECTION_DEFINITIONS.find(
      (section) => section.id === id,
    );

    if (!definition) {
      throw new Error(
        `Missing section definition: ${id}`,
      );
    }

    const matchingSections = rawSections.filter(
      (section) =>
        isRecord(section) && section.id === id,
    );

    if (matchingSections.length !== 1) {
      console.error('[Explore] Section count mismatch:', {
        stage,
        sectionId: id,
        sectionTitle: definition.title,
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
      !Array.isArray(rawSection.places) ||
      rawSection.places.length !== 3
    ) {
      console.error('[Explore] Invalid section structure:', {
        sectionId: id,
        sectionTitle: definition.title,
        rawSection,
      });

      throw new Error(
        `The "${definition.title}" section must contain exactly 3 places.`,
      );
    }

    const places: ExplorePlace[] = [];

    for (
      let index = 0;
      index < rawSection.places.length;
      index += 1
    ) {
      const rawPlace = rawSection.places[index];

      const validationError =
        getPlaceValidationError(rawPlace);

      const place = normalizePlace(
        rawPlace,
        definition.category,
        index,
      );

      if (!place) {
        console.error('[Explore] Invalid section place:', {
          sectionId: id,
          sectionTitle: definition.title,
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

  if (rawSections.length !== expectedIds.length) {
    console.error('[Explore] Unexpected section count:', {
      stage,
      expected: expectedIds.length,
      received: rawSections.length,
      receivedIds: rawSections
        .filter(isRecord)
        .map((section) => section.id),
    });

    throw new Error(
      `The ${stage} stage returned unexpected or missing sections. Expected ${expectedIds.length}, received ${rawSections.length}.`,
    );
  }

  if (stage === 'additional') {
    sections.push(...createDevPickSections());
  }

  return {
    dailyRecs,
    sections,
  };
}

/* -------------------------------------------------------------------------- */
/* PIXABAY                                                                    */
/* -------------------------------------------------------------------------- */

function normalizeImageQuery(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 100);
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
      Date.now() +
      (image ? IMAGE_CACHE_TTL : EMPTY_CACHE_TTL),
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
      'Pixabay search failed:',
      response.status,
      errorText,
    );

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

  const imageUrl =
    photo?.largeImageURL ?? photo?.webformatURL;

  if (!photo || !imageUrl) {
    cacheImage(normalized, null);
    return null;
  }

  const username = photo.user;
  const userId = photo.user_id;

  const photographerUrl =
    username && typeof userId === 'number'
      ? `https://pixabay.com/users/${encodeURIComponent(
          username,
        )}-${userId}/`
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


function getImageFallbackQueries(place: ExplorePlace): string[] {
  const title = place.title.trim();
  const location = place.location.trim();
  const normalizedTitle = title.toLowerCase();

  const queries = [
    place.imageQuery ?? '',
    `${title} ${location}`,
  ];

  // Music-related experiences.
  if (
    normalizedTitle.includes('jazz') ||
    normalizedTitle.includes('music') ||
    normalizedTitle.includes('concert')
  ) {
    queries.push(
      `${location} jazz music`,
      `${location} live music musicians`,
      `${location} music performance`,
    );
  }

  // Art-related experiences.
  if (
    normalizedTitle.includes('canvas') ||
    normalizedTitle.includes('art') ||
    normalizedTitle.includes('painting') ||
    normalizedTitle.includes('workshop')
  ) {
    queries.push(
      `${location} art painting`,
      `${location} art gallery`,
      `${location} creative art workshop`,
    );
  }

  // Food-related recommendations.
  if (place.category === 'Food') {
    queries.push(
      `${title} food`,
      `${location} local food`,
      `${location} restaurant food`,
    );
  }

  // Travel-related recommendations.
  if (place.category === 'Travel') {
    queries.push(
      `${title} ${location} landmark`,
      `${location} scenic landscape`,
      `${location} travel destination`,
    );
  }

  // General Hang Out recommendations.
  if (place.category === 'Hang Out') {
    queries.push(
      `${title} ${location} experience`,
      `${location} attractions`,
      `${location} things to do`,
    );
  }

  // Remove empty and duplicate queries.
  return [
    ...new Set(
      queries
        .map(normalizeImageQuery)
        .filter(Boolean)
        .map((query) => query.trim()),
    ),
  ];
}

async function getPixabayImage(
  place: ExplorePlace,
): Promise<PixabayImage> {
  const queries = getImageFallbackQueries(place);

  for (const query of queries) {
    try {
      console.log('[Explore] Trying Pixabay image query:', {
        place: place.title,
        query,
      });

      const image = await searchPixabay(query);

      if (image?.imageUrl) {
        console.log('[Explore] Pixabay image found:', {
          place: place.title,
          query,
          imageUrl: image.imageUrl,
        });

        return image;
      }
    } catch (error) {
      console.error('[Explore] Pixabay query failed:', {
        place: place.title,
        query,
        error:
          error instanceof Error
            ? error.message
            : error,
      });
    }
  }

  throw new Error(
    `Pixabay could not find a suitable image for "${place.title}" (${place.location}). Tried ${queries.length} different image searches: ${queries.join('; ')}.`,
  );
}


async function attachImages(
  feed: ExploreFeed,
): Promise<ExploreFeed> {
  const places = [
    ...feed.dailyRecs,
    ...feed.sections.flatMap(
      (section) => section.places,
    ),
  ];

  if (places.length === 0) {
    throw new Error(
      'Cannot attach images because the generated feed is empty.',
    );
  }

  const unique = new Map<string, ExplorePlace>();

  for (const place of places) {
    const query = normalizeImageQuery(
      place.imageQuery ??
        `${place.title} ${place.location}`,
    ).toLowerCase();

    if (!query) {
      throw new Error(
        `Missing image query for "${place.title}".`,
      );
    }

    if (!unique.has(query)) {
      unique.set(query, place);
    }
  }

  const results = new Map<string, PixabayImage>();
  const jobs = [...unique.entries()];
  let nextJob = 0;

  const worker = async () => {
    while (true) {
      const index = nextJob++;

      if (index >= jobs.length) return;

      const [query, place] = jobs[index];

      const image = await getPixabayImage(place);

      if (!image.imageUrl) {
        throw new Error(
          `No image URL was returned for "${place.title}".`,
        );
      }

      results.set(query, image);
    }
  };

  await Promise.all(
    Array.from(
      {
        length: Math.min(6, jobs.length),
      },
      () => worker(),
    ),
  );

  for (const place of places) {
    const query = normalizeImageQuery(
      place.imageQuery ??
        `${place.title} ${place.location}`,
    ).toLowerCase();

    const image = results.get(query);

    if (!image?.imageUrl) {
      throw new Error(
        `Image attachment failed for "${place.title}".`,
      );
    }

    place.imageUrl = image.imageUrl;
    place.photographer = image.photographer;
    place.photographerUrl = image.photographerUrl;
    place.photoUrl = image.photoUrl;
  }

  const missingImages = places.filter(
    (place) =>
      typeof place.imageUrl !== 'string' ||
      !place.imageUrl.trim(),
  );

  if (missingImages.length > 0) {
    throw new Error(
      `Image verification failed. ${missingImages.length} places are missing images.`,
    );
  }

  console.log('ROMR: image attachment complete', {
    totalPlaces: places.length,
    imagesAttached: places.length,
  });

  return feed;
}

/* -------------------------------------------------------------------------- */
/* FINAL FEED VALIDATION                                                      */
/* -------------------------------------------------------------------------- */

function validateGeneratedFeed(
  feed: ExploreFeed,
  stage: Stage,
): void {
  const expectedIds = getStageSectionIds(stage);

  if (stage === 'initial' && feed.dailyRecs.length !== 15) {
    throw new Error(
      `Initial generation must contain 15 Daily Recs. Received ${feed.dailyRecs.length}.`,
    );
  }

  if (stage !== 'initial' && feed.dailyRecs.length !== 0) {
    throw new Error(
      `The ${stage} stage must not contain Daily Recs.`,
    );
  }

  const expectedSectionCount =
    expectedIds.length + (stage === 'additional' ? 3 : 0);

  if (feed.sections.length !== expectedSectionCount) {
    throw new Error(
      `The ${stage} stage must contain ${expectedSectionCount} sections. Received ${feed.sections.length}.`,
    );
  }

  for (const id of expectedIds) {
    const section = feed.sections.find(
      (item) => item.id === id,
    );

    if (!section) {
      throw new Error(
        `The generated feed is missing section "${id}".`,
      );
    }

    if (section.places.length !== 3) {
      throw new Error(
        `Section "${id}" must contain exactly 3 places.`,
      );
    }
  }

  if (stage === 'additional') {
    for (const devPick of DEV_PICKS) {
      const section = feed.sections.find(
        (item) => item.id === devPick.id,
      );

      if (!section || section.places.length !== 3) {
        throw new Error(
          `The Dev Picks section "${devPick.id}" is incomplete.`,
        );
      }
    }
  }

  const allPlaces = [
    ...feed.dailyRecs,
    ...feed.sections.flatMap(
      (section) => section.places,
    ),
  ];

  for (const place of allPlaces) {
    if (
      typeof place.imageUrl !== 'string' ||
      !place.imageUrl.trim()
    ) {
      throw new Error(
        `The place "${place.title}" is missing its image.`,
      );
    }
  }
}

/* -------------------------------------------------------------------------- */
/* GROQ REQUEST                                                               */
/* -------------------------------------------------------------------------- */

/*
 * The model occasionally returns a short batch (e.g. 13 Daily Recs instead of
 * 15). That's random, so a fresh attempt usually fixes it: try up to 3 times
 * before giving up. Still ONE Groq request per attempt, never split.
 */
const MAX_GROQ_ATTEMPTS = 3;

async function requestGroqFeed(
  apiKey: string,
  preferences: ExploreRequest,
): Promise<ExploreFeed> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_GROQ_ATTEMPTS; attempt += 1) {
    try {
      return await requestGroqFeedOnce(apiKey, preferences);
    } catch (error) {
      lastError = error;

      console.error(
        `[Explore] Groq attempt ${attempt}/${MAX_GROQ_ATTEMPTS} failed:`,
        error,
      );
    }
  }

  throw lastError;
}

async function requestGroqFeedOnce(
  apiKey: string,
  preferences: ExploreRequest,
): Promise<ExploreFeed> {
  const stage = preferences.stage;

  /*
   * IMPORTANT:
   * This function makes ONE Groq request for the supplied stage.
   *
   * The app has three separate requests:
   * 1. initial
   * 2. nearYou
   * 3. additional
   *
   * Do not split the initial stage into multiple Groq requests.
   */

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
                ? 'Generate the complete INITIAL Explore batch in this single request. Return exactly 15 fully populated Daily Rec objects in the required category order, plus all three initial sections with exactly three fully populated places each. Do not abbreviate objects or omit required fields.'
                : stage === 'nearYou'
                  ? 'Generate the complete NEAR YOU Explore batch in this single request. Return the three requested Near You sections, each containing exactly three fully populated places. Return an empty dailyRecs array.'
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

    throw new Error(
      'Groq returned an invalid API response.',
    );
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

    throw new Error(
      'The AI returned an empty Explore feed.',
    );
  }

  if (choice?.finish_reason === 'length') {
    console.error('[Explore] Groq hit its output token limit:', {
      stage,
      contentLength: content.length,
      contentPreview: content.slice(0, 20000),
    });

    throw new Error(
      'Groq reached its output token limit before completing this batch. Increase the output token allowance or reduce the amount of generated content.',
    );
  }

  /*
   * DIAGNOSTICS:
   * Inspect the actual Groq response before parsing and validation.
   */

  console.log(
    '[Explore] RAW GROQ CONTENT:',
    content.slice(0, 30000),
  );

  try {
    const parsedContent: unknown = JSON.parse(
      content
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim(),
    );

    if (isRecord(parsedContent)) {
      console.log('[Explore] GROQ ROOT KEYS:', {
        stage,
        keys: Object.keys(parsedContent),
      });

      console.log('[Explore] GROQ DAILY RECS DIAGNOSTIC:', {
        stage,
        dailyRecsExists: Object.prototype.hasOwnProperty.call(
          parsedContent,
          'dailyRecs',
        ),
        dailyRecsIsArray: Array.isArray(
          parsedContent.dailyRecs,
        ),
        dailyRecsCount: Array.isArray(
          parsedContent.dailyRecs,
        )
          ? parsedContent.dailyRecs.length
          : null,
        dailyRecsValue: parsedContent.dailyRecs,
      });

      console.log('[Explore] GROQ SECTIONS DIAGNOSTIC:', {
        stage,
        sectionsExists: Object.prototype.hasOwnProperty.call(
          parsedContent,
          'sections',
        ),
        sectionsIsArray: Array.isArray(
          parsedContent.sections,
        ),
        sectionsCount: Array.isArray(
          parsedContent.sections,
        )
          ? parsedContent.sections.length
          : null,
        sectionIds: Array.isArray(parsedContent.sections)
          ? parsedContent.sections
              .filter(isRecord)
              .map((section) => section.id)
          : [],
      });

      if (Array.isArray(parsedContent.dailyRecs)) {
        parsedContent.dailyRecs.forEach(
          (recommendation, index) => {
            const validationError =
              getPlaceValidationError(recommendation);

            if (validationError) {
              console.error(
                '[Explore] GROQ DAILY REC FIELD ERROR:',
                {
                  position: index + 1,
                  validationError,
                  recommendation,
                },
              );
            }
          },
        );
      }
    } else {
      console.error(
        '[Explore] Groq JSON root was not an object:',
        parsedContent,
      );
    }
  } catch (error) {
    console.error(
      '[Explore] Could not inspect Groq content as JSON:',
      error,
    );

    console.error(
      '[Explore] Unparsed Groq content:',
      content.slice(0, 30000),
    );
  }

  return parseFeed(content, stage);
}

/* -------------------------------------------------------------------------- */
/* API HANDLER                                                                */
/* -------------------------------------------------------------------------- */

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  res.setHeader(
    'Access-Control-Allow-Origin',
    '*',
  );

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
    return res
      .status(405)
      .json({ error: 'Method not allowed.' });
  }

  try {
    const preferences = validateRequest(req.body);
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

    console.log('ROMR: starting Explore generation', {
      stage: preferences.stage,
      homeCity: preferences.homeCity,
      homeCountry: preferences.homeCountry,
      destinations: preferences.destinations,
      travelScope: preferences.travelScope,
      travellerTypes: preferences.travellerTypes,
    });

    /*
     * STEP 1:
     * Make ONE Groq request for the requested stage.
     *
     * initial   = Daily Recs + initial sections
     * nearYou   = Near You sections
     * additional = additional sections + backend Dev Picks
     */

    const feed = await requestGroqFeed(
      apiKey,
      preferences,
    );

    /*
     * STEP 2:
     * Validate the generated recommendations before
     * attempting to attach images.
     */

    if (preferences.stage === 'initial') {
      if (feed.dailyRecs.length !== 15) {
        throw new Error(
          'Initial generation did not produce all 15 Daily Recs.',
        );
      }
    }

    /*
     * STEP 3:
     * Attach images to every generated place.
     *
     * For the additional stage, this includes all nine
     * hard-coded Dev Picks.
     */

    await attachImages(feed);

    /*
     * STEP 4:
     * Verify the complete response before sending it.
     */

    validateGeneratedFeed(
      feed,
      preferences.stage,
    );

    console.log('ROMR: Explore stage completed', {
      stage: preferences.stage,
      dailyRecs: feed.dailyRecs.length,
      sections: feed.sections.length,
      totalPlaces:
        feed.dailyRecs.length +
        feed.sections.reduce(
          (total, section) =>
            total + section.places.length,
          0,
        ),
      allImagesAttached: true,
    });

    return res.status(200).json({
      feed,
      stage: preferences.stage,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error(
      'Explore generation error:',
      error,
    );

    return res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : 'Something went wrong generating Explore.',
    });
  }
}

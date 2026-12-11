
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
  if (typeof value === 'string') return [value];

  if (!Array.isArray(value)) return [];

  return value.filter(
    (item): item is string => typeof item === 'string',
  );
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

  // Supports either direct preferences or an "onboarding" object.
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

function normalizePlace(
  value: unknown,
  category: Category,
  index: number,
): ExplorePlace | null {
  if (!isRecord(value)) return null;

  const title =
    typeof value.title === 'string'
      ? value.title.trim()
      : '';

  const location =
    typeof value.location === 'string'
      ? value.location.trim()
      : '';

  if (!title || !location) return null;

  const labels = getCategoryLabels(category);

  const highlights = Array.isArray(value.highlights)
    ? value.highlights.filter(
        (item): item is string =>
          typeof item === 'string' && !!item.trim(),
      )
    : [];

  const id =
    typeof value.id === 'string' && value.id.trim()
      ? value.id.trim()
      : `${category
          .toLowerCase()
          .replace(/\s+/g, '-')}-${index}-${title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}`;

  const description =
    typeof value.description === 'string'
      ? value.description.trim()
      : '';

  const detail =
    typeof value.detail === 'string'
      ? value.detail.trim()
      : description;

  const imageQuery =
    typeof value.imageQuery === 'string' &&
    value.imageQuery.trim()
      ? value.imageQuery.trim()
      : `${title}, ${location}`;

  return {
    id,
    title,
    detail,
    category,
    location,
    description,
    why:
      typeof value.why === 'string'
        ? value.why.trim()
        : '',
    bestTime:
      typeof value.bestTime === 'string'
        ? value.bestTime.trim()
        : '',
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
        ? value.action
        : undefined,
    developer:
      typeof value.developer === 'string'
        ? value.developer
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
  Generate exactly 3 different places.
`,
    )
    .join('');

  const dailyPrompt =
    stage === 'initial'
      ? 'Return exactly 15 dailyRecs: first 5 Travel, next 5 Food, final 5 Hang Out. Every daily recommendation needs action "Start Planning".'
      : 'Return dailyRecs as an empty array.';

  return `
You are ROMR, a worldwide travel and local-discovery recommendation engine.

Use the supplied onboarding preferences. Support destinations worldwide.
Do not assume default destinations.

Local prioritizes the supplied home city.
Domestic prioritizes the supplied home country.
International prioritizes places outside the supplied home country.

Do not invent precise addresses, opening hours, live availability, ratings, or current schedules.
Keep descriptions concise.
Every place must match its category.
imageQuery must describe a real recognizable place or photographic scene.

TRAVEL:
bestTime is a season or abbreviated months.
flightTime is an estimate from the supplied home city when possible.
flightTimeLabel is "Est. Flight time".
stay is a typical stay.
stayLabel is "Typical Stay".

FOOD:
bestTime is a useful dining time.
flightTime is a general wait estimate or "Varies".
flightTimeLabel is "Wait time".
stay is approximate cost per person or "Varies".
stayLabel is "Average cost".

HANG OUT:
bestTime is the best time to enjoy the activity.
flightTime is recommended duration.
flightTimeLabel is "Recommended duration".
stay is approximate cost or "Varies".
stayLabel is "Average cost".

REQUESTED SECTIONS:
${sectionsPrompt}

${dailyPrompt}

Return valid JSON only, using this structure:

{
  "dailyRecs": [],
  "sections": [
    {
      "id": "exact section ID",
      "title": "section title",
      "category": "Travel",
      "places": [
        {
          "id": "unique-id",
          "title": "Place name",
          "detail": "One concise sentence",
          "category": "Travel",
          "location": "City, Country",
          "description": "Useful description",
          "why": "Why this fits",
          "bestTime": "May-Oct",
          "flightTime": "2-3 hrs",
          "flightTimeLabel": "Est. Flight time",
          "stay": "2-3 days",
          "stayLabel": "Typical Stay",
          "highlights": ["Highlight one", "Highlight two"],
          "imageQuery": "Specific image search phrase"
        }
      ]
    }
  ]
}

Return only the requested section IDs.
Each requested section should contain up to 3 relevant places, ideally exactly 3.
Do not add unrelated sections.
For nearYou, prioritize the supplied home city and nearby area.
For initial, return 15 daily recommendations in the requested category order.
For nearYou and additional, dailyRecs must be an empty array.
Do not generate Dev Picks. The backend appends those separately.
For Food and Hang Out, use their respective fact labels rather than travel labels.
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
      'Groq returned invalid JSON:',
      cleaned.slice(0, 2500),
    );

    throw new Error('The AI returned invalid JSON.');
  }

  if (!isRecord(parsed)) {
    throw new Error(
      'Groq returned an unexpected Explore response.',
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
    const dailyCategories: Category[] = [
      ...Array<Category>(5).fill('Travel'),
      ...Array<Category>(5).fill('Food'),
      ...Array<Category>(5).fill('Hang Out'),
    ];

    for (
      let index = 0;
      index < Math.min(rawDaily.length, 15);
      index += 1
    ) {
      const category = dailyCategories[index];

      const place = normalizePlace(
        rawDaily[index],
        category,
        index,
      );

      if (place) {
        place.action =
          isRecord(rawDaily[index]) &&
          typeof rawDaily[index].action === 'string'
            ? rawDaily[index].action
            : 'Start Planning';

        dailyRecs.push(place);
      }
    }
  }

  /*
   * Always return the expected section containers for this stage.
   * Missing or invalid Groq places remain empty.
   * No replacement recommendations are inserted.
   */

  const expectedIds = getStageSectionIds(stage);

  const sections: ExploreSection[] = expectedIds.flatMap(
    (id) => {
      const definition = SECTION_DEFINITIONS.find(
        (section) => section.id === id,
      );

      if (!definition) return [];

      const rawSection = rawSections.find(
        (section) =>
          isRecord(section) && section.id === id,
      );

      const places: ExplorePlace[] =
        isRecord(rawSection) &&
        Array.isArray(rawSection.places)
          ? rawSection.places
              .map((place, index) =>
                normalizePlace(
                  place,
                  definition.category,
                  index,
                ),
              )
              .filter(
                (place): place is ExplorePlace =>
                  place !== null,
              )
              .slice(0, 3)
          : [];

      return [
        {
          id: definition.id,
          title: definition.title,
          subtitle: definition.subtitle,
          category: definition.category,
          refine: definition.refine,
          places,
        },
      ];
    },
  );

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

  if (!apiKey) return null;

  const url = new URL(PIXABAY_API_URL);

  url.searchParams.set('key', apiKey);
  url.searchParams.set('q', normalized);
  url.searchParams.set('image_type', 'photo');
  url.searchParams.set('orientation', 'horizontal');
  url.searchParams.set('safesearch', 'true');
  url.searchParams.set('per_page', '3');
  url.searchParams.set('min_width', '640');

  const response = await fetch(url.toString());

  if (!response.ok) {
    console.error(
      'Pixabay search failed:',
      response.status,
      await response.text(),
    );

    return null;
  }

  const data = (await response.json()) as {
    hits?: PixabayPhoto[];
  };

  const photo = data.hits?.[0];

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

async function getPixabayImage(
  place: ExplorePlace,
): Promise<PixabayImage | null> {
  const query = normalizeImageQuery(
    place.imageQuery ?? `${place.title}, ${place.location}`,
  );

  try {
    return await searchPixabay(query);
  } catch (error) {
    console.error('Pixabay request failed:', error);
    return null;
  }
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

  const unique = new Map<string, ExplorePlace>();

  for (const place of places) {
    const query = normalizeImageQuery(
      place.imageQuery ??
        `${place.title} ${place.location}`,
    ).toLowerCase();

    if (!unique.has(query)) {
      unique.set(query, place);
    }
  }

  const results = new Map<
    string,
    PixabayImage | null
  >();

  const jobs = [...unique.entries()];
  let nextJob = 0;

  const worker = async () => {
    while (true) {
      const index = nextJob++;

      if (index >= jobs.length) return;

      const [query, place] = jobs[index];

      results.set(
        query,
        await getPixabayImage(place),
      );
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

    const image = results.get(query) ?? null;

    place.imageUrl = image?.imageUrl ?? null;
    place.photographer =
      image?.photographer ?? null;
    place.photographerUrl =
      image?.photographerUrl ?? null;
    place.photoUrl = image?.photoUrl ?? null;
  }

  return feed;
}

/* -------------------------------------------------------------------------- */
/* GROQ REQUEST                                                               */
/* -------------------------------------------------------------------------- */

async function requestGroqFeed(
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
            instruction: `Generate only the ${stage} batch and return valid JSON.`,
          }),
        },
      ],
      response_format: {
        type: 'json_object',
      },
      include_reasoning: false,
      reasoning_effort: 'low',
      max_completion_tokens:
        stage === 'initial' ? 14000 : 6500,
      temperature: 0.4,
    }),
  });

  const responseText = await response.text();

  let result: GroqResponse;

  try {
    result = JSON.parse(responseText) as GroqResponse;
  } catch {
    console.error(
      'Groq returned a non-JSON API response:',
      responseText,
    );

    throw new Error(
      'Groq returned an invalid API response.',
    );
  }

  if (!response.ok) {
    console.error('Groq API error:', result);

    throw new Error(
      result.error?.message ??
        'Groq could not generate the Explore feed.',
    );
  }

  const choice = result.choices?.[0];
  const content = choice?.message?.content;

  console.log('Groq generation finished:', {
    stage,
    finishReason: choice?.finish_reason,
    contentLength: content?.length ?? 0,
  });

  if (!content?.trim()) {
    throw new Error(
      'The AI returned an empty Explore feed.',
    );
  }

  if (choice?.finish_reason === 'length') {
    throw new Error(
      'Groq reached its output token limit before completing this batch.',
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

    /*
     * No recommendation fallback is used here.
     * If Groq fails, the request returns an error.
     */

    const feed = await requestGroqFeed(
      apiKey,
      preferences,
    );

    try {
      await attachImages(feed);
    } catch (error) {
      console.error(
        'Explore image attachment failed:',
        error,
      );
    }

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


import type { VercelRequest, VercelResponse } from '@vercel/node';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const PIXABAY_API_URL = 'https://pixabay.com/api/';
const MODEL = 'openai/gpt-oss-120b';

const CATEGORIES = ['Travel', 'Food', 'Hang Out'] as const;

type Category = (typeof CATEGORIES)[number];
type Stage = 'initial' | 'additional';

type ExploreRequest = {
  destinations: string[];
  travelScope: string[];
  travellerTypes: string[];
  homeCity: string | null;
  homeCountry: string | null;
  stage: Stage;
};

type DevPickDefinition = {
  id: string;
  title: string;
  location: string;
  developer: string;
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
  devPicks?: DevPickDefinition[];
};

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
    id: 'travel-dev-picks',
    category: 'Travel',
    title: 'Dev Picks',
    subtitle: 'Travel spots handpicked by the ROMR developers.',
    refine: false,
    devPicks: [
      {
        id: 'dev-pick-travel-louis',
        title: 'Japan',
        location: 'Japan',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-travel-tofi',
        title: 'Cancún, Mexico',
        location: 'Cancún, Mexico',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-travel-ren',
        title: 'Poznań, Poland',
        location: 'Poznań, Poland',
        developer: 'Ren',
      },
    ],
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
    id: 'food-dev-picks',
    category: 'Food',
    title: 'Dev Picks',
    subtitle: 'Food spots and dishes handpicked by the ROMR developers.',
    refine: false,
    devPicks: [
      {
        id: 'dev-pick-food-louis',
        title: 'Tonkatsu Curry',
        location: 'Japan',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-food-tofi',
        title: 'Dubai Time Out Market',
        location: 'Dubai, United Arab Emirates',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-food-ren',
        title: 'Mang Inasal',
        location: 'Philippines',
        developer: 'Ren',
      },
    ],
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
    id: 'hangout-dev-picks',
    category: 'Hang Out',
    title: 'Dev Picks',
    subtitle: 'Places to explore and hang out, picked by the ROMR developers.',
    refine: false,
    devPicks: [
      {
        id: 'dev-pick-hangout-louis',
        title: 'Hasumi Tokyo',
        location: 'Tokyo, Japan',
        developer: 'Louis',
      },
      {
        id: 'dev-pick-hangout-tofi',
        title: 'Blue Lagoon',
        location: 'Grindavík, Iceland',
        developer: 'Tofi',
      },
      {
        id: 'dev-pick-hangout-ren',
        title: 'Praia do Flamengo',
        location: 'Rio de Janeiro, Brazil',
        developer: 'Ren',
      },
    ],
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

const ADDITIONAL_SECTION_IDS = [
  'travel-near-you',
  'travel-dev-picks',
  'travel-memorable-getaways',
  'food-near-you',
  'food-dev-picks',
  'food-unforgettable-meals',
  'hangout-near-you',
  'hangout-dev-picks',
  'hangout-relaxing-spaces',
];

const allowedScopes = ['Local', 'Domestic', 'International'];

const allowedTravellerTypes = [
  'Frequent Traveler',
  'Local Discovery Demon',
  'Sight Seer',
  'Experience Seeker',
  'Food Lover',
  'Entertainment Driven',
];

type PixabayPhoto = {
  largeImageURL?: string;
  webformatURL?: string;
  pageURL?: string;
  user?: string;
  user_id?: number;
};

type PixabaySearchResult = {
  hits?: PixabayPhoto[];
};

type PixabayImage = {
  imageUrl: string;
  photographer: string;
  photographerUrl: string;
  photoUrl: string;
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
    failed_generation?: string;
  };
};

const IMAGE_CACHE_TTL = 24 * 60 * 60 * 1000;
const EMPTY_CACHE_TTL = 15 * 60 * 1000;

const imageCache = new Map<
  string,
  {
    image: PixabayImage | null;
    expiresAt: number;
  }
>();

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

function normalizeList(value: unknown): string[] {
  if (typeof value === 'string') return [value];

  if (Array.isArray(value)) {
    return value.filter(
      (item): item is string => typeof item === 'string',
    );
  }

  return [];
}

function normalizeDestinations(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid destinations.');
  }

  return value
    .map((item) => {
      if (typeof item === 'string') {
        return item.trim();
      }

      if (item && typeof item === 'object') {
        const destination = item as Record<string, unknown>;

        if (typeof destination.name === 'string') {
          return destination.name.trim();
        }
      }

      throw new Error('Invalid destination format.');
    })
    .filter(Boolean);
}

function validateRequest(value: unknown): ExploreRequest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid onboarding preferences.');
  }

  const input = value as Record<string, unknown>;

  const destinations = normalizeDestinations(input.destinations);
  const travelScope = normalizeList(input.travelScope);
  const travellerTypes = normalizeList(input.travellerTypes);

  if (
    destinations.length > 5 ||
    destinations.some((item) => item.length > 120)
  ) {
    throw new Error('Invalid destinations.');
  }

  if (
    travelScope.length === 0 ||
    !travelScope.every((item) => allowedScopes.includes(item))
  ) {
    throw new Error('Invalid travel preferences.');
  }

  if (
    !travellerTypes.every((item) =>
      allowedTravellerTypes.includes(item),
    )
  ) {
    throw new Error('Invalid traveller types.');
  }

  const homeCity =
    typeof input.homeCity === 'string'
      ? input.homeCity.trim()
      : '';

  const homeCountry =
    typeof input.homeCountry === 'string'
      ? input.homeCountry.trim()
      : '';

  if (homeCity.length > 120 || homeCountry.length > 120) {
    throw new Error('Invalid home location.');
  }

  const stage: Stage =
    input.stage === 'additional' ? 'additional' : 'initial';

  if (
    input.stage !== undefined &&
    input.stage !== 'initial' &&
    input.stage !== 'additional'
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

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function normalizeCategory(value: unknown): Category | null {
  if (typeof value !== 'string') return null;

  const normalized = value.trim().toLowerCase();

  if (normalized === 'travel') return 'Travel';
  if (normalized === 'food') return 'Food';

  if (
    normalized === 'hang out' ||
    normalized === 'hangout' ||
    normalized === 'hang-out'
  ) {
    return 'Hang Out';
  }

  return null;
}

function getCategoryFactLabels(category: Category) {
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

/**
 * Converts full month names into short month names.
 * Only used for Travel bestTime values.
 *
 * Examples:
 * September-October -> Sep-Oct
 * May to October -> May to Oct
 * November - February -> Nov - Feb
 */
function shortenMonthNames(value: string): string {
  const monthAbbreviations: Record<string, string> = {
    January: 'Jan',
    February: 'Feb',
    March: 'Mar',
    April: 'Apr',
    May: 'May',
    June: 'Jun',
    July: 'Jul',
    August: 'Aug',
    September: 'Sep',
    October: 'Oct',
    November: 'Nov',
    December: 'Dec',
  };

  return value.replace(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi,
    (month) => {
      const matchingMonth = Object.keys(monthAbbreviations).find(
        (name) => name.toLowerCase() === month.toLowerCase(),
      );

      return matchingMonth
        ? monthAbbreviations[matchingMonth]
        : month;
    },
  );
}

function normalizePlace(
  value: unknown,
  category: Category,
  index: number,
  devPick?: DevPickDefinition,
): ExplorePlace | null {
  if (!isRecord(value)) return null;

  const generatedTitle =
    typeof value.title === 'string'
      ? value.title.trim()
      : '';

  const generatedLocation =
    typeof value.location === 'string'
      ? value.location.trim()
      : '';

  // Normal recommendations must contain a title and location.
  // Dev Picks use their fixed backend-defined title and location.
  if (!devPick && (!generatedTitle || !generatedLocation)) {
    return null;
  }

  const title = devPick?.title ?? generatedTitle;
  const location = devPick?.location ?? generatedLocation;

  const highlights = Array.isArray(value.highlights)
    ? value.highlights.filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0,
      )
    : [];

  const generatedId =
    `${category.toLowerCase().replace(/\s+/g, '-')}-${index}-${title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}`;

  const labels = getCategoryFactLabels(category);

  const rawBestTime =
    typeof value.bestTime === 'string' && value.bestTime.trim()
      ? value.bestTime.trim()
      : 'Check the local conditions.';

  // Shorten month names for Travel only.
  // Food and Hang Out bestTime values remain unchanged.
  const bestTime =
    category === 'Travel'
      ? shortenMonthNames(rawBestTime)
      : rawBestTime;

  const normalized: ExplorePlace = {
    // Stable IDs and developer credits for Dev Picks are enforced
    // by the backend instead of relying on model-generated values.
    id: devPick
      ? devPick.id
      : typeof value.id === 'string' && value.id.trim()
        ? value.id.trim()
        : generatedId,

    title,

    detail:
      typeof value.detail === 'string' && value.detail.trim()
        ? value.detail.trim()
        : `Discover ${title}.`,

    category,

    location,

    description:
      typeof value.description === 'string' &&
      value.description.trim()
        ? value.description.trim()
        : `Explore ${title} in ${location}.`,

    why:
      typeof value.why === 'string' && value.why.trim()
        ? value.why.trim()
        : 'A discovery worth exploring.',

    bestTime,

    highlights,

    imageQuery:
      typeof value.imageQuery === 'string' &&
      value.imageQuery.trim()
        ? value.imageQuery.trim()
        : `${title}, ${location}`,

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
  };

  if (devPick) {
    normalized.developer = devPick.developer;
  }

  if (typeof value.action === 'string') {
    normalized.action = value.action;
  }

  return normalized;
}

function getSectionInstructions(
  definitions: SectionDefinition[],
): string {
  return definitions
    .map((section) => {
      if (section.devPicks) {
        const fixedPicks = section.devPicks
          .map(
            (pick, index) => `
  ${index + 1}. EXACT PLACE: "${pick.title}"
     EXACT LOCATION: "${pick.location}"
     DEVELOPER: "${pick.developer}"
     REQUIRED ID: "${pick.id}"
     Do not substitute another place.
     Generate the description, detail, why, bestTime, facts, highlights, and imageQuery for this exact selection.`,
          )
          .join('\n');

        return `
- ID: "${section.id}"
  Category: "${section.category}"
  Fixed title: "${section.title}"
  Generate exactly 3 places in this exact order.
  This is a DEVELOPER PICKS section. The place names, locations, and order are fixed.
${fixedPicks}`;
      }

      return `
- ID: "${section.id}"
  Category: "${section.category}"
  Fixed title: "${section.title}"
  Generate exactly 3 places for this section.`;
    })
    .join('\n');
}

function getSystemPrompt(stage: Stage): string {
  const definitions =
    stage === 'initial'
      ? SECTION_DEFINITIONS.filter((section) =>
          INITIAL_SECTION_IDS.includes(section.id),
        )
      : SECTION_DEFINITIONS.filter((section) =>
          ADDITIONAL_SECTION_IDS.includes(section.id),
        );

  const sectionInstructions =
    getSectionInstructions(definitions);

  const dailyRecInstruction =
    stage === 'initial'
      ? `
DAILY RECOMMENDATIONS:
Return exactly 15 dailyRecs in this EXACT order:

- Items 1 to 5: Travel recommendations.
- Items 6 to 10: Food recommendations.
- Items 11 to 15: Hang Out recommendations.

IMPORTANT:
- Do not change this order.
- Every item must be a different place or experience.
- Each item must include action: "Start Planning".
- The backend assigns categories based on each item's position.
- Still include the correct category field in the JSON.
`
      : `
DAILY RECOMMENDATIONS:
- Return an empty dailyRecs array.
- Do not regenerate the Daily Recommendations from the initial request.
`;

  const devPickInstructions =
    stage === 'additional'
      ? `
DEV PICKS — IMPORTANT:
Three of the requested additional sections are developer-curated picks.

These selections are NOT suggestions. They are fixed editorial choices supplied by the ROMR development team.

For every Dev Picks section:
- Return exactly the three supplied selections.
- Keep the exact names.
- Keep the exact locations.
- Keep the exact order.
- Do not replace a selection with a similar place.
- Do not create a different restaurant, destination, or attraction.
- Do not invent a developer name.
- Generate useful, accurate descriptive content about the exact selected place.
- Make imageQuery specifically describe that selected place.
- The backend will enforce the names, locations, IDs, and developer credits.
- Return the three selections in the same order as the instructions.
`
      : '';

  return `
You are ROMR, a worldwide travel and local-discovery recommendation engine.

Generate personalized recommendations using the traveller's onboarding preferences.

PERSONALIZATION:
- Support every country and region worldwide.
- Never assume the traveller wants Japan, Korea, or any default destination.
- Treat selected destinations as interests, not the only places to recommend.
- Local: prioritize places near the supplied home city.
- Domestic: prioritize destinations within the supplied home country.
- International: prioritize destinations outside the home country.
- If multiple scopes are selected, include a sensible mix.
- Use traveller types to shape recommendations.
- Food Lover influences food recommendations.
- Sight Seer influences landmarks, nature, architecture, and viewpoints.
- Experience Seeker influences activities and distinctive experiences.
- Entertainment Driven influences music, performances, festivals, and nightlife.
- Local Discovery Demon influences independent places and less obvious discoveries.
- Frequent Traveler influences variety and trip-planning destinations.
- Do not invent precise addresses, opening hours, live availability, or current event schedules.
- Do not include ratings, rankings, popularity scores, or unsupported claims.
- Keep titles short and descriptions concise.
- Avoid repeating destinations or experiences, except where a fixed Dev Pick is explicitly requested.
- imageQuery must describe a real, recognizable place or a relevant photographic scene.
- Make imageQuery specific enough to find a relevant Pixabay photograph.
- Never include photographer names, URLs, or image URLs in imageQuery.

CATEGORY RULES:
- Use only Travel, Food, and Hang Out.
- Travel includes destinations, landmarks, nature, and sightseeing.
- Food includes restaurants, cafes, bakeries, markets, and local food experiences.
- Hang Out includes activities, entertainment, shopping areas, nightlife, and social experiences.
- Every place in a section must belong to that section's category.
- Never create a new category or section ID.

CATEGORY-SPECIFIC OVERVIEW FACTS:

TRAVEL:
- bestTime: best season or months to visit.
- MONTH FORMATTING IS REQUIRED: Always use abbreviated month names, never full month names.
- Use Jan, Feb, Mar, Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, and Dec.
- Examples: "May-Oct", "Sep-Nov", "Nov-Feb", or "Apr-Jun".
- Do not write "September-October", "November to February", or other full month names.
- Keep month ranges compact. Prefer "May-Oct" over "May to October".
- flightTime: realistic estimated travel or flight time from the supplied home city when possible. If the place is local, provide a short driving or transit estimate instead.
- flightTimeLabel: use "Est. Flight time" for flights or "Est. Travel time" for local journeys.
- stay: typical recommended length of stay, such as "2-3 days".
- stayLabel: "Typical Stay".

FOOD:
- bestTime: a useful time to visit or dine, such as "Breakfast", "Lunch", "Evenings", or a time range.
- flightTime: estimated waiting time for a table or food. Do not claim live wait times. Use a general estimate or "Varies".
- flightTimeLabel: "Wait time".
- stay: approximate average cost per person, such as "$15-25".
- stayLabel: "Average cost".

HANG OUT:
- bestTime: the best time or period to enjoy the activity or venue.
- flightTime: recommended time to spend there, such as "1-2 hrs" or "2-3 hrs".
- flightTimeLabel: "Recommended duration".
- stay: approximate cost per person, such as "Free", "$10-20", or "Varies".
- stayLabel: "Average cost".

IMPORTANT FACT RULES:
- These are general estimates, not live data.
- Do not fabricate exact prices or wait times when uncertain. Use "Varies" instead.
- Do not use travel-related facts for Food or Hang Out recommendations.
- Do not use hotel stay durations for Food or Hang Out recommendations.
- Keep each fact short enough to fit inside a compact three-column card.
- Always return all three fact values and their corresponding labels.

FIXED SECTION DESTINATIONS:
${sectionInstructions}

${devPickInstructions}

${dailyRecInstruction}

OUTPUT:
- Return valid JSON only.
- Do not use Markdown fences.
- Do not include explanations before or after the JSON.
- Return a "sections" array containing exactly the IDs listed above.
- Every section must contain exactly 3 places.
- Do not invent section titles. The backend supplies the permanent titles.
- Every place must include all required fields.
- Keep descriptions concise.

PLACE STRUCTURE:
{
  "id": "unique-place-id",
  "title": "Place name",
  "detail": "One concise sentence.",
  "category": "Travel",
  "location": "City, Country",
  "description": "Short useful description.",
  "why": "Why this matches the traveller.",
  "bestTime": "May-Oct",
  "flightTime": "16-20 hrs",
  "flightTimeLabel": "Est. Flight time",
  "stay": "2-3 days",
  "stayLabel": "Typical Stay",
  "highlights": ["Highlight one", "Highlight two"],
  "imageQuery": "Specific Pixabay search phrase"
}

For FOOD, use this same structure but:
- bestTime: a useful dining time.
- flightTime: estimated wait time.
- flightTimeLabel: "Wait time".
- stay: average cost per person.
- stayLabel: "Average cost".

For HANG OUT, use this same structure but:
- bestTime: best time to enjoy the activity.
- flightTime: recommended duration.
- flightTimeLabel: "Recommended duration".
- stay: average cost per person.
- stayLabel: "Average cost".

DAILY RECOMMENDATION STRUCTURE:
{
  "id": "unique-place-id",
  "title": "Short recommendation title",
  "detail": "One concise sentence.",
  "action": "Start Planning",
  "category": "Travel",
  "location": "City, Country",
  "description": "Short useful description.",
  "why": "Why this matches the traveller.",
  "bestTime": "May-Oct",
  "flightTime": "16-20 hrs",
  "flightTimeLabel": "Est. Flight time",
  "stay": "2-3 days",
  "stayLabel": "Typical Stay",
  "highlights": ["Highlight one", "Highlight two"],
  "imageQuery": "Specific Pixabay search phrase"
}

DEV PICKS PLACE STRUCTURE:
{
  "id": "the-required-id-from-the-section-instructions",
  "title": "the-exact-required-place-name",
  "detail": "One concise sentence about this exact place.",
  "category": "the-section-category",
  "location": "the-exact-required-location",
  "description": "Useful description of this exact selection.",
  "why": "Why this place is worth discovering.",
  "bestTime": "A useful time or season to visit.",
  "flightTime": "A category-appropriate estimate.",
  "flightTimeLabel": "The appropriate label.",
  "stay": "A category-appropriate estimate.",
  "stayLabel": "The appropriate label.",
  "highlights": ["Specific highlight one", "Specific highlight two"],
  "imageQuery": "A specific photograph search for this exact place."
}

FINAL CHECK:
- Return every requested section ID exactly once.
- Return exactly 3 places in every section.
- For the initial stage, return exactly 15 daily recommendations in the specified order.
- For the additional stage, return an empty dailyRecs array.
- Do not repeat the same place unnecessarily.
- Do not claim that a place is currently open or that an event is currently happening.
- Include category-appropriate overview facts for every place.
- For every Travel recommendation, use abbreviated month names only in bestTime.
- For Dev Picks, preserve all supplied place names, locations, and ordering.
`;
}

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
      'Groq returned invalid JSON:',
      cleaned.slice(0, 3000),
    );

    throw new Error('The AI returned invalid JSON.');
  }

  if (!isRecord(parsed)) {
    console.error('Invalid Explore response root:', {
      stage,
      parsedType: typeof parsed,
      preview: cleaned.slice(0, 3000),
    });

    throw new Error(
      'Groq returned JSON, but the root response is not an object.',
    );
  }

  if (
    !Array.isArray(parsed.dailyRecs) ||
    !Array.isArray(parsed.sections)
  ) {
    console.error('Invalid Explore response structure:', {
      stage,
      keys: Object.keys(parsed),
      dailyRecsType: Array.isArray(parsed.dailyRecs)
        ? 'array'
        : typeof parsed.dailyRecs,
      sectionsType: Array.isArray(parsed.sections)
        ? 'array'
        : typeof parsed.sections,
      preview: cleaned.slice(0, 5000),
    });

    throw new Error(
      'Groq returned an unexpected structure. Expected dailyRecs and sections arrays.',
    );
  }

  const expectedIds =
    stage === 'initial'
      ? INITIAL_SECTION_IDS
      : ADDITIONAL_SECTION_IDS;

  const rawDailyRecs: unknown[] = parsed.dailyRecs;
  const rawSections: unknown[] = parsed.sections;

  const dailyRecs: ExplorePlace[] = [];

  if (stage === 'initial') {
    if (rawDailyRecs.length < 15) {
      throw new Error(
        `Groq returned ${rawDailyRecs.length} daily recommendations; expected 15.`,
      );
    }

    const expectedDailyCategories: Category[] = [
      ...Array<Category>(5).fill('Travel'),
      ...Array<Category>(5).fill('Food'),
      ...Array<Category>(5).fill('Hang Out'),
    ];

    for (let index = 0; index < 15; index += 1) {
      const rawDailyRec = rawDailyRecs[index];
      const category = expectedDailyCategories[index];

      const place = normalizePlace(
        rawDailyRec,
        category,
        index,
      );

      if (!place) {
        console.error('Invalid daily recommendation:', {
          index,
          value: rawDailyRec,
        });

        throw new Error(
          `Daily recommendation ${index + 1} is missing a valid title or location.`,
        );
      }

      const action =
        isRecord(rawDailyRec) &&
        typeof rawDailyRec.action === 'string'
          ? rawDailyRec.action
          : 'Start Planning';

      dailyRecs.push({
        ...place,
        action,
      });
    }
  } else if (rawDailyRecs.length > 0) {
    console.warn(
      'Additional Explore generation returned daily recommendations. They will be ignored.',
    );
  }

  if (rawSections.length < expectedIds.length) {
    console.error('Not enough Explore sections:', {
      stage,
      expected: expectedIds.length,
      received: rawSections.length,
      returnedIds: rawSections.map((section) =>
        isRecord(section) ? section.id : typeof section,
      ),
    });

    throw new Error(
      `Groq returned ${rawSections.length} sections; expected ${expectedIds.length}.`,
    );
  }

  const sections: ExploreSection[] = [];

  for (const id of expectedIds) {
    const definition = SECTION_DEFINITIONS.find(
      (section) => section.id === id,
    );

    if (!definition) {
      throw new Error(`Unknown internal section ID: ${id}.`);
    }

    const rawSection = rawSections.find(
      (section) =>
        isRecord(section) && section.id === id,
    );

    if (!isRecord(rawSection)) {
      console.error('Missing Explore section:', {
        stage,
        expectedId: id,
        returnedIds: rawSections.map((section) =>
          isRecord(section) ? section.id : typeof section,
        ),
      });

      throw new Error(
        `Groq did not return the required section "${id}".`,
      );
    }

    const rawPlaces = Array.isArray(rawSection.places)
      ? rawSection.places
      : [];

    const places: ExplorePlace[] = [];

    if (definition.devPicks) {
      // Dev Picks must contain the exact three predefined entries.
      // The backend applies their fixed names, locations, IDs,
      // and developer credits regardless of model-generated values.
      if (rawPlaces.length < definition.devPicks.length) {
        throw new Error(
          `Groq returned only ${rawPlaces.length} Dev Picks for "${definition.title}". Expected ${definition.devPicks.length}.`,
        );
      }

      for (
        let index = 0;
        index < definition.devPicks.length;
        index += 1
      ) {
        const fixedPick = definition.devPicks[index];
        const rawPlace = rawPlaces[index];

        const place = normalizePlace(
          rawPlace,
          definition.category,
          index,
          fixedPick,
        );

        if (!place) {
          console.error('Invalid Dev Pick content:', {
            sectionId: id,
            developer: fixedPick.developer,
            title: fixedPick.title,
            value: rawPlace,
          });

          throw new Error(
            `Groq did not generate valid content for ${fixedPick.title} (${fixedPick.developer}).`,
          );
        }

        places.push(place);
      }
    } else {
      const normalizedPlaces = rawPlaces
        .map((place, index) =>
          normalizePlace(
            place,
            definition.category,
            index,
          ),
        )
        .filter(
          (place): place is ExplorePlace => place !== null,
        );

      if (normalizedPlaces.length < 3) {
        console.error('Invalid Explore section places:', {
          stage,
          sectionId: id,
          rawPlacesCount: rawPlaces.length,
          validPlacesCount: normalizedPlaces.length,
        });

        throw new Error(
          `Groq returned only ${normalizedPlaces.length} valid places for "${definition.title}". Expected 3.`,
        );
      }

      places.push(...normalizedPlaces.slice(0, 3));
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

  return {
    dailyRecs,
    sections,
  };
}

function normalizeImageQuery(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 100);
}

function getPixabayPhotographerUrl(
  username: string | undefined,
  userId: number | undefined,
): string {
  if (
    username &&
    typeof userId === 'number' &&
    Number.isFinite(userId)
  ) {
    return `https://pixabay.com/users/${encodeURIComponent(username)}-${userId}/`;
  }

  return 'https://pixabay.com/';
}

async function searchPixabay(
  query: string,
): Promise<PixabayImage | null> {
  const normalizedQuery = normalizeImageQuery(query);

  if (!normalizedQuery) return null;

  const cached = getCachedImage(normalizedQuery);

  if (cached !== undefined) return cached;

  const apiKey = process.env.PIXABAY_API_KEY;

  if (!apiKey) {
    console.error('PIXABAY_API_KEY is not configured.');
    return null;
  }

  const url = new URL(PIXABAY_API_URL);

  url.searchParams.set('key', apiKey);
  url.searchParams.set('q', normalizedQuery);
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

  const data = (await response.json()) as PixabaySearchResult;
  const photo = data.hits?.[0];

  if (!photo) {
    cacheImage(normalizedQuery, null);
    return null;
  }

  const imageUrl =
    photo.largeImageURL ?? photo.webformatURL;

  if (!imageUrl) {
    cacheImage(normalizedQuery, null);
    return null;
  }

  const image: PixabayImage = {
    imageUrl,
    photographer: photo.user ?? 'Pixabay contributor',
    photographerUrl: getPixabayPhotographerUrl(
      photo.user,
      photo.user_id,
    ),
    photoUrl: photo.pageURL ?? 'https://pixabay.com/',
  };

  cacheImage(normalizedQuery, image);

  return image;
}

async function getPixabayImage(
  imageQuery: string,
  title: string,
  location: string,
): Promise<PixabayImage | null> {
  const primaryQuery =
    normalizeImageQuery(imageQuery) ||
    normalizeImageQuery(`${title}, ${location}`);

  try {
    const primary = await searchPixabay(primaryQuery);

    if (primary) return primary;

    const fallbackQuery = normalizeImageQuery(
      `${title}, ${location}`,
    );

    if (
      fallbackQuery.toLowerCase() ===
      primaryQuery.toLowerCase()
    ) {
      return null;
    }

    return await searchPixabay(fallbackQuery);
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
    ...feed.sections.flatMap((section) => section.places),
  ];

  const uniquePlaces = new Map<string, ExplorePlace>();

  for (const place of places) {
    const query = normalizeImageQuery(
      place.imageQuery?.trim() ||
        `${place.title} ${place.location}`,
    ).toLowerCase();

    if (!uniquePlaces.has(query)) {
      uniquePlaces.set(query, place);
    }
  }

  const jobs = Array.from(uniquePlaces.entries());

  const imageResults = new Map<
    string,
    PixabayImage | null
  >();

  let nextJob = 0;

  const worker = async (): Promise<void> => {
    while (true) {
      const currentIndex = nextJob++;

      if (currentIndex >= jobs.length) return;

      const [query, place] = jobs[currentIndex];

      const image = await getPixabayImage(
        place.imageQuery ?? '',
        place.title,
        place.location,
      );

      imageResults.set(query, image);
    }
  };

  const workerCount = Math.min(6, jobs.length);

  await Promise.all(
    Array.from(
      { length: workerCount },
      () => worker(),
    ),
  );

  for (const place of places) {
    const query = normalizeImageQuery(
      place.imageQuery?.trim() ||
        `${place.title} ${place.location}`,
    ).toLowerCase();

    const image = imageResults.get(query) ?? null;

    place.imageUrl = image?.imageUrl ?? null;
    place.photographer = image?.photographer ?? null;
    place.photographerUrl =
      image?.photographerUrl ?? null;
    place.photoUrl = image?.photoUrl ?? null;
  }

  return feed;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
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

    const preferences = validateRequest(req.body);
    const stage = preferences.stage;

    const groqResponse = await fetch(GROQ_API_URL, {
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
                  ? 'Generate the initial Explore batch: 15 daily recommendations in the required order and exactly the three initial sections. Return only valid JSON.'
                  : 'Generate the nine additional sections: the six regular sections and all three Dev Picks sections. Each section must contain exactly three places. Preserve every fixed Dev Pick selection in its specified order. Return an empty dailyRecs array. Return valid JSON only.',
            }),
          },
        ],
        response_format: {
          type: 'json_object',
        },
        include_reasoning: false,
        reasoning_effort: 'low',
        max_completion_tokens:
          stage === 'initial' ? 12000 : 16000,
        temperature: 0.4,
      }),
    });

    const responseText = await groqResponse.text();

    let result: GroqResponse;

    try {
      result = JSON.parse(responseText) as GroqResponse;
    } catch {
      console.error(
        'Groq returned a non-JSON API response:',
        responseText,
      );

      return res.status(502).json({
        error: 'Groq returned an invalid API response.',
      });
    }

    if (!groqResponse.ok) {
      console.error(
        'Groq Explore API error:',
        JSON.stringify(result, null, 2),
      );

      return res.status(502).json({
        error:
          result.error?.message ??
          'Groq could not generate the Explore feed.',
        details:
          result.error?.failed_generation ?? null,
      });
    }

    const choice = result.choices?.[0];
    const content = choice?.message?.content;
    const finishReason = choice?.finish_reason;

    console.log('Groq generation finished:', {
      stage,
      finishReason,
      contentLength:
        typeof content === 'string'
          ? content.length
          : 0,
    });

    if (
      typeof content !== 'string' ||
      !content.trim()
    ) {
      console.error(
        'Groq returned no message content:',
        JSON.stringify(result).slice(0, 5000),
      );

      throw new Error(
        'The AI returned an empty Explore feed.',
      );
    }

    if (finishReason === 'length') {
      console.error(
        'Groq output was truncated:',
        content.slice(-2000),
      );

      throw new Error(
        'Groq reached its output token limit before completing this Explore batch. Please try again.',
      );
    }

    const feed = parseFeed(content, stage);

    await attachImages(feed);

    return res.status(200).json({
      feed,
      stage,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Explore generation error:', error);

    return res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : 'Something went wrong generating Explore.',
    });
  }
}

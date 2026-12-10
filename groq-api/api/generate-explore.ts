
import type { VercelRequest, VercelResponse } from '@vercel/node';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const UNSPLASH_API_URL = 'https://api.unsplash.com/search/photos';
const MODEL = 'openai/gpt-oss-120b';

const CATEGORIES = ['Travel', 'Food', 'Hang Out'] as const;

type Category = (typeof CATEGORIES)[number];

type ExploreRequest = {
  destinations: string[];
  travelScope: string[];
  travellerTypes: string[];
  homeCity: string | null;
  homeCountry: string | null;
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
  imageQuery?: string;
  action?: string;
  flightTime?: string;
  stay?: string;
  imageUrl?: string | null;
  photographer?: string | null;
  photographerUrl?: string | null;
  photoUrl?: string | null;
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

type UnsplashPhoto = {
  urls?: {
    regular?: string;
  };
  links?: {
    html?: string;
  };
  user?: {
    name?: string;
    links?: {
      html?: string;
    };
  };
};

type UnsplashSearchResult = {
  results?: UnsplashPhoto[];
};

type UnsplashImage = {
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

const SYSTEM_PROMPT = `
You are ROMR, a worldwide travel and local-discovery recommendation engine.

Generate a personalized Explore feed using the traveller's onboarding preferences.

PERSONALIZATION RULES:
- Support every country and region worldwide.
- Never assume the traveller wants Japan, Korea, or any default destination.
- Treat selected destinations as interests, not the only places you can recommend.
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
- Avoid repeating destinations or experiences.
- imageQuery must describe a real, recognizable place or the type of scene to search for.
- Make imageQuery specific enough to find a relevant photograph on Unsplash.
- Do not put photographer names, URLs, or image URLs in imageQuery.

CATEGORY REQUIREMENTS:
- Use only Travel, Food, and Hang Out.
- Generate content for ALL THREE categories.
- Do not leave any category empty.
- Travel includes destinations, landmarks, nature, and sightseeing.
- Food includes restaurants, cafes, bakeries, markets, and local food experiences.
- Hang Out includes activities, entertainment, shopping areas, nightlife, and social experiences.

OUTPUT REQUIREMENTS:
- Return valid JSON only.
- Do not use Markdown fences.
- Do not include explanations before or after the JSON.
- Do not omit any required fields.
- Keep all descriptions concise to avoid unnecessarily large output.

Use this exact structure:

{
  "dailyRecs": [
    {
      "id": "unique-id",
      "title": "Short recommendation title",
      "detail": "One concise sentence.",
      "action": "Start Planning",
      "category": "Travel",
      "location": "City, Country",
      "description": "Short useful description.",
      "why": "Why this matches the traveller.",
      "bestTime": "General recommended season or period.",
      "flightTime": "",
      "stay": "",
      "highlights": ["Highlight one", "Highlight two"],
      "imageQuery": "Specific Unsplash search phrase"
    }
  ],
  "sections": [
    {
      "id": "unique-section-id",
      "title": "A creative, relevant section title",
      "subtitle": "A short section description.",
      "category": "Travel",
      "refine": true,
      "places": [
        {
          "id": "unique-place-id",
          "title": "Place name",
          "detail": "One concise sentence.",
          "category": "Travel",
          "location": "City, Country",
          "description": "Short useful description.",
          "why": "Why this matches the traveller.",
          "bestTime": "General recommended period.",
          "highlights": ["Highlight one", "Highlight two"],
          "imageQuery": "Specific Unsplash search phrase"
        }
      ]
    }
  ]
}

EXACT CONTENT QUANTITIES:
- Return exactly 15 dailyRecs: 5 Travel, 5 Food, and 5 Hang Out.
- Return exactly 6 sections: 2 Travel, 2 Food, and 2 Hang Out.
- Return exactly 3 places in every section.
- Every place in a section must have the same category as its parent section.
- Set refine to true for one section in each category and false for the other.
- Generate natural, distinctive section titles.
- Do not use the same section titles every time.
- Do not repeat the same place in dailyRecs and sections excessively.
- Keep descriptions and subtitles brief.
- Use a varied mixture of well-known destinations and less-obvious discoveries.
- Do not claim that a place is currently open or that an event is currently happening.

IMPORTANT:
The required output contains 33 places in total.
Complete every array before finishing the response.
`;

const allowedScopes = ['Local', 'Domestic', 'International'];

const allowedTravellerTypes = [
  'Frequent Traveler',
  'Local Discovery Demon',
  'Sight Seer',
  'Experience Seeker',
  'Food Lover',
  'Entertainment Driven',
];

function normalizeList(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }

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

  return {
    destinations,
    travelScope,
    travellerTypes,
    homeCity: homeCity || null,
    homeCountry: homeCountry || null,
  };
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === 'string')
  );
}

function validatePlace(
  place: unknown,
  category: Category,
): place is ExplorePlace {
  if (!place || typeof place !== 'object' || Array.isArray(place)) {
    return false;
  }

  const item = place as Record<string, unknown>;

  return (
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.title === 'string' &&
    item.title.trim().length > 0 &&
    typeof item.detail === 'string' &&
    item.category === category &&
    typeof item.location === 'string' &&
    typeof item.description === 'string' &&
    typeof item.why === 'string' &&
    typeof item.bestTime === 'string' &&
    isStringArray(item.highlights) &&
    (item.imageQuery === undefined ||
      typeof item.imageQuery === 'string')
  );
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

function getCategoryCount(
  items: unknown[],
  category: Category,
): number {
  return items.filter(
    (item) => isRecord(item) && item.category === category,
  ).length;
}

function parseFeed(content: string): ExploreFeed {
  const cleaned = content
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  let parsed: unknown;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    console.error('Groq returned invalid JSON:', cleaned.slice(-1500));
    throw new Error('The AI returned invalid JSON.');
  }

  if (!isRecord(parsed)) {
    throw new Error('The AI returned an invalid Explore feed.');
  }

  const rawDailyRecs = parsed.dailyRecs;
  const rawSections = parsed.sections;

  if (
    !Array.isArray(rawDailyRecs) ||
    !Array.isArray(rawSections)
  ) {
    throw new Error('The AI returned an invalid Explore feed.');
  }

  // Explicitly narrow the arrays to avoid TypeScript unknown errors.
  const dailyRecs: unknown[] = rawDailyRecs;
  const sections: unknown[] = rawSections;

  if (dailyRecs.length !== 15 || sections.length !== 6) {
    console.error('Incomplete Explore feed:', {
      dailyRecs: {
        count: dailyRecs.length,
        byCategory: CATEGORIES.map((category) => ({
          category,
          count: getCategoryCount(dailyRecs, category),
        })),
      },
      sections: {
        count: sections.length,
        byCategory: CATEGORIES.map((category) => ({
          category,
          count: getCategoryCount(sections, category),
        })),
      },
    });

    throw new Error(
      `Incomplete Explore content: received ${dailyRecs.length}/15 recommendations and ${sections.length}/6 sections.`,
    );
  }

  for (const category of CATEGORIES) {
    const categoryRecs = dailyRecs.filter(
      (rec) => isRecord(rec) && rec.category === category,
    );

    const categorySections = sections.filter(
      (section) =>
        isRecord(section) && section.category === category,
    );

    if (categoryRecs.length !== 5 || categorySections.length !== 2) {
      throw new Error(
        `The AI returned incomplete ${category} content.`,
      );
    }

    if (
      !categoryRecs.every((rec) => validatePlace(rec, category))
    ) {
      throw new Error(
        `Invalid daily recommendations for ${category}.`,
      );
    }

    let refineCount = 0;

    for (const section of categorySections) {
      if (!isRecord(section)) {
        throw new Error(
          `Invalid generated section for ${category}.`,
        );
      }

      const item = section;

      if (
        typeof item.id !== 'string' ||
        item.id.trim().length === 0 ||
        typeof item.title !== 'string' ||
        item.title.trim().length === 0 ||
        typeof item.subtitle !== 'string' ||
        typeof item.refine !== 'boolean' ||
        !Array.isArray(item.places) ||
        item.places.length !== 3 ||
        !item.places.every((place) =>
          validatePlace(place, category),
        )
      ) {
        throw new Error(
          `Invalid generated section for ${category}.`,
        );
      }

      if (item.refine) {
        refineCount += 1;
      }
    }

    if (refineCount !== 1) {
      throw new Error(
        `Each ${category} category must have exactly one Refine section.`,
      );
    }
  }

  return {
    dailyRecs: dailyRecs as ExplorePlace[],
    sections: sections as ExploreSection[],
  };
}

function addUnsplashAttributionParams(value: string): string {
  try {
    const url = new URL(value);

    url.searchParams.set('utm_source', 'romr');
    url.searchParams.set('utm_medium', 'referral');

    return url.toString();
  } catch {
    return value;
  }
}

async function getUnsplashImage(
  imageQuery: string,
  title: string,
  location: string,
): Promise<UnsplashImage | null> {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY;

  if (!accessKey) {
    console.warn('UNSPLASH_ACCESS_KEY is not configured.');
    return null;
  }

  const query =
    imageQuery.trim() || `${title} ${location}`.trim();

  const url = new URL(UNSPLASH_API_URL);

  url.searchParams.set('query', query);
  url.searchParams.set('per_page', '1');
  url.searchParams.set('orientation', 'landscape');
  url.searchParams.set('content_filter', 'high');

  try {
    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        'Accept-Version': 'v1',
      },
    });

    if (!response.ok) {
      console.error(
        'Unsplash search failed:',
        response.status,
        await response.text(),
      );

      return null;
    }

    const data = (await response.json()) as UnsplashSearchResult;
    const photo = data.results?.[0];

    if (!photo?.urls?.regular) {
      return null;
    }

    const photographerUrl =
      photo.user?.links?.html ?? 'https://unsplash.com/';

    const photoUrl =
      photo.links?.html ?? 'https://unsplash.com/';

    return {
      imageUrl: photo.urls.regular,
      photographer:
        photo.user?.name ?? 'Unsplash photographer',
      photographerUrl:
        addUnsplashAttributionParams(photographerUrl),
      photoUrl: addUnsplashAttributionParams(photoUrl),
    };
  } catch (error) {
    console.error('Unsplash request failed:', error);
    return null;
  }
}

async function attachImages(feed: ExploreFeed): Promise<ExploreFeed> {
  const places = [
    ...feed.dailyRecs,
    ...feed.sections.flatMap((section) => section.places),
  ];

  const uniquePlaces = new Map<string, ExplorePlace>();

  for (const place of places) {
    const query = (
      place.imageQuery?.trim() ||
      `${place.title} ${place.location}`
    )
      .toLowerCase()
      .replace(/\s+/g, ' ');

    if (!uniquePlaces.has(query)) {
      uniquePlaces.set(query, place);
    }
  }

  const imageResults = new Map<string, UnsplashImage | null>();
  const jobs = Array.from(uniquePlaces.entries());

  let nextJob = 0;

  const worker = async (): Promise<void> => {
    while (nextJob < jobs.length) {
      const currentIndex = nextJob++;
      const [query, place] = jobs[currentIndex];

      const image = await getUnsplashImage(
        place.imageQuery ?? '',
        place.title,
        place.location,
      );

      imageResults.set(query, image);
    }
  };

  const workerCount = Math.min(4, jobs.length);

  await Promise.all(
    Array.from({ length: workerCount }, () => worker()),
  );

  for (const place of places) {
    const query = (
      place.imageQuery?.trim() ||
      `${place.title} ${place.location}`
    )
      .toLowerCase()
      .replace(/\s+/g, ' ');

    const image = imageResults.get(query) ?? null;

    place.imageUrl = image?.imageUrl ?? null;
    place.photographer = image?.photographer ?? null;
    place.photographerUrl = image?.photographerUrl ?? null;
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

    const preferences = validateRequest(req.body);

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
            content: SYSTEM_PROMPT,
          },
          {
            role: 'user',
            content: JSON.stringify({
              onboardingPreferences: preferences,
              instruction:
                'Generate all 15 daily recommendations and all 6 sections with 3 places each. Follow the exact requested quantities. Return only valid JSON.',
            }),
          },
        ],
        response_format: {
          type: 'json_object',
        },
        include_reasoning: false,
        reasoning_effort: 'low',
        max_completion_tokens: 16000,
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
        details: result.error?.failed_generation ?? null,
      });
    }

    const choice = result.choices?.[0];
    const content = choice?.message?.content;
    const finishReason = choice?.finish_reason;

    console.log('Groq generation finished:', {
      finishReason,
      contentLength:
        typeof content === 'string' ? content.length : 0,
    });

    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('The AI returned an empty Explore feed.');
    }

    if (finishReason === 'length') {
      throw new Error(
        'Groq reached its output token limit before completing the Explore feed. Try again or reduce the amount of generated content.',
      );
    }

    const feed = parseFeed(content);

    // Unsplash is optional. Image failures do not invalidate the feed.
    await attachImages(feed);

    return res.status(200).json({
      feed,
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

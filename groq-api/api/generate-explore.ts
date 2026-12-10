
import type { VercelRequest, VercelResponse } from '@vercel/node';

const GROQ_API_URL =
  'https://api.groq.com/openai/v1/chat/completions';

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

CATEGORY REQUIREMENTS:
- Use only Travel, Food, and Hang Out.
- Generate content for ALL THREE categories.
- Do not leave any category empty.
- Travel includes destinations, landmarks, nature, and sightseeing.
- Food includes restaurants, cafes, bakeries, markets, and local food experiences.
- Hang Out includes activities, entertainment, shopping areas, nightlife, and social experiences.

RETURN VALID JSON ONLY.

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
      "imageQuery": "Concise image-search phrase"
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
          "imageQuery": "Concise image-search phrase"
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
- Generate natural, distinctive section titles. Examples of possible styles include "Newly Discovered", "Worth the Detour", "Hidden in Plain Sight", and "A Taste of Somewhere".
- Do not use the same section titles every time.
- Do not repeat the same place in dailyRecs and sections excessively.
- Keep descriptions and subtitles brief.
- Use a varied mixture of well-known destinations and less-obvious discoveries.
- Do not claim that a place is currently open or that an event is currently happening.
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

  return value.map((item) => {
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
  }).filter(Boolean);
}

function validateRequest(value: unknown): ExploreRequest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid onboarding preferences.');
  }

  const input = value as Record<string, unknown>;

  const destinations = normalizeDestinations(input.destinations);
  const travelScope = normalizeList(input.travelScope);
  const travellerTypes = normalizeList(input.travellerTypes);

  if (destinations.length > 5 || destinations.some((item) => item.length > 120)) {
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

function isCategory(value: unknown): value is Category {
  return CATEGORIES.includes(value as Category);
}

function validatePlace(place: any, category: Category): boolean {
  return (
    place &&
    typeof place === 'object' &&
    typeof place.id === 'string' &&
    typeof place.title === 'string' &&
    typeof place.detail === 'string' &&
    place.category === category &&
    typeof place.location === 'string' &&
    typeof place.description === 'string' &&
    typeof place.why === 'string' &&
    typeof place.bestTime === 'string' &&
    Array.isArray(place.highlights)
  );
}

function parseFeed(content: string) {
  const cleaned = content
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  const parsed = JSON.parse(cleaned);

  if (
    !parsed ||
    !Array.isArray(parsed.dailyRecs) ||
    !Array.isArray(parsed.sections)
  ) {
    throw new Error('The AI returned an invalid Explore feed.');
  }

  if (parsed.dailyRecs.length !== 15 || parsed.sections.length !== 6) {
    throw new Error('The AI returned incomplete Explore content.');
  }

  for (const category of CATEGORIES) {
    const recs = parsed.dailyRecs.filter(
      (rec: any) => rec.category === category,
    );

    const sections = parsed.sections.filter(
      (section: any) => section.category === category,
    );

    if (recs.length !== 5 || sections.length !== 2) {
      throw new Error(`The AI returned incomplete ${category} content.`);
    }

    if (!recs.every((rec: any) => validatePlace(rec, category))) {
      throw new Error(`Invalid daily recommendations for ${category}.`);
    }

    for (const section of sections) {
      if (
        typeof section.id !== 'string' ||
        typeof section.title !== 'string' ||
        typeof section.subtitle !== 'string' ||
        typeof section.refine !== 'boolean' ||
        !Array.isArray(section.places) ||
        section.places.length !== 3 ||
        !section.places.every((place: any) =>
          validatePlace(place, category),
        )
      ) {
        throw new Error(`Invalid generated section for ${category}.`);
      }
    }
  }

  return parsed;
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
                'Generate the complete personalized ROMR Explore feed. Follow every category and quantity requirement.',
            }),
          },
        ],
        response_format: {
          type: 'json_object',
        },
        max_tokens: 10000,
        temperature: 0.8,
      }),
    });

    const result = await groqResponse.json();

    if (!groqResponse.ok) {
      console.error('Groq Explore error:', result);

      return res.status(502).json({
        error:
          result?.error?.message ??
          'Groq could not generate the Explore feed.',
      });
    }

    const content = result.choices?.[0]?.message?.content;

    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('The AI returned an empty Explore feed.');
    }

    const feed = parseFeed(content);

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

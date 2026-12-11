
import type { VercelRequest, VercelResponse } from '@vercel/node';

const GOOGLE_PLACES_URL =
  'https://places.googleapis.com/v1/places:searchText';

const GROQ_API_URL =
  'https://api.groq.com/openai/v1/chat/completions';

const MODEL = 'openai/gpt-oss-120b';

type GoogleLocalizedText = {
  text?: string;
  languageCode?: string;
};

type GoogleAuthor = {
  displayName?: string;
  uri?: string;
  photoUri?: string;
};

type GoogleReview = {
  rating?: number;
  text?: GoogleLocalizedText;
  relativePublishTimeDescription?: string;
  authorAttribution?: GoogleAuthor;
  googleMapsUri?: string;
  flagContentUri?: string;
};

type GooglePlace = {
  id?: string;
  displayName?: GoogleLocalizedText;
  formattedAddress?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: GoogleReview[];
};

type GoogleSearchResponse = {
  places?: GooglePlace[];
  error?: {
    message?: string;
  };
};

type GroqResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
};

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function cleanString(value: unknown, maxLength = 160): string {
  return typeof value === 'string'
    ? value.trim().slice(0, maxLength)
    : '';
}

function normalizeReview(review: GoogleReview) {
  const author = review.authorAttribution;

  return {
    username: cleanString(author?.displayName, 100) || 'Google user',
    reviewerCount: null,
    when:
      cleanString(review.relativePublishTimeDescription, 80) ||
      'Date unavailable',
    text: cleanString(review.text?.text, 3000),
    rating:
      typeof review.rating === 'number'
        ? Math.max(1, Math.min(5, review.rating))
        : null,
    authorUri: cleanString(author?.uri, 1000),
    authorPhotoUri: cleanString(author?.photoUri, 1000),
    googleMapsUri: cleanString(review.googleMapsUri, 1000),
    flagContentUri: cleanString(review.flagContentUri, 1000),
  };
}

async function createRomieSummary(
  reviews: ReturnType<typeof normalizeReview>[],
  placeName: string,
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey || reviews.length === 0) {
    return reviews.length === 0
      ? 'There are not enough public Google reviews available for Romie to summarize yet.'
      : 'Romie could not generate a summary right now. You can still read the visitor reviews below.';
  }

  const reviewText = reviews
    .filter((review) => review.text)
    .map((review) => ({
      rating: review.rating,
      text: review.text,
    }));

  if (reviewText.length === 0) {
    return 'The available Google reviews do not contain enough written feedback for a summary yet.';
  }

  try {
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
            content:
              'You are Romie, a helpful travel companion. Summarize only the visitor feedback supplied to you. Identify recurring positive points and criticisms when supported. Do not invent facts, experiences, ratings, or details. If the reviews are mixed, say so. Write 2-3 concise sentences. Do not claim that a small sample represents every visitor.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              place: placeName,
              source: 'Google visitor reviews',
              reviews: reviewText,
              instruction:
                'Write a concise, balanced summary based only on these reviews.',
            }),
          },
        ],
        max_completion_tokens: 250,
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      console.error(
        'Romie review summary failed:',
        response.status,
        await response.text(),
      );

      return 'Romie could not generate a summary right now. You can still read the visitor reviews below.';
    }

    const result = (await response.json()) as GroqResponse;
    const summary = result.choices?.[0]?.message?.content?.trim();

    return summary ||
      'Romie could not generate a summary right now. You can still read the visitor reviews below.';
  } catch (error) {
    console.error('Romie summary request failed:', error);

    return 'Romie could not generate a summary right now. You can still read the visitor reviews below.';
  }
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
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: 'Google Places API key is not configured.',
      });
    }

    if (!isRecord(req.body)) {
      return res.status(400).json({
        error: 'Invalid request body.',
      });
    }

    const placeName = cleanString(req.body.placeName, 160);
    const location = cleanString(req.body.location, 160);

    if (!placeName || !location) {
      return res.status(400).json({
        error: 'A place name and location are required.',
      });
    }

    const googleResponse = await fetch(GOOGLE_PLACES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': [
          'places.id',
          'places.displayName',
          'places.formattedAddress',
          'places.rating',
          'places.userRatingCount',
          'places.googleMapsUri',
          'places.reviews',
        ].join(','),
      },
      body: JSON.stringify({
        textQuery: `${placeName}, ${location}`,
        pageSize: 1,
        languageCode: 'en',
      }),
    });

    const googleText = await googleResponse.text();

    let googleData: GoogleSearchResponse;

    try {
      googleData = JSON.parse(googleText) as GoogleSearchResponse;
    } catch {
      console.error('Google returned invalid JSON:', googleText);

      return res.status(502).json({
        error: 'Google Places returned an invalid response.',
      });
    }

    if (!googleResponse.ok) {
      console.error(
        'Google Places API error:',
        googleResponse.status,
        googleData,
      );

      return res.status(502).json({
        error:
          googleData.error?.message ??
          'Google Places could not retrieve reviews.',
      });
    }

    const place = googleData.places?.[0];

    if (!place) {
      return res.status(404).json({
        error: 'No matching Google place was found.',
      });
    }

    const items = (place.reviews ?? [])
      .map(normalizeReview)
      .filter((review) => review.text || review.authorUri);

    const rating =
      typeof place.rating === 'number'
        ? place.rating.toFixed(1)
        : '—';

    const count =
      typeof place.userRatingCount === 'number'
        ? place.userRatingCount.toLocaleString('en-US')
        : '0';

    const summary = await createRomieSummary(
      items,
      place.displayName?.text ?? placeName,
    );

    return res.status(200).json({
      place: {
        id: place.id ?? '',
        name: place.displayName?.text ?? placeName,
        address: place.formattedAddress ?? location,
        rating,
        count,
        googleMapsUri: place.googleMapsUri ?? '',
      },
      reviews: {
        rating,
        count,
        summary,
        items,
      },
      source: 'Google Maps',
      reviewOrder: 'Reviews are ordered by Google by relevance.',
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Place reviews endpoint error:', error);

    return res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : 'Something went wrong retrieving place reviews.',
    });
  }
}

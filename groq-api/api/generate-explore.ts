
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

type DevPickDefinition = {
  id: string;
  title: string;
  location: string;
  developer: string;
  detail: string;
  description: string;
  why: string;
  bestTime: string;
  flightTime: string;
  flightTimeLabel: string;
  stay: string;
  stayLabel: string;
  highlights: string[];
  imageQuery: string;
};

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

/* -------------------------------------------------------------------------- */
/* FIXED DEV PICKS                                                            */
/* -------------------------------------------------------------------------- */

const DEV_PICK_SECTIONS: Array<{
  id: string;
  category: Category;
  title: string;
  subtitle: string;
  picks: DevPickDefinition[];
}> = [
  {
    id: 'travel-dev-picks',
    category: 'Travel',
    title: 'Dev Picks',
    subtitle: 'Travel spots handpicked by the ROMR developers.',
    picks: [
      {
        id: 'dev-pick-travel-louis',
        title: 'Japan',
        location: 'Japan',
        developer: 'Louis',
        detail: 'A destination full of culture, food, and unforgettable places.',
        description: 'Explore Japan through its mix of lively cities, historic neighbourhoods, temples, landscapes, and regional food.',
        why: 'A destination with an incredible range of experiences, from busy city streets to quieter cultural escapes.',
        bestTime: 'Mar-May, Oct-Nov',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '1-2 weeks',
        stayLabel: 'Typical Stay',
        highlights: ['Tokyo city life', 'Traditional temples', 'Regional Japanese food'],
        imageQuery: 'Japan travel scenery Tokyo traditional streets Mount Fuji',
      },
      {
        id: 'dev-pick-travel-tofi',
        title: 'Cancún, Mexico',
        location: 'Cancún, Mexico',
        developer: 'Tofi',
        detail: 'A coastal escape known for turquoise water and warm-weather adventures.',
        description: 'Discover the beaches and coastal scenery of Cancún, with opportunities to explore nearby cultural sites and the wider Riviera Maya.',
        why: 'A good pick for combining a beach holiday with food, excursions, and time outdoors.',
        bestTime: 'Dec-Apr',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '4-7 days',
        stayLabel: 'Typical Stay',
        highlights: ['Caribbean beaches', 'Riviera Maya excursions', 'Mexican food'],
        imageQuery: 'Cancun Mexico turquoise Caribbean beach coastline',
      },
      {
        id: 'dev-pick-travel-ren',
        title: 'Poznań, Poland',
        location: 'Poznań, Poland',
        developer: 'Ren',
        detail: 'A colourful Polish city with historic streets and a lively centre.',
        description: 'Explore Poznań’s historic Old Market Square, local cafés, architecture, and relaxed city atmosphere.',
        why: 'A city-break option for discovering Polish culture beyond the most familiar tourist stops.',
        bestTime: 'May-Sep',
        flightTime: 'Varies by departure city',
        flightTimeLabel: 'Est. Flight time',
        stay: '2-4 days',
        stayLabel: 'Typical Stay',
        highlights: ['Old Market Square', 'Historic architecture', 'Local cafés'],
        imageQuery: 'Poznan Poland colorful Old Market Square architecture',
      },
    ],
  },
  {
    id: 'food-dev-picks',
    category: 'Food',
    title: 'Dev Picks',
    subtitle: 'Food spots and dishes handpicked by the ROMR developers.',
    picks: [
      {
        id: 'dev-pick-food-louis',
        title: 'Tonkatsu Curry',
        location: 'Japan',
        developer: 'Louis',
        detail: 'A comforting Japanese curry served with crispy breaded pork cutlet.',
        description: 'Tonkatsu curry brings together Japanese curry sauce, rice, and a crisp panko-breaded pork cutlet.',
        why: 'A satisfying Japanese comfort-food classic with a combination of crunchy and savoury textures.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: ['Crispy tonkatsu', 'Japanese curry sauce', 'Steamed rice'],
        imageQuery: 'Japanese tonkatsu curry rice crispy pork cutlet',
      },
      {
        id: 'dev-pick-food-tofi',
        title: 'Dubai Time Out Market',
        location: 'Dubai, United Arab Emirates',
        developer: 'Tofi',
        detail: 'A food hall bringing a range of dining experiences together.',
        description: 'Time Out Market Dubai brings together a collection of food and drink concepts in one lively dining destination.',
        why: 'A convenient pick when you want to sample different dishes and discover several food options in one visit.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: ['Multiple food concepts', 'Shared dining atmosphere', 'Varied menus'],
        imageQuery: 'Time Out Market Dubai food hall dining interior',
      },
      {
        id: 'dev-pick-food-ren',
        title: 'Mang Inasal',
        location: 'Philippines',
        developer: 'Ren',
        detail: 'A Filipino favourite known for grilled chicken and hearty meals.',
        description: 'Mang Inasal is a Filipino restaurant chain known for its grilled chicken inasal, rice meals, and familiar local flavours.',
        why: 'A good introduction to a popular Filipino casual-dining experience.',
        bestTime: 'Lunch or dinner',
        flightTime: 'Varies',
        flightTimeLabel: 'Wait time',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: ['Chicken inasal', 'Garlic rice', 'Filipino comfort food'],
        imageQuery: 'Mang Inasal Philippines chicken inasal grilled chicken rice',
      },
    ],
  },
  {
    id: 'hangout-dev-picks',
    category: 'Hang Out',
    title: 'Dev Picks',
    subtitle: 'Places to explore and hang out, picked by the ROMR developers.',
    picks: [
      {
        id: 'dev-pick-hangout-louis',
        title: 'Hasumi Tokyo',
        location: 'Tokyo, Japan',
        developer: 'Louis',
        detail: 'A Tokyo pick for discovering a distinctive local spot.',
        description: 'Discover Hasumi in Tokyo as a local stop to add to a day exploring the city. Check current venue details before visiting.',
        why: 'A developer-selected Tokyo spot to make your city exploration a little more personal.',
        bestTime: 'Check venue hours before visiting',
        flightTime: 'Varies',
        flightTimeLabel: 'Recommended duration',
        stay: 'Varies',
        stayLabel: 'Average cost',
        highlights: ['Tokyo neighbourhood discovery', 'Local experience'],
        imageQuery: 'Hasumi Tokyo Japan restaurant exterior interior',
      },
      {
        id: 'dev-pick-hangout-tofi',
        title: 'Blue Lagoon',
        location: 'Grindavík, Iceland',
        developer: 'Tofi',
        detail: 'A geothermal spa surrounded by Iceland’s striking volcanic landscape.',
        description: 'The Blue Lagoon is a geothermal bathing destination in Iceland, known for its mineral-rich waters and lava-field surroundings.',
        why: 'A memorable way to experience Iceland’s geothermal landscape while taking time to relax.',
        bestTime: 'Year-round; book ahead',
        flightTime: '2-3 hrs',
        flightTimeLabel: 'Recommended duration',
        stay: 'Varies by experience',
        stayLabel: 'Average cost',
        highlights: ['Geothermal waters', 'Lava-field scenery', 'Relaxation'],
        imageQuery: 'Blue Lagoon Iceland geothermal spa milky blue water',
      },
      {
        id: 'dev-pick-hangout-ren',
        title: 'Praia do Flamengo',
        location: 'Rio de Janeiro, Brazil',
        developer: 'Ren',
        detail: 'A waterfront stretch in Rio de Janeiro with views across Guanabara Bay.',
        description: 'Praia do Flamengo sits beside Flamengo Park and offers a scenic waterfront setting with views toward Sugarloaf Mountain.',
        why: 'A relaxed outdoor stop for enjoying the waterfront and Rio’s landscape.',
        bestTime: 'Morning or late afternoon',
        flightTime: '1-2 hrs',
        flightTimeLabel: 'Recommended duration',
        stay: 'Free',
        stayLabel: 'Average cost',
        highlights: ['Guanabara Bay views', 'Flamengo Park', 'Outdoor scenery'],
        imageQuery: 'Praia do Flamengo Rio de Janeiro beach Sugarloaf Mountain',
      },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* GENERATION CONFIGURATION                                                   */
/* -------------------------------------------------------------------------- */

const INITIAL_SECTION_IDS = [
  'travel-newly-discovered',
  'food-just-opened',
  'hangout-just-opened',
];

const ADDITIONAL_SECTION_IDS = [
  'travel-near-you',
  'travel-memorable-getaways',
  'food-near-you',
  'food-unforgettable-meals',
  'hangout-near-you',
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

const IMAGE_CACHE_TTL = 24 * 60 * 60 * 1000;
const EMPTY_CACHE_TTL = 15 * 60 * 1000;

const imageCache = new Map<
  string,
  { image: PixabayImage | null; expiresAt: number }
>();

/* -------------------------------------------------------------------------- */
/* DAILY RECOMMENDATION FALLBACKS                                             */
/* -------------------------------------------------------------------------- */

const FALLBACK_RECOMMENDATIONS: Record<Category, ExplorePlace[]> = {
  Travel: [
    {
      id: 'fallback-travel-kyoto',
      title: 'Kyoto',
      detail: 'Discover traditional streets, temples, and gardens.',
      category: 'Travel',
      location: 'Kyoto, Japan',
      description: 'Explore historic temples, traditional neighbourhoods, gardens, and the cultural heart of Japan.',
      why: 'A destination with a memorable mix of history, scenery, and local culture.',
      bestTime: 'Mar-May, Oct-Nov',
      highlights: ['Historic temples', 'Traditional streets', 'Japanese gardens'],
      imageQuery: 'Kyoto Japan traditional streets temples',
      action: 'Start Planning',
    },
    {
      id: 'fallback-travel-barcelona',
      title: 'Barcelona',
      detail: 'Experience architecture, beaches, and vibrant city life.',
      category: 'Travel',
      location: 'Barcelona, Spain',
      description: 'Discover Gaudí architecture, lively neighbourhoods, Mediterranean beaches, and local markets.',
      why: 'A varied city escape combining culture, food, and time by the sea.',
      bestTime: 'May-Jun, Sep-Oct',
      highlights: ['Sagrada Família', 'Gothic Quarter', 'Mediterranean coastline'],
      imageQuery: 'Barcelona Spain city architecture coastline',
      action: 'Start Planning',
    },
    {
      id: 'fallback-travel-banff',
      title: 'Banff',
      detail: 'Take in dramatic mountain scenery and alpine lakes.',
      category: 'Travel',
      location: 'Alberta, Canada',
      description: 'Explore the Canadian Rockies through mountain trails, turquoise lakes, and scenic viewpoints.',
      why: 'A beautiful option for outdoor adventures and nature-focused travel.',
      bestTime: 'Jun-Sep',
      highlights: ['Lake Louise', 'Mountain scenery', 'Hiking trails'],
      imageQuery: 'Banff Alberta Canada Rocky Mountains Lake Louise',
      action: 'Start Planning',
    },
    {
      id: 'fallback-travel-lisbon',
      title: 'Lisbon',
      detail: 'Wander through colourful streets and scenic viewpoints.',
      category: 'Travel',
      location: 'Lisbon, Portugal',
      description: 'Discover historic trams, tiled buildings, waterfront areas, and neighbourhood cafés.',
      why: 'A relaxed city break with plenty of culture, food, and walkable streets.',
      bestTime: 'Mar-May, Sep-Oct',
      highlights: ['Alfama', 'Historic trams', 'Riverside views'],
      imageQuery: 'Lisbon Portugal colorful historic city streets',
      action: 'Start Planning',
    },
    {
      id: 'fallback-travel-istanbul',
      title: 'Istanbul',
      detail: 'Explore a city where historic landmarks meet lively markets.',
      category: 'Travel',
      location: 'Istanbul, Türkiye',
      description: 'Visit historic architecture, waterfront neighbourhoods, markets, and local food spots.',
      why: 'A destination with a distinctive blend of history and everyday city life.',
      bestTime: 'Apr-May, Sep-Oct',
      highlights: ['Hagia Sophia', 'Grand Bazaar', 'Bosphorus views'],
      imageQuery: 'Istanbul Turkey Bosphorus historic city skyline',
      action: 'Start Planning',
    },
  ],
  Food: [
    {
      id: 'fallback-food-ramen',
      title: 'Japanese Ramen',
      detail: 'Enjoy a comforting bowl of noodles in rich broth.',
      category: 'Food',
      location: 'Japan',
      description: 'Discover regional ramen styles, from rich tonkotsu broth to lighter shoyu and shio varieties.',
      why: 'A versatile food experience with regional styles worth exploring.',
      bestTime: 'Lunch or dinner',
      highlights: ['Regional broth styles', 'Fresh noodles', 'Local ramen shops'],
      imageQuery: 'Japanese ramen bowl noodles broth',
      action: 'Start Planning',
    },
    {
      id: 'fallback-food-pastel',
      title: 'Pastéis de Nata',
      detail: 'Try Portugal’s famous custard tarts.',
      category: 'Food',
      location: 'Lisbon, Portugal',
      description: 'Taste flaky Portuguese custard tarts, often served warm with cinnamon.',
      why: 'A classic local treat that is easy to add to a food-focused city day.',
      bestTime: 'Morning or afternoon',
      highlights: ['Flaky pastry', 'Creamy custard', 'Portuguese cafés'],
      imageQuery: 'Portuguese pasteis de nata custard tarts',
      action: 'Start Planning',
    },
    {
      id: 'fallback-food-kbbq',
      title: 'Korean BBQ',
      detail: 'Share a table of grilled dishes and traditional sides.',
      category: 'Food',
      location: 'South Korea',
      description: 'Experience Korean barbecue with grilled meats, banchan, sauces, and shared dining.',
      why: 'A social dining experience that brings food and conversation together.',
      bestTime: 'Dinner',
      highlights: ['Tabletop grilling', 'Banchan sides', 'Shared dining'],
      imageQuery: 'Korean barbecue grilled meat banchan table',
      action: 'Start Planning',
    },
    {
      id: 'fallback-food-tacos',
      title: 'Tacos al Pastor',
      detail: 'Try a well-loved Mexico City street-food classic.',
      category: 'Food',
      location: 'Mexico City, Mexico',
      description: 'Discover tacos al pastor, traditionally prepared with marinated pork, pineapple, onion, and coriander.',
      why: 'A flavourful street-food experience connected to local food culture.',
      bestTime: 'Evening',
      highlights: ['Marinated pork', 'Fresh toppings', 'Street-food stalls'],
      imageQuery: 'Mexico City tacos al pastor street food',
      action: 'Start Planning',
    },
    {
      id: 'fallback-food-gelato',
      title: 'Italian Gelato',
      detail: 'Explore traditional gelato flavours in local gelaterias.',
      category: 'Food',
      location: 'Italy',
      description: 'Try Italian gelato in classic and seasonal flavours while exploring local streets.',
      why: 'An easy and memorable food stop during an Italian city visit.',
      bestTime: 'Afternoon or evening',
      highlights: ['Seasonal flavours', 'Traditional gelaterias', 'Italian dessert culture'],
      imageQuery: 'Italian gelato colorful scoops gelateria',
      action: 'Start Planning',
    },
  ],
  'Hang Out': [
    {
      id: 'fallback-hangout-nightmarket',
      title: 'Night Markets',
      detail: 'Explore lively evening markets filled with food and local finds.',
      category: 'Hang Out',
      location: 'Taipei, Taiwan',
      description: 'Spend an evening browsing market stalls, trying street food, and discovering local shopping.',
      why: 'A lively way to experience local culture after dark.',
      bestTime: 'Evening',
      highlights: ['Street food', 'Local shopping', 'Night atmosphere'],
      imageQuery: 'Taipei Taiwan night market evening street food',
      action: 'Start Planning',
    },
    {
      id: 'fallback-hangout-spa',
      title: 'Thermal Baths',
      detail: 'Unwind in historic thermal bathing spaces.',
      category: 'Hang Out',
      location: 'Budapest, Hungary',
      description: 'Discover Budapest’s thermal bath culture in grand bathing complexes and relaxing pools.',
      why: 'A relaxing activity that combines local tradition and downtime.',
      bestTime: 'Year-round',
      highlights: ['Thermal pools', 'Historic architecture', 'Relaxation'],
      imageQuery: 'Budapest Hungary thermal baths outdoor pools',
      action: 'Start Planning',
    },
    {
      id: 'fallback-hangout-art',
      title: 'Creative Art Districts',
      detail: 'Spend time exploring galleries, studios, and independent shops.',
      category: 'Hang Out',
      location: 'Melbourne, Australia',
      description: 'Explore creative neighbourhoods with street art, independent galleries, cafés, and small shops.',
      why: 'A good choice for a relaxed day of culture and neighbourhood discovery.',
      bestTime: 'Daytime',
      highlights: ['Street art', 'Independent galleries', 'Local cafés'],
      imageQuery: 'Melbourne Australia street art laneways',
      action: 'Start Planning',
    },
    {
      id: 'fallback-hangout-coast',
      title: 'Coastal Walks',
      detail: 'Enjoy ocean views along scenic waterfront paths.',
      category: 'Hang Out',
      location: 'Sydney, Australia',
      description: 'Discover coastal walking routes with ocean views, beaches, and places to stop along the way.',
      why: 'An accessible outdoor activity for enjoying the coastline.',
      bestTime: 'Morning or late afternoon',
      highlights: ['Ocean viewpoints', 'Beach stops', 'Outdoor scenery'],
      imageQuery: 'Sydney Australia coastal walk ocean views',
      action: 'Start Planning',
    },
    {
      id: 'fallback-hangout-bookcafe',
      title: 'Book Cafés',
      detail: 'Find a quiet café for reading, coffee, and a slower afternoon.',
      category: 'Hang Out',
      location: 'Seoul, South Korea',
      description: 'Explore cosy cafés with books, comfortable seating, and a relaxed atmosphere.',
      why: 'A low-key way to take a break and enjoy a neighbourhood.',
      bestTime: 'Afternoon',
      highlights: ['Cosy interiors', 'Coffee and tea', 'Reading spaces'],
      imageQuery: 'Seoul South Korea cozy book cafe interior',
      action: 'Start Planning',
    },
  ],
};

/* -------------------------------------------------------------------------- */
/* VALIDATION                                                                 */
/* -------------------------------------------------------------------------- */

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
      if (typeof item === 'string') return item.trim();

      if (isRecord(item) && typeof item.name === 'string') {
        return item.name.trim();
      }

      throw new Error('Invalid destination format.');
    })
    .filter(Boolean);
}

function validateRequest(value: unknown): ExploreRequest {
  if (!isRecord(value)) {
    throw new Error('Invalid onboarding preferences.');
  }

  const destinations = normalizeDestinations(value.destinations);
  const travelScope = normalizeList(value.travelScope);
  const travellerTypes = normalizeList(value.travellerTypes);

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
    typeof value.homeCity === 'string' ? value.homeCity.trim() : '';

  const homeCountry =
    typeof value.homeCountry === 'string'
      ? value.homeCountry.trim()
      : '';

  if (homeCity.length > 120 || homeCountry.length > 120) {
    throw new Error('Invalid home location.');
  }

  const stage: Stage =
    value.stage === 'additional' ? 'additional' : 'initial';

  if (
    value.stage !== undefined &&
    value.stage !== 'initial' &&
    value.stage !== 'additional'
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

/* -------------------------------------------------------------------------- */
/* PLACE NORMALIZATION                                                        */
/* -------------------------------------------------------------------------- */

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

function shortenMonthNames(value: string): string {
  const months: Record<string, string> = {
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
      const match = Object.keys(months).find(
        (name) => name.toLowerCase() === month.toLowerCase(),
      );

      return match ? months[match] : month;
    },
  );
}

function normalizePlace(
  value: unknown,
  category: Category,
  index: number,
): ExplorePlace | null {
  if (!isRecord(value)) return null;

  const title =
    typeof value.title === 'string' ? value.title.trim() : '';

  const location =
    typeof value.location === 'string'
      ? value.location.trim()
      : '';

  if (!title || !location) return null;

  const labels = getCategoryFactLabels(category);

  const rawBestTime =
    typeof value.bestTime === 'string' && value.bestTime.trim()
      ? value.bestTime.trim()
      : 'Check local conditions.';

  const bestTime =
    category === 'Travel'
      ? shortenMonthNames(rawBestTime)
      : rawBestTime;

  const highlights = Array.isArray(value.highlights)
    ? value.highlights.filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0,
      )
    : [];

  const generatedId = `${category
    .toLowerCase()
    .replace(/\s+/g, '-')}-${index}-${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}`;

  return {
    id:
      typeof value.id === 'string' && value.id.trim()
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
    action:
      typeof value.action === 'string'
        ? value.action
        : undefined,
  };
}

/* -------------------------------------------------------------------------- */
/* DEV PICKS: ALWAYS GENERATED LOCALLY                                        */
/* -------------------------------------------------------------------------- */

function createDevPickSections(): ExploreSection[] {
  return DEV_PICK_SECTIONS.map((section) => ({
    id: section.id,
    title: section.title,
    subtitle: section.subtitle,
    category: section.category,
    refine: false,
    places: section.picks.map((pick) => ({
      id: pick.id,
      title: pick.title,
      detail: pick.detail,
      category: section.category,
      location: pick.location,
      description: pick.description,
      why: pick.why,
      bestTime: pick.bestTime,
      flightTime: pick.flightTime,
      flightTimeLabel: pick.flightTimeLabel,
      stay: pick.stay,
      stayLabel: pick.stayLabel,
      highlights: [...pick.highlights],
      imageQuery: pick.imageQuery,
      developer: pick.developer,
      imageUrl: null,
      photographer: null,
      photographerUrl: null,
      photoUrl: null,
    })),
  }));
}

function createAdditionalFallbackFeed(): ExploreFeed {
  const regularSections: ExploreSection[] =
    SECTION_DEFINITIONS.filter((section) =>
      ADDITIONAL_SECTION_IDS.includes(section.id),
    ).map((section) => ({
      id: section.id,
      title: section.title,
      subtitle: section.subtitle,
      category: section.category,
      refine: section.refine,
      places: [],
    }));

  return {
    dailyRecs: [],
    sections: [
      ...regularSections,
      ...createDevPickSections(),
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* GROQ PROMPT                                                                */
/* -------------------------------------------------------------------------- */

function getSystemPrompt(stage: Stage): string {
  const definitions =
    stage === 'initial'
      ? SECTION_DEFINITIONS.filter((section) =>
          INITIAL_SECTION_IDS.includes(section.id),
        )
      : SECTION_DEFINITIONS.filter((section) =>
          ADDITIONAL_SECTION_IDS.includes(section.id),
        );

  const sectionInstructions = definitions
    .map(
      (section) => `
- ID: "${section.id}"
  Category: "${section.category}"
  Title: "${section.title}"
  Generate exactly 3 different places for this section.`,
    )
    .join('\n');

  const dailyInstructions =
    stage === 'initial'
      ? `
Return exactly 15 dailyRecs in this order:
- Items 1-5: Travel.
- Items 6-10: Food.
- Items 11-15: Hang Out.
Every item must include action: "Start Planning".
`
      : `
Return an empty dailyRecs array.
Do not regenerate daily recommendations.
`;

  return `
You are ROMR, a worldwide travel and local-discovery recommendation engine.

PERSONALIZATION:
- Use the supplied onboarding preferences.
- Support every country and region worldwide.
- Never assume the traveller wants Japan, Korea, or any default destination.
- Treat selected destinations as interests, not the only places to recommend.
- Local prioritizes the supplied home city.
- Domestic prioritizes the supplied home country.
- International prioritizes places outside the supplied home country.
- Use traveller types to shape recommendations.
- Do not invent precise addresses, opening hours, live availability, ratings, rankings, or current event schedules.
- Keep titles and descriptions concise.
- Avoid unnecessary repetition.
- imageQuery must describe a real, recognizable place or relevant photographic scene.

CATEGORIES:
- Use only Travel, Food, and Hang Out.
- Travel includes destinations, landmarks, nature, and sightseeing.
- Food includes restaurants, cafes, bakeries, markets, and local food experiences.
- Hang Out includes activities, entertainment, shopping areas, nightlife, and social experiences.
- Every place must match its section category.

FACT RULES:

Travel:
- bestTime: best season or months, using abbreviated month names only.
- flightTime: estimated travel time from the supplied home city when possible.
- flightTimeLabel: "Est. Flight time" or "Est. Travel time".
- stay: typical recommended stay, such as "2-3 days".
- stayLabel: "Typical Stay".

Food:
- bestTime: useful dining time, such as "Lunch" or "Evenings".
- flightTime: general wait estimate or "Varies". Do not claim live wait times.
- flightTimeLabel: "Wait time".
- stay: approximate cost per person or "Varies".
- stayLabel: "Average cost".

Hang Out:
- bestTime: best time or period to enjoy the activity.
- flightTime: recommended duration, such as "1-2 hrs".
- flightTimeLabel: "Recommended duration".
- stay: approximate cost per person or "Varies".
- stayLabel: "Average cost".

All facts are general estimates, not live data. Use "Varies" when uncertain.

REQUESTED SECTIONS:
${sectionInstructions}

${dailyInstructions}

OUTPUT:
Return valid JSON only, without Markdown fences or explanations.
Return a "sections" array containing exactly the section IDs above.
Every section must contain exactly 3 places.
For the additional stage, return only the six regular sections.
Do not generate Dev Picks. The backend creates those separately.

Each place must contain:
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

For Food, use wait time and average cost instead of travel time and stay.
For Hang Out, use recommended duration and average cost instead.

DAILY RECOMMENDATION STRUCTURE:
Use the same place structure, plus:
"action": "Start Planning"

${stage === 'initial'
    ? 'Return exactly 15 daily recommendations.'
    : 'Return an empty dailyRecs array.'}
`;
}

/* -------------------------------------------------------------------------- */
/* GROQ RESPONSE PARSING                                                       */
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
      'Groq returned invalid JSON:',
      cleaned.slice(0, 3000),
    );

    throw new Error('The AI returned invalid JSON.');
  }

  if (
    !isRecord(parsed) ||
    !Array.isArray(parsed.dailyRecs) ||
    !Array.isArray(parsed.sections)
  ) {
    throw new Error(
      'Groq returned an unexpected Explore response structure.',
    );
  }

  const expectedIds =
    stage === 'initial'
      ? INITIAL_SECTION_IDS
      : ADDITIONAL_SECTION_IDS;

  const rawDailyRecs = parsed.dailyRecs as unknown[];
  const rawSections = parsed.sections as unknown[];

  const dailyRecs: ExplorePlace[] = [];

  /* ---------------------------------------------------------------------- */
  /* DAILY RECOMMENDATIONS                                                   */
  /* ---------------------------------------------------------------------- */

  if (stage === 'initial') {
    if (rawDailyRecs.length < 15) {
      console.warn(
        `Groq returned ${rawDailyRecs.length} daily recommendations instead of 15. Filling missing recommendations with fallback entries.`,
      );
    }

    const categories: Category[] = [
      ...Array<Category>(5).fill('Travel'),
      ...Array<Category>(5).fill('Food'),
      ...Array<Category>(5).fill('Hang Out'),
    ];

    const categoryIndexes: Record<Category, number> = {
      Travel: 0,
      Food: 0,
      'Hang Out': 0,
    };

    for (let index = 0; index < 15; index += 1) {
      const category = categories[index];
      const rawDailyRec = rawDailyRecs[index];
      const categoryIndex = categoryIndexes[category];

      categoryIndexes[category] += 1;

      let place = normalizePlace(
        rawDailyRec,
        category,
        index,
      );

      if (!place) {
        const fallback =
          FALLBACK_RECOMMENDATIONS[category][categoryIndex];

        place = {
          ...fallback,
          highlights: [...fallback.highlights],
          action: 'Start Planning',
        };

        console.warn(
          `Using fallback daily recommendation ${index + 1}: ${place.title}`,
        );
      }

      place.action =
        isRecord(rawDailyRec) &&
        typeof rawDailyRec.action === 'string' &&
        rawDailyRec.action.trim()
          ? rawDailyRec.action.trim()
          : 'Start Planning';

      dailyRecs.push(place);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* SECTIONS                                                                */
  /* ---------------------------------------------------------------------- */

  const sections: ExploreSection[] = [];

  const categorySectionIndexes: Record<Category, number> = {
    Travel: 0,
    Food: 0,
    'Hang Out': 0,
  };

  for (const id of expectedIds) {
    const definition = SECTION_DEFINITIONS.find(
      (section) => section.id === id,
    );

    if (!definition) {
      throw new Error(`Unknown internal section ID: ${id}.`);
    }

    const category = definition.category;
    const categorySectionIndex =
      categorySectionIndexes[category];

    categorySectionIndexes[category] += 1;

    // First try the exact section ID.
    // If Groq omitted or changed the ID, try matching its title
    // and category instead.
    let rawSection = rawSections.find(
      (section) =>
        isRecord(section) && section.id === id,
    );

    if (!rawSection) {
      rawSection = rawSections.find((section) => {
        if (!isRecord(section)) return false;

        const titleMatches =
          typeof section.title === 'string' &&
          section.title.trim().toLowerCase() ===
            definition.title.toLowerCase();

        const categoryMatches =
          typeof section.category === 'string'
            ? section.category === category
            : true;

        return titleMatches && categoryMatches;
      });

      if (rawSection) {
        console.warn(
          `Groq returned the section "${definition.title}" without the expected ID "${id}". Matched it using its title instead.`,
        );
      }
    }

    let places: ExplorePlace[] = [];

    if (isRecord(rawSection)) {
      const rawPlaces = Array.isArray(rawSection.places)
        ? rawSection.places
        : [];

      places = rawPlaces
        .map((place, index) =>
          normalizePlace(place, category, index),
        )
        .filter(
          (place): place is ExplorePlace => place !== null,
        )
        .slice(0, 3);
    } else {
      console.warn(
        `Groq did not return the required section "${id}". Using fallback recommendations.`,
      );
    }

    // Fill missing or invalid places instead of failing the feed.
    const fallbackPlaces =
      FALLBACK_RECOMMENDATIONS[category];

    const fallbackStartIndex = categorySectionIndex * 3;

    for (
      let index = places.length;
      index < 3;
      index += 1
    ) {
      const fallbackIndex =
        (fallbackStartIndex + index) %
        fallbackPlaces.length;

      const fallback = fallbackPlaces[fallbackIndex];

      places.push({
        ...fallback,
        id: `${definition.id}-${fallback.id}`,
        highlights: [...fallback.highlights],
        action: 'Start Planning',
      });

      console.warn(
        `Filled "${definition.title}" with fallback place: ${fallback.title}`,
      );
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

  // Always append the fixed Dev Picks after regular additional sections.
  if (stage === 'additional') {
    sections.push(...createDevPickSections());
  }

  return {
    dailyRecs,
    sections,
  };
}


/* -------------------------------------------------------------------------- */
/* PIXABAY IMAGE SEARCH                                                       */
/* -------------------------------------------------------------------------- */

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
    return `https://pixabay.com/users/${encodeURIComponent(
      username,
    )}-${userId}/`;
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
    console.warn(
      'PIXABAY_API_KEY is not configured. Returning places without images.',
    );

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
    ...feed.sections.flatMap(
      (section) => section.places,
    ),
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
  const imageResults = new Map<string, PixabayImage | null>();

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
    place.photographerUrl = image?.photographerUrl ?? null;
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
            instruction:
              stage === 'initial'
                ? 'Generate the initial Explore batch: 15 daily recommendations in the required order and exactly the three initial sections. Return only valid JSON.'
                : 'Generate exactly the six regular additional sections requested in the system prompt. Each section must contain exactly three places. Return an empty dailyRecs array. Do not generate Dev Picks; the backend adds those automatically. Return valid JSON only.',
          }),
        },
      ],
      response_format: {
        type: 'json_object',
      },
      include_reasoning: false,
      reasoning_effort: 'low',
      max_completion_tokens:
        stage === 'initial' ? 16000 : 10000,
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
    console.error(
      'Groq Explore API error:',
      JSON.stringify(result, null, 2),
    );

    throw new Error(
      result.error?.message ??
        'Groq could not generate the Explore feed.',
    );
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
    throw new Error(
      'The AI returned an empty Explore feed.',
    );
  }

  if (finishReason === 'length') {
    throw new Error(
      'Groq reached its output token limit before completing this Explore batch.',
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
    const preferences = validateRequest(req.body);
    const stage = preferences.stage;
    const apiKey = process.env.GROQ_API_KEY;

    let feed: ExploreFeed;

    if (stage === 'initial') {
      if (!apiKey) {
        return res.status(500).json({
          error: 'Groq API key is not configured.',
        });
      }

      feed = await requestGroqFeed(
        apiKey,
        preferences,
      );
    } else {
      feed = createAdditionalFallbackFeed();

      if (apiKey) {
        try {
          feed = await requestGroqFeed(
            apiKey,
            preferences,
          );
        } catch (error) {
          console.error(
            'Additional Groq generation failed. Returning the static Dev Picks fallback:',
            error,
          );
        }
      } else {
        console.warn(
          'GROQ_API_KEY is not configured. Returning the static additional Explore sections and Dev Picks.',
        );
      }
    }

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
      stage,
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


import type { ImageSource } from 'expo-image';

export const CATEGORIES = ['Travel', 'Food', 'Hang Out'] as const;

export type Category = (typeof CATEGORIES)[number];

export type DailyRecContext = {
  id: string;
  name: string;
  location?: string;
  category?: Category;
  description?: string;
  why?: string;
  bestTime?: string;
  flightTime?: string;
  stay?: string;
  flightTimeLabel?: string;
  stayLabel?: string;
  highlights?: string[];
  imageUrl?: string | null;
  photographer?: string | null;
  photographerUrl?: string | null;
  photoUrl?: string | null;
};

export type DailyRec = {
  title: string;
  detail: string;
  action: string;
  developer?: string;
  image?: ImageSource;
  context?: DailyRecContext;
  page?: DailyRecPage;
};

export type DailyRecPage = {
  id: string;
  roverview?: 'Food' | 'Hangout';
  hero?: ImageSource;
  why?: string;
  bestTime?: string;
  flightTime?: string;
  travelLabel?: string;
  stay?: string;
  highlights?: Highlight[];
  reviews?: RecReviews;
};

export type RecReviews = {
  rating: string;
  count: string;
  summary: string;
  items: Review[];
  googleMapsUri?: string;
  source?: string;
  reviewOrder?: string;
};

export type Review = {
  username: string;
  when: string;
  text: string;
  rating: number | null;
  authorUri?: string;
  authorPhotoUri?: string;
  googleMapsUri?: string;
  flagContentUri?: string;
};

export type Highlight = {
  name: string;
  description: string;
  rating: string;
  reviews: string;
  image?: ImageSource;
};

export type ExploreSection = {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  refine?: boolean;
  places: DailyRec[];
};

export type ExploreContent = {
  recs: DailyRec[];
  sections: ExploreSection[];
};

const SEEN_BY_PERCENT = 19.3;
const SEEN_SUBTITLE = `Only ${SEEN_BY_PERCENT}% of users have seen this`;

function createDevPick(
  id: string,
  title: string,
  detail: string,
  developer: string,
  category: Category,
  location: string,
  description: string,
  why: string,
  bestTime: string,
  flightTime: string,
  flightTimeLabel: string,
  stay: string,
  stayLabel: string,
  highlights: string[],
): DailyRec {
  return {
    title,
    detail,
    action: 'Start Planning',
    developer,
    context: {
      id,
      name: title,
      category,
      location,
      description,
      why,
      bestTime,
      flightTime,
      flightTimeLabel,
      stay,
      stayLabel,
      highlights,
    },
  };
}

// -----------------------------------------------------------------------------
// Developer Picks
// These are the only hard-coded recommendations in Explore.
// -----------------------------------------------------------------------------

const TRAVEL_DEV_PICKS: DailyRec[] = [
  createDevPick(
    'dev-pick-travel-louis',
    'Japan',
    'A destination full of culture, food, and unforgettable places.',
    'Louis',
    'Travel',
    'Japan',
    'Explore Japan through its mix of lively cities, historic neighbourhoods, temples, landscapes, and regional food.',
    'A destination with an incredible range of experiences, from busy city streets to quieter cultural escapes.',
    'Mar-May, Oct-Nov',
    'Varies by departure city',
    'Est. Flight time',
    '1-2 weeks',
    'Typical Stay',
    ['Tokyo city life', 'Traditional temples', 'Regional Japanese food'],
  ),
  createDevPick(
    'dev-pick-travel-tofi',
    'Cancún, Mexico',
    'A coastal escape known for turquoise water and warm-weather adventures.',
    'Tofi',
    'Travel',
    'Cancún, Mexico',
    'Discover the beaches and coastal scenery of Cancún, with opportunities to explore nearby cultural sites and the wider Riviera Maya.',
    'A good pick for combining a beach holiday with food, excursions, and time outdoors.',
    'Dec-Apr',
    'Varies by departure city',
    'Est. Flight time',
    '4-7 days',
    'Typical Stay',
    ['Caribbean beaches', 'Riviera Maya excursions', 'Mexican food'],
  ),
  createDevPick(
    'dev-pick-travel-ren',
    'Poznań, Poland',
    'A colourful Polish city with historic streets and a lively centre.',
    'Ren',
    'Travel',
    'Poznań, Poland',
    'Explore Poznań’s historic Old Market Square, local cafés, architecture, and relaxed city atmosphere.',
    'A city-break option for discovering Polish culture beyond the most familiar tourist stops.',
    'May-Sep',
    'Varies by departure city',
    'Est. Flight time',
    '2-4 days',
    'Typical Stay',
    ['Old Market Square', 'Historic architecture', 'Local cafés'],
  ),
];

const FOOD_DEV_PICKS: DailyRec[] = [
  createDevPick(
    'dev-pick-food-louis',
    'Tonkatsu Curry',
    'A comforting Japanese curry served with crispy breaded pork cutlet.',
    'Louis',
    'Food',
    'Japan',
    'Tonkatsu curry brings together Japanese curry sauce, rice, and a crisp panko-breaded pork cutlet.',
    'A satisfying Japanese comfort-food classic with a combination of crunchy and savoury textures.',
    'Lunch or dinner',
    'Varies',
    'Wait time',
    'Varies',
    'Average cost',
    ['Crispy tonkatsu', 'Japanese curry sauce', 'Steamed rice'],
  ),
  createDevPick(
    'dev-pick-food-tofi',
    'Dubai Time Out Market',
    'A food hall bringing a range of local dining experiences together.',
    'Tofi',
    'Food',
    'Dubai, United Arab Emirates',
    'Time Out Market Dubai brings together a collection of food and drink concepts in one lively dining destination.',
    'A convenient pick when you want to sample different dishes and discover several food options in one visit.',
    'Lunch or dinner',
    'Varies',
    'Wait time',
    'Varies',
    'Average cost',
    ['Multiple food concepts', 'Shared dining atmosphere', 'Varied menus'],
  ),
  createDevPick(
    'dev-pick-food-ren',
    'Mang Inasal',
    'A Filipino favourite known for grilled chicken and hearty meals.',
    'Ren',
    'Food',
    'Philippines',
    'Mang Inasal is a Filipino restaurant chain known for its grilled chicken inasal, rice meals, and familiar local flavours.',
    'A good introduction to a popular Filipino casual-dining experience.',
    'Lunch or dinner',
    'Varies',
    'Wait time',
    'Varies',
    'Average cost',
    ['Chicken inasal', 'Garlic rice', 'Filipino comfort food'],
  ),
];

const HANGOUT_DEV_PICKS: DailyRec[] = [
  createDevPick(
    'dev-pick-hangout-louis',
    'Hasumi Tokyo',
    'A Tokyo pick for discovering a distinctive local food and hangout spot.',
    'Louis',
    'Hang Out',
    'Tokyo, Japan',
    'Discover Hasumi in Tokyo as a local stop to add to a day exploring the city. Check current venue details before visiting.',
    'A developer-selected Tokyo spot to make your city exploration a little more personal.',
    'Check venue hours before visiting',
    'Varies',
    'Recommended duration',
    'Varies',
    'Average cost',
    ['Tokyo neighbourhood discovery', 'Local dining experience'],
  ),
  createDevPick(
    'dev-pick-hangout-tofi',
    'Blue Lagoon',
    'A geothermal spa surrounded by Iceland’s striking volcanic landscape.',
    'Tofi',
    'Hang Out',
    'Grindavík, Iceland',
    'The Blue Lagoon is a geothermal bathing destination in Iceland, known for its mineral-rich waters and lava-field surroundings.',
    'A memorable way to experience Iceland’s geothermal landscape while taking time to relax.',
    'Year-round; book ahead',
    '2-3 hrs',
    'Recommended duration',
    'Varies by experience',
    'Average cost',
    ['Geothermal waters', 'Lava-field scenery', 'Relaxation'],
  ),
  createDevPick(
    'dev-pick-hangout-ren',
    'Praia do Flamengo',
    'A waterfront stretch in Rio de Janeiro with views across Guanabara Bay.',
    'Ren',
    'Hang Out',
    'Rio de Janeiro, Brazil',
    'Praia do Flamengo sits beside Flamengo Park and offers a scenic waterfront setting with views toward Sugarloaf Mountain.',
    'A relaxed outdoor stop for enjoying the waterfront and Rio’s landscape.',
    'Morning or late afternoon',
    '1-2 hrs',
    'Recommended duration',
    'Free',
    'Average cost',
    ['Guanabara Bay views', 'Flamengo Park', 'Outdoor scenery'],
  ),
];

function createEmptySection(
  id: string,
  title: string,
  subtitle: string,
  category: Category,
  refine = false,
): ExploreSection {
  return {
    id,
    title,
    subtitle,
    category,
    refine,
    places: [],
  };
}

// -----------------------------------------------------------------------------
// Explore section definitions
// AI-generated sections start empty and are populated by the Explore API.
// Dev Picks are populated locally from the hard-coded lists above.
// -----------------------------------------------------------------------------

export const EXPLORE_SECTIONS: Record<Category, ExploreSection[]> = {
  Travel: [
    createEmptySection(
      'travel-newly-discovered',
      'Newly Discovered',
      SEEN_SUBTITLE,
      'Travel',
      true,
    ),
    createEmptySection(
      'travel-near-you',
      'Near You',
      'We found 5 things you can do right now',
      'Travel',
    ),
    {
      id: 'travel-dev-picks',
      title: 'Dev Picks',
      subtitle: 'Travel spots handpicked by the ROMR developers.',
      category: 'Travel',
      places: TRAVEL_DEV_PICKS,
    },
    createEmptySection(
      'travel-memorable-getaways',
      'Memorable Getaways',
      'Adventures you simply can’t miss',
      'Travel',
    ),
  ],

  Food: [
    createEmptySection(
      'food-just-opened',
      'Just Opened',
      SEEN_SUBTITLE,
      'Food',
      true,
    ),
    createEmptySection(
      'food-near-you',
      'Near You',
      'We found 5 places you can order from right now',
      'Food',
    ),
    {
      id: 'food-dev-picks',
      title: 'Dev Picks',
      subtitle: 'Food spots and dishes handpicked by the ROMR developers.',
      category: 'Food',
      places: FOOD_DEV_PICKS,
    },
    createEmptySection(
      'food-unforgettable-meals',
      'Unforgettable Meals',
      'Dining you simply can’t miss',
      'Food',
    ),
  ],

  'Hang Out': [
    createEmptySection(
      'hangout-just-opened',
      'Just Opened',
      SEEN_SUBTITLE,
      'Hang Out',
      true,
    ),
    createEmptySection(
      'hangout-near-you',
      'Near You',
      'We found 5 things you can do right now',
      'Hang Out',
    ),
    {
      id: 'hangout-dev-picks',
      title: 'Dev Picks',
      subtitle: 'Places to explore and hang out, picked by the ROMR developers.',
      category: 'Hang Out',
      places: HANGOUT_DEV_PICKS,
    },
    createEmptySection(
      'hangout-relaxing-spaces',
      'Relaxing Spaces',
      'Places you can chill in',
      'Hang Out',
    ),
  ],
};

export const EXPLORE_CONTENT: Record<Category, ExploreContent> = {
  Travel: {
    recs: [],
    sections: EXPLORE_SECTIONS.Travel,
  },
  Food: {
    recs: [],
    sections: EXPLORE_SECTIONS.Food,
  },
  'Hang Out': {
    recs: [],
    sections: EXPLORE_SECTIONS['Hang Out'],
  },
};

export function findRecByPageId(_id: string | undefined) {
  return undefined;
}

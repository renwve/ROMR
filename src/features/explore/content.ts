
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
  id?: string;
  title: string;
  subtitle: string;
  category?: Category;
  refine?: boolean;
  places?: DailyRec[];
};

export type ExploreContent = {
  recs: DailyRec[];
  sections: ExploreSection[];
};

const SEEN_BY_PERCENT = 19.3;

/**
 * Permanent Explore layout.
 *
 * AI recommendations may populate selected sections,
 * but the AI cannot add, remove, or rename these headings.
 */
export const EXPLORE_SECTIONS: Record<Category, ExploreSection[]> = {
  Travel: [
    {
      id: 'travel-newly-discovered',
      title: 'Newly Discovered',
      subtitle: `Only ${SEEN_BY_PERCENT}% of users have seen this`,
      refine: true,
    },
    {
      id: 'travel-near-you',
      title: 'Near You',
      subtitle: 'We found 5 things you can do right now',
    },
    {
      id: 'travel-community-submissions',
      title: 'Community Submissions',
      subtitle: 'What others are doing',
    },
    {
      id: 'travel-best-offers',
      title: 'Best Offers',
      subtitle: 'Spend less, experience more',
    },
    {
      id: 'travel-memorable-getaways',
      title: 'Memorable Getaways',
      subtitle: 'Adventures you simply can’t miss',
    },
  ],

  Food: [
    {
      id: 'food-just-opened',
      title: 'Just Opened',
      subtitle: `Only ${SEEN_BY_PERCENT}% of users have seen this`,
      refine: true,
    },
    {
      id: 'food-near-you',
      title: 'Near You',
      subtitle: 'We found 5 places you can order from right now',
    },
    {
      id: 'food-community-submissions',
      title: 'Community Submissions',
      subtitle: 'What others are doing',
    },
    {
      id: 'food-best-offers',
      title: 'Best Offers',
      subtitle: 'Spend less, eat more',
    },
    {
      id: 'food-unforgettable-meals',
      title: 'Unforgettable Meals',
      subtitle: 'Dining you simply can’t miss',
    },
  ],

  'Hang Out': [
    {
      id: 'hangout-just-opened',
      title: 'Just Opened',
      subtitle: `Only ${SEEN_BY_PERCENT}% of users have seen this`,
      refine: true,
    },
    {
      id: 'hangout-near-you',
      title: 'Near You',
      subtitle: 'We found 5 things you can do right now',
    },
    {
      id: 'hangout-community-submissions',
      title: 'Community Submissions',
      subtitle: 'What others are doing',
    },
    {
      id: 'hangout-best-offers',
      title: 'Best Offers',
      subtitle: 'Spend less, do more',
    },
    {
      id: 'hangout-relaxing-spaces',
      title: 'Relaxing Spaces',
      subtitle: 'Places you can chill in',
    },
  ],
};

/**
 * Empty Explore content.
 *
 * Original headings remain visible while recommendations load.
 */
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

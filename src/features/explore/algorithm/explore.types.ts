
import type { TravelScope, TravellerType } from '@/features/onboarding/options';

export type ExplorePreferences = {
  destinations: string[];
  travelScope: TravelScope[];
  travellerTypes: TravellerType[];
  homeCity?: string;
};

export type GeneratedRecommendation = {
  id: string;
  title: string;
  detail: string;
  category: 'Travel' | 'Food' | 'Hang Out';
  location: string;
  description: string;
  why: string;
  bestTime?: string;
  estimatedTime?: string;
  imageQuery: string;
  imageUrl?: string;
  action: string;
};

export type GeneratedExploreFeed = {
  generatedAt: string;
  recommendations: {
    Travel: GeneratedRecommendation[];
    Food: GeneratedRecommendation[];
    'Hang Out': GeneratedRecommendation[];
  };
};

export type GenerateExploreResult = {
  feed: GeneratedExploreFeed;
  cached: boolean;
};

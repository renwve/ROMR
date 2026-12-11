export type ContinentId =
  'asia' | 'europe' | 'north-america' | 'south-america' | 'africa' | 'oceania' | 'antarctica';

// One country on the world map: its ISO 3166 alpha-3 code and its outline, as
// an SVG path in a 960×500 box.
export type Country = {
  code: string;
  name: string;
  continent: ContinentId;
  flag: string;
  path: string;
};

// A trip the traveller has been on (Account's Trip History), not one they're
// planning (the Planner's trips).
export type PastTrip = {
  id: string;
  place: string;
  country: string;
  // YYYY-MM-DD.
  start: string;
  end: string;
  note: string;
  everest: boolean;
};

export type Person = {
  id: string;
  name: string;
  username: string;
  followsMe: boolean;
  following: boolean;
};

export type Profile = {
  name: string;
  username: string;
  bio: string;
  // A data: URI of the photo the traveller picked, or none.
  avatar: string | null;
  trips: PastTrip[];
  people: Person[];
  // Countries lit up by hand in demo mode, on top of those from trips.
  manual: string[];
  // Achievements unlocked by hand in demo mode.
  demoUnlocked: string[];
};

export type Achievement = {
  id: string;
  icon: string;
  title: string;
  desc: string;
  // Earned from the traveller's trips, rather than unlocked in demo mode.
  real: boolean;
};

export type AchievementGroup = {
  title: string;
  sub: string;
  items: Achievement[];
};

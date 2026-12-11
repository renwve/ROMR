import { CONTINENTS, TIERS } from './data/continents';
import { COUNTRIES } from './data/countries';
import type { AchievementGroup, PastTrip, Profile } from './types';

// The countries the traveller has been to: those of their trips, plus any lit
// up by hand in demo mode.
export function visitedSet(profile: Pick<Profile, 'trips' | 'manual'>): Set<string> {
  const visited = new Set<string>();
  profile.trips.forEach((trip) => visited.add(trip.country));
  profile.manual.forEach((code) => visited.add(code));
  return visited;
}

export function worldPercent(visited: Set<string>): number {
  return Math.round((visited.size / COUNTRIES.length) * 100);
}

const WORLD_ICONS: Record<number, string> = { 25: '🌍', 50: '🗺️', 75: '🧳', 100: '🏆' };

// World achievements first (25/50/75/100% of the world, Everest, all seven
// continents), then 25/50/75/100% of each continent.
export function buildAchievements(visited: Set<string>, trips: PastTrip[]): AchievementGroup[] {
  const pct = worldPercent(visited);

  const world = TIERS.map((n) => ({
    id: `pct${n}`,
    icon: WORLD_ICONS[n],
    title: `${n}% Explorer`,
    desc: `Visited ${n}% of the world`,
    real: pct >= n,
  }));

  world.push({
    id: 'everest',
    icon: '🏔️',
    title: 'Mount Everest',
    desc: 'You’ve climbed Mount Everest',
    real: trips.some((trip) => trip.everest),
  });

  let everyContinent = true;
  const groups: AchievementGroup[] = [];

  CONTINENTS.forEach((continent) => {
    const inContinent = COUNTRIES.filter((country) => country.continent === continent.id);
    const total = inContinent.length;
    const seen = inContinent.filter((country) => visited.has(country.code)).length;
    if (!seen) everyContinent = false;

    groups.push({
      title: continent.title,
      sub: `${seen} of ${total} visited`,
      items: TIERS.map((n) => {
        const need = Math.ceil((total * n) / 100);
        return {
          id: `${continent.id}-${n}`,
          icon: continent.icon,
          title: `${n}%`,
          desc: `${need} of ${total} countries`,
          real: total > 0 && seen >= need,
        };
      }),
    });
  });

  world.push({
    id: 'all7',
    icon: '🌐',
    title: 'All 7 Continents',
    desc: 'Visited every continent',
    real: everyContinent,
  });

  return [{ title: 'World', sub: '', items: world }, ...groups];
}

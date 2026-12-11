import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import type { Profile } from './types';

const STORAGE_KEY = 'romr_profile';

// Placeholder profile until there's a backend (from the banjo branch).
export const DEFAULT_PROFILE: Profile = {
  name: 'Alex Rivera',
  username: 'alexroams',
  bio: 'Chasing sunsets and street food. Planning the next trip with Romr.',
  avatar: null,
  manual: [],
  demoUnlocked: [],
  trips: [
    {
      id: 't1',
      place: 'Tokyo',
      country: 'JPN',
      start: '2025-03-02',
      end: '2025-03-12',
      note: 'Ramen every day.',
      everest: false,
    },
    {
      id: 't2',
      place: 'Paris',
      country: 'FRA',
      start: '2024-06-10',
      end: '2024-06-17',
      note: '',
      everest: false,
    },
    {
      id: 't3',
      place: 'New York',
      country: 'USA',
      start: '2023-12-20',
      end: '2023-12-27',
      note: 'Holiday trip.',
      everest: false,
    },
  ],
  people: [
    { id: 'p1', name: 'Maya Chen', username: 'mayaexplores', followsMe: true, following: true },
    { id: 'p2', name: 'Jordan Lee', username: 'jlee.travels', followsMe: true, following: false },
    { id: 'p3', name: 'Sam Okafor', username: 'samgoesplaces', followsMe: false, following: true },
    { id: 'p4', name: 'Priya Nair', username: 'priyainparis', followsMe: true, following: true },
    { id: 'p5', name: 'Luca Rossi', username: 'lucaroams', followsMe: true, following: false },
    { id: 'p6', name: 'Emma Wilson', username: 'emmaweekends', followsMe: false, following: true },
    { id: 'p7', name: 'Kai Tanaka', username: 'kaitrips', followsMe: true, following: true },
    { id: 'p8', name: 'Noor Hassan', username: 'noorabroad', followsMe: true, following: false },
  ],
};

type Patch = Partial<Profile> | ((profile: Profile) => Partial<Profile>);

type ProfileValue = {
  profile: Profile;
  // False until the saved profile has been read back from the phone.
  ready: boolean;
  update: (patch: Patch) => void;
  reset: () => void;
};

const ProfileContext = createContext<ProfileValue | null>(null);

// The traveller's profile, trip history and followers. Unlike Saved's
// collections it's kept on the phone (AsyncStorage), so it survives a restart.
export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setProfile({ ...DEFAULT_PROFILE, ...JSON.parse(raw) });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile)).catch(() => {});
  }, [profile, ready]);

  const update = (patch: Patch) =>
    setProfile((current) => ({
      ...current,
      ...(typeof patch === 'function' ? patch(current) : patch),
    }));

  const reset = () => setProfile(DEFAULT_PROFILE);

  return (
    <ProfileContext.Provider value={{ profile, ready, update, reset }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile must be used inside ProfileProvider');
  return value;
}

// Adds an id to a list, or takes it out if it's already there.
export const toggleIn = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

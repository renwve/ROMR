import { createContext, type ReactNode, useContext, useState } from 'react';

import type { DailyRec } from '@/features/explore/content';

// The Everything Collection's id, beside the user's own collections' (and in
// its page's route, /collection?id=everything).
export const EVERYTHING_ID = 'everything';

// The id a place is saved under: the same one its Daily Rec page uses.
export function saveIdFor(place: DailyRec) {
  return place.context?.id ?? place.page?.id ?? place.title;
}

// A saved place's photo: a bundled one, or the URL a generated place carries
// (as on Explore's cards).
export function placePhoto(place: DailyRec) {
  if (place.image) return place.image;
  const uri = place.context?.imageUrl ?? place.context?.photoUrl;
  return uri ? { uri } : null;
}

type SavesValue = {
  // The ids of the places the user has hearted, newest first: The Everything
  // Collection.
  savedIds: string[];
  isSaved: (id: string) => boolean;
  // Hearts the place, or un-hearts it if it's already saved. Pass the place
  // itself when there is one, so its collections can show it.
  toggleSave: (id: string, place?: DailyRec) => void;
  // The place saved under this id, for a collection's tiles.
  placeFor: (id: string) => DailyRec | undefined;
};

const SavesContext = createContext<SavesValue | null>(null);

// What the user has saved, shared by every heart on a place (its card on
// Explore and the bar on its page) and by Saved. Explore's places are
// generated, so they can't be looked up again later: each save keeps a copy of
// the place itself. Kept in memory for now (there's no backend yet, so saves
// are gone when the app restarts).
export function SavesProvider({ children }: { children: ReactNode }) {
  const [savedIds, setSavedIds] = useState<string[]>([]);
  // Every place ever hearted, kept after un-hearting so the Choose Collection
  // sheet can heart it again.
  const [places, setPlaces] = useState<Record<string, DailyRec>>({});

  const isSaved = (id: string) => savedIds.includes(id);

  const toggleSave = (id: string, place?: DailyRec) => {
    if (place) setPlaces((current) => ({ ...current, [id]: place }));
    setSavedIds((current) =>
      current.includes(id) ? current.filter((savedId) => savedId !== id) : [id, ...current],
    );
  };

  const placeFor = (id: string) => places[id];

  return (
    <SavesContext.Provider value={{ savedIds, isSaved, toggleSave, placeFor }}>
      {children}
    </SavesContext.Provider>
  );
}

export function useSaves() {
  const value = useContext(SavesContext);
  if (!value) throw new Error('useSaves needs a SavesProvider above it.');
  return value;
}

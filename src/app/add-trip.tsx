import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';
import { COUNTRIES } from '@/features/account/data/countries';
import { FormPage } from '@/features/account/FormPage';
import { useProfile } from '@/features/account/ProfileContext';
import { TextField } from '@/features/account/TextField';

// At most this many countries match a search at once.
const MAX_MATCHES = 5;
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

const validDate = (date: string) =>
  DATE_FORMAT.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00`));

const SORTED = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));

// Account's Add Trip ("Add Trip" by Trip History): where the traveller went, the
// country (searched for and picked, like onboarding's "Where" step), the dates
// (YYYY-MM-DD), a note, and whether they climbed Everest. The check turns on
// once there's a place, a country and two dates in order; the trip's country
// then lights up on the world map.
export default function AddTripScreen() {
  const { update } = useProfile();
  const [place, setPlace] = useState('');
  const [country, setCountry] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [note, setNote] = useState('');
  const [everest, setEverest] = useState(false);

  const picked = COUNTRIES.find((c) => c.code === country);
  const query = search.trim().toLowerCase();
  const matches = query
    ? SORTED.filter((c) => c.name.toLowerCase().includes(query)).slice(0, MAX_MATCHES)
    : [];

  // Only complain about a date once it's been typed in full.
  const startError = start.length === 10 && !validDate(start);
  const endError = end.length === 10 && !validDate(end);
  const outOfOrder = validDate(start) && validDate(end) && end < start;
  const canSave =
    place.trim().length > 0 && !!country && validDate(start) && validDate(end) && !outOfOrder;

  return (
    <FormPage
      title="Add Trip"
      saveLabel="Save trip"
      canSave={canSave}
      onSave={() => {
        if (!country) return;
        update((current) => ({
          trips: [
            ...current.trips,
            {
              id: `t${Date.now()}`,
              place: place.trim(),
              country,
              start,
              end,
              note: note.trim(),
              everest,
            },
          ],
        }));
      }}>
      <TextField
        label="Place"
        value={place}
        onChangeText={setPlace}
        maxLength={60}
        placeholder="e.g. Kyoto"
        autoCapitalize="words"
      />

      {picked ? (
        <View style={styles.field}>
          <Text style={styles.label}>Country</Text>
          {/* Like onboarding's "Destination card", with Change in place of Remove. */}
          <View style={styles.box}>
            <View style={styles.pickedRow}>
              <Text style={styles.countryName} numberOfLines={1}>
                {`${picked.flag}  ${picked.name}`}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change country"
                hitSlop={12}
                onPress={() => {
                  setCountry(null);
                  setSearch('');
                }}>
                {({ pressed }) => (
                  <Text style={[styles.change, pressed && styles.changePressed]}>Change</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.field}>
          <TextField
            label="Country"
            value={search}
            onChangeText={setSearch}
            placeholder="Search for a country"
            autoCorrect={false}
          />
          {matches.length ? (
            // Onboarding's search drop down: 49pt rows with white200 dividers,
            // the one under the finger on white200.
            <View style={styles.box}>
              {matches.map((match, index) => (
                <Pressable
                  key={match.code}
                  accessibilityRole="button"
                  onPress={() => {
                    setCountry(match.code);
                    setSearch('');
                  }}
                  style={({ pressed }) => [
                    styles.match,
                    index < matches.length - 1 && styles.divider,
                    pressed && styles.matchPressed,
                  ]}>
                  <Text style={styles.countryName} numberOfLines={1}>
                    {`${match.flag}  ${match.name}`}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      )}

      <View style={styles.dates}>
        <View style={styles.grow}>
          <TextField
            label="Start date"
            value={start}
            onChangeText={setStart}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            keyboardType="numbers-and-punctuation"
            hint={startError ? <Text style={styles.error}>Use YYYY-MM-DD</Text> : undefined}
          />
        </View>
        <View style={styles.grow}>
          <TextField
            label="End date"
            value={end}
            onChangeText={setEnd}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            keyboardType="numbers-and-punctuation"
            hint={
              endError ? (
                <Text style={styles.error}>Use YYYY-MM-DD</Text>
              ) : outOfOrder ? (
                <Text style={styles.error}>Ends before it starts</Text>
              ) : undefined
            }
          />
        </View>
      </View>

      <TextField label="Note" value={note} onChangeText={setNote} maxLength={120} multiline />

      <View style={[styles.box, styles.everest]}>
        <Text style={styles.countryName}>Climbed Mount Everest 🏔️</Text>
        {/* The switch's colours aren't from Figma: blue300 on, gray200 off. */}
        <Switch
          value={everest}
          onValueChange={setEverest}
          trackColor={{ true: colors.blue300, false: colors.gray200 }}
          thumbColor={colors.white100}
          ios_backgroundColor={colors.gray200}
        />
      </View>
    </FormPage>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 8,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  box: {
    padding: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.gray200,
    borderRadius: 12,
    backgroundColor: colors.white100,
  },
  pickedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
  },
  countryName: {
    flexShrink: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  change: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray400,
  },
  changePressed: {
    color: colors.blue900,
  },
  match: {
    height: 49,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.white200,
  },
  matchPressed: {
    backgroundColor: colors.white200,
  },
  dates: {
    flexDirection: 'row',
    gap: 8,
  },
  grow: {
    flex: 1,
  },
  error: {
    color: colors.red600,
  },
  everest: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingVertical: 8,
  },
});

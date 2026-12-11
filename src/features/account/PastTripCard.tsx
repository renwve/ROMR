import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';
import { COUNTRIES } from './data/countries';
import type { PastTrip } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2025-03-02" → "Mar 2, 2025". Done by hand so it reads the same on every
// phone, whatever its locale.
function formatDate(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

// One trip in Account's Trip History, laid out like a closed Planner trip card:
// the country's flag on blue100, the place, its dates and the country (and the
// note, if there is one).
export function PastTripCard({ trip }: { trip: PastTrip }) {
  const country = COUNTRIES.find((c) => c.code === trip.country);
  return (
    <View style={styles.card}>
      <View style={styles.flagTile}>
        <Text style={styles.flag}>{country?.flag ?? '📍'}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>
          {trip.place}
          {trip.everest ? ' 🏔️' : ''}
        </Text>
        <Text style={styles.dates}>{`${formatDate(trip.start)} – ${formatDate(trip.end)}`}</Text>
        <Text style={styles.detail} numberOfLines={2}>
          {`${country?.name ?? trip.country}${trip.note ? ` · ${trip.note}` : ''}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 8,
    paddingRight: 16,
    borderWidth: 1,
    borderColor: colors.white200,
    borderRadius: 24,
    backgroundColor: colors.white100,
  },
  flagTile: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.blue100,
  },
  flag: {
    fontSize: 36,
    lineHeight: 44,
    includeFontPadding: false,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  dates: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  detail: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray400,
  },
});

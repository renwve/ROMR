import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { SLIDE } from '@/constants/motion';
import { colors, fonts } from '@/constants/theme';
import { COUNTRIES } from './data/countries';

// The map's own drawing box (see Country.path).
const MAP_WIDTH = 960;
const MAP_HEIGHT = 500;

// Account's World Map: how much of the world the traveller has seen, as a bar
// (like a trip card's progress) and a map with the countries they've been to in
// blue300. Tapping a country names it under the map; in demo mode it also
// lights it up or turns it off (`onPressCountry`).
export function WorldMapCard({
  visited,
  percent,
  demo,
  onPressCountry,
}: {
  visited: Set<string>;
  percent: number;
  demo: boolean;
  onPressCountry: (code: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const country = COUNTRIES.find((c) => c.code === picked);

  // The bar slides to its new length when a trip adds countries.
  const fill = useSharedValue(percent);
  useEffect(() => {
    fill.set(withTiming(percent, SLIDE));
  }, [fill, percent]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get()}%` }));

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>World Map</Text>
        <Text style={styles.percent}>{`${percent}% explored`}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
      <Svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} style={styles.map}>
        {COUNTRIES.map((c) => (
          <Path
            key={c.code}
            d={c.path}
            fill={visited.has(c.code) ? colors.blue300 : colors.white200}
            stroke={c.code === picked ? colors.blue900 : colors.white100}
            strokeWidth={c.code === picked ? 1 : 0.5}
            onPress={() => {
              setPicked(c.code);
              onPressCountry(c.code);
            }}
          />
        ))}
      </Svg>
      <Text style={styles.caption}>
        {country
          ? `${country.flag}  ${country.name}`
          : demo
            ? 'Demo mode: tap a country to light it up.'
            : `${visited.size} of ${COUNTRIES.length} countries. They light up from your trip history.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.white200,
    borderRadius: 24,
    backgroundColor: colors.white100,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  percent: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: colors.gray200,
  },
  fill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.blue900,
  },
  map: {
    width: '100%',
    aspectRatio: MAP_WIDTH / MAP_HEIGHT,
    marginTop: 4,
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
});

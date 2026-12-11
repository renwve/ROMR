import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SwipeRow } from '@/components/SwipeRow';
import { colors, fonts } from '@/constants/theme';
import { CATEGORY_CARD_WIDTH, CategoryCard } from './CategoryCard';

import type { DailyRec } from './content';

const SIDE = 16;
const CARD_GAP = 12;

export function PlaceSection({
  title,
  subtitle,
  action,
  places = [],
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  places?: DailyRec[];
}) {
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <View style={styles.headingText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        {action}
      </View>

      {places.length > 0 ? (
        <SwipeRow
          step={CATEGORY_CARD_WIDTH + CARD_GAP}
          contentContainerStyle={styles.cards}
        >
          {places.map((place, index) => (
            <CategoryCard
              key={
                place.context?.id ??
                place.page?.id ??
                `${place.title}-${index}`
              }
              place={place}
            />
          ))}
        </SwipeRow>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 24,
    paddingTop: 24,
    paddingBottom: 16,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    paddingHorizontal: SIDE,
  },
  headingText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -1,
    color: colors.dark800,
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray400,
  },
  cards: {
    gap: CARD_GAP,
    paddingHorizontal: SIDE,
  },
});
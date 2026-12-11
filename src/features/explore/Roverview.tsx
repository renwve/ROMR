
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { TextReveal } from '@/components/TextReveal';
import { colors, fonts } from '@/constants/theme';
import type { DailyRecPage } from './content';
import { RomieCard, ROMIE_REVEAL_MS, useRomieGlow } from './RomieCard';
import { RomieHeading } from './RomieHeading';
import { WHY_THIS_IS_FOR_YOU } from './romieHeadings';

const WHY_LINE_HEIGHT = 18;

type FactContent = {
  value: string;
  label: string;
  icon: number;
};

export function Roverview({
  page,
  play,
}: {
  page: DailyRecPage;
  play: boolean;
}) {
  const romie = useRomieGlow(play);

  const isFood = page.roverview === 'Food';
  const isHangout = page.roverview === 'Hangout';

  const firstFact: FactContent = {
    value: page.bestTime ?? '',
    label: isHangout
      ? 'Best time to go'
      : 'Best time to visit',
    icon: require('@/assets/icons/calendar-dots.svg'),
  };

  const secondFact: FactContent = {
    value: page.flightTime ?? '',
    label: isFood
      ? 'Typical wait'
      : isHangout
        ? 'Typical duration'
        : page.travelLabel ?? 'Est. Flight time',
    icon: isFood
      ? require('@/assets/icons/stool.svg')
      : isHangout
        ? require('@/assets/icons/clock.svg')
        : require('@/assets/icons/airplane-in-flight-24.svg'),
  };

  const thirdFact: FactContent = {
    value: page.stay ?? '',
    label: isFood
      ? 'Dining time'
      : isHangout
        ? 'Ideal group size'
        : 'Typical Stay',
    icon: isFood
      ? require('@/assets/icons/clock.svg')
: isHangout
  ? require('@/assets/icons/clock.svg')
  : require('@/assets/icons/bed.svg'),
  };

  const facts = [
    firstFact,
    secondFact,
    thirdFact,
  ].filter((fact) => Boolean(fact.value.trim()));

  return (
    <RomieCard romie={romie} style={styles.card}>
      <View style={styles.why}>
        <RomieHeading
          heading={WHY_THIS_IS_FOR_YOU}
          turn={romie.turn}
          glow={romie.glow}
        />

        <TextReveal
          text={page.why ?? ''}
          style={styles.whyText}
          lineHeight={WHY_LINE_HEIGHT}
          background={colors.white100}
          play
          duration={ROMIE_REVEAL_MS}
        />
      </View>

      {facts.length > 0 ? (
        <>
          <View style={styles.divider} />

          <View style={styles.facts}>
            {facts.map((fact, index) => (
              <Fact
                key={`${fact.label}-${index}`}
                icon={
                  <Image
                    source={fact.icon}
                    style={styles.icon}
                    contentFit="contain"
                  />
                }
                value={fact.value}
                label={fact.label}
              />
            ))}
          </View>
        </>
      ) : null}
    </RomieCard>
  );
}

function Fact({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <View style={styles.fact}>
      <View style={styles.factIcon}>{icon}</View>

      <View style={styles.factText}>
        <Text style={styles.factValue}>{value}</Text>

        <Text style={styles.factLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
  },
  why: {
    alignSelf: 'stretch',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  whyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: WHY_LINE_HEIGHT,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  divider: {
    alignSelf: 'stretch',
    height: 1,
    marginHorizontal: 16,
    backgroundColor: colors.white200,
  },
  facts: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    minHeight: 110,
  },
  fact: {
    flex: 1,
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  factIcon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 24,
    height: 24,
  },
  factText: {
    alignItems: 'center',
    gap: 8,
    marginHorizontal: -12,
  },
  factValue: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.blue900,
    textAlign: 'center',
  },
  factLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: -0.6,
    color: colors.gray500,
    textAlign: 'center',
  },
});

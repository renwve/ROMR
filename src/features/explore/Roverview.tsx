import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { TextReveal } from '@/components/TextReveal';
import { colors, fonts } from '@/constants/theme';
import type { DailyRecPage } from './content';
import { RomieCard, ROMIE_REVEAL_MS, useRomieGlow } from './RomieCard';
import { RomieHeading } from './RomieHeading';
import { WHY_THIS_IS_FOR_YOU } from './romieHeadings';

const WHY_LINE_HEIGHT = 18;

export function Roverview({
  page,
  play,
}: {
  page: DailyRecPage;
  play: boolean;
}) {
  const romie = useRomieGlow(play);

  const local = page.roverview !== undefined;

  const stayIcon =
    page.roverview === 'Food'
      ? require('@/assets/icons/stool.svg')
      : page.roverview === 'Hangout'
        ? require('@/assets/icons/clock.svg')
        : require('@/assets/icons/bed.svg');

  const hasFacts = Boolean(
    page.bestTime || page.flightTime || page.stay,
  );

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

      {hasFacts ? (
        <>
          <View style={styles.divider} />

          <View style={styles.facts}>
            {page.bestTime ? (
              <Fact
                icon={
                  <Image
                    source={require('@/assets/icons/calendar-dots.svg')}
                    style={styles.icon}
                  />
                }
                value={page.bestTime}
                label="Best time to visit"
              />
            ) : null}

            {page.flightTime ? (
              <Fact
                icon={
                  local ? (
                    <Image
                      source={require('@/assets/icons/car-simple.svg')}
                      style={styles.icon}
                    />
                  ) : (
                    <Image
                      source={require('@/assets/icons/airplane-in-flight-24.svg')}
                      style={[styles.icon, styles.plane]}
                    />
                  )
                }
                value={page.flightTime}
                label={page.travelLabel ?? 'Est. Flight time'}
              />
            ) : null}

            {page.stay ? (
              <Fact
                icon={
                  <Image
                    source={stayIcon}
                    style={styles.icon}
                  />
                }
                value={page.stay}
                label="Typical Stay"
              />
            ) : null}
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
  plane: {
    transform: [{ rotate: '-20deg' }],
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
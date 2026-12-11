import { StyleSheet, Text, View } from 'react-native';

import { ScalePressable } from '@/components/ScalePressable';
import { colors, fonts } from '@/constants/theme';
import type { Achievement, AchievementGroup } from './types';

// Room for the icon, a one-line title and a two-line description, with 12pt
// padding top and bottom.
const BADGE_HEIGHT = 120;

// Account's Achievements: a card per group (World, then each continent), two
// badges a row. Earned badges are blue100 like "New Collection"'s tiles;
// locked ones are white200, their icon faded and their title gray. In demo mode
// a locked badge can be tapped to unlock it (and tapped again to lock it).
export function AchievementGroups({
  groups,
  demoUnlocked,
  demo,
  onToggle,
}: {
  groups: AchievementGroup[];
  demoUnlocked: string[];
  demo: boolean;
  onToggle: (id: string) => void;
}) {
  const badge = (achievement: Achievement) => {
    const on = achievement.real || demoUnlocked.includes(achievement.id);
    const tappable = demo && !achievement.real;
    return (
      <ScalePressable
        key={achievement.id}
        accessibilityRole="button"
        accessibilityLabel={`${achievement.title}, ${on ? 'unlocked' : 'locked'}`}
        accessibilityState={{ disabled: !tappable }}
        disabled={!tappable}
        onPress={() => onToggle(achievement.id)}
        style={styles.badgeTarget}
        contentStyle={[styles.badge, on ? styles.badgeOn : styles.badgeOff]}>
        <Text style={[styles.icon, !on && styles.iconOff]}>{achievement.icon}</Text>
        <Text style={[styles.badgeTitle, !on && styles.badgeTitleOff]} numberOfLines={1}>
          {achievement.title}
        </Text>
        <Text style={styles.badgeDesc} numberOfLines={2}>
          {achievement.desc}
        </Text>
      </ScalePressable>
    );
  };

  return (
    <>
      {groups.map((group) => (
        <View key={group.title} style={styles.card}>
          <View style={styles.head}>
            <Text style={styles.title}>{group.title}</Text>
            {group.sub ? <Text style={styles.sub}>{group.sub}</Text> : null}
          </View>
          <View style={styles.grid}>{group.items.map(badge)}</View>
        </View>
      ))}
    </>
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
  sub: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  // Two a row, sharing the width either side of the 8pt gap.
  badgeTarget: {
    flexBasis: '40%',
    flexGrow: 1,
  },
  // Every badge is the same height, whether its description takes one line or
  // two, with its contents centred in it.
  badge: {
    height: BADGE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    padding: 12,
    borderRadius: 16,
  },
  badgeOn: {
    backgroundColor: colors.blue100,
  },
  badgeOff: {
    backgroundColor: colors.white200,
  },
  icon: {
    fontSize: 28,
    lineHeight: 36,
    includeFontPadding: false,
  },
  iconOff: {
    opacity: 0.3,
  },
  badgeTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    textAlign: 'center',
    color: colors.blue900,
  },
  badgeTitleOff: {
    color: colors.gray400,
  },
  badgeDesc: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: -0.6,
    textAlign: 'center',
    color: colors.gray500,
  },
});

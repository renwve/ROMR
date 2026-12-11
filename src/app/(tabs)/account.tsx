import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { NAV_TABS_CLEARANCE } from '@/components/NavBar';
import { AccountHeader, StatusBarSpace } from '@/components/PageHeader';
import { RubberBandScrollView } from '@/components/RubberBandScrollView';
import { ScalePressable } from '@/components/ScalePressable';
import { WhiteButton } from '@/components/WhiteButton';
import { colors, fonts } from '@/constants/theme';
import { AchievementGroups } from '@/features/account/AchievementGroups';
import { buildAchievements, visitedSet, worldPercent } from '@/features/account/achievements';
import { Avatar } from '@/features/account/Avatar';
import { COUNTRIES } from '@/features/account/data/countries';
import { PastTripCard } from '@/features/account/PastTripCard';
import { toggleIn, useProfile } from '@/features/account/ProfileContext';
import { WorldMapCard } from '@/features/account/WorldMapCard';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';

// Account (from the banjo branch, restyled to match the redesign; not in Figma
// yet): the traveller's profile and follower counts, a world map of the
// countries they've been to, their trip history and the achievements those
// trips earn. The header's pencil opens Edit Profile; "Add Trip" opens Add Trip;
// the follower counts open Followers / Following.
//
// At the bottom, Testing holds the tools for trying it out: demo mode (tap
// countries and badges to light them up), resetting the profile, and Restart
// Onboarding.
export default function AccountScreen() {
  const { profile, ready, update, reset } = useProfile();
  const { restart } = useOnboarding();
  const [demo, setDemo] = useState(false);

  if (!ready) return null;

  const visited = visitedSet(profile);
  const percent = worldPercent(visited);
  const groups = buildAchievements(visited, profile.trips);
  const badges = groups.flatMap((group) => group.items);
  const unlocked = badges.filter(
    (badge) => badge.real || profile.demoUnlocked.includes(badge.id),
  ).length;
  const followers = profile.people.filter((person) => person.followsMe).length;
  const following = profile.people.filter((person) => person.following).length;
  // Newest first.
  const trips = [...profile.trips].sort((a, b) => b.start.localeCompare(a.start));

  const confirmReset = () =>
    Alert.alert('Reset profile', 'Put the profile back the way it started?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: reset },
    ]);

  return (
    <View style={styles.page}>
      <StatusBarSpace />
      <AccountHeader />
      <RubberBandScrollView
        style={styles.page}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}>
        {/* RubberBandScrollView wraps its children in a view of its own, so the
            gap goes on this view rather than contentContainerStyle. */}
        <View style={styles.content}>
          <View style={styles.section}>
            <View style={styles.profileRow}>
              <Avatar name={profile.name} uri={profile.avatar} size={72} />
              <View style={styles.names}>
                <Text style={styles.name} numberOfLines={1}>
                  {profile.name}
                </Text>
                <Text style={styles.username} numberOfLines={1}>
                  {`@${profile.username}`}
                </Text>
              </View>
            </View>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            <View style={styles.stats}>
              <Stat
                value={followers}
                label="Followers"
                onPress={() => router.push({ pathname: '/people', params: { tab: 'Followers' } })}
              />
              <Stat
                value={following}
                label="Following"
                onPress={() => router.push({ pathname: '/people', params: { tab: 'Following' } })}
              />
              <Stat value={unlocked} label="Achievements" />
            </View>
          </View>

          <WorldMapCard
            visited={visited}
            percent={percent}
            demo={demo}
            onPressCountry={(code) => {
              if (demo) update((current) => ({ manual: toggleIn(current.manual, code) }));
            }}
          />

          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.heading}>Trip History</Text>
              <WhiteButton
                label="Add Trip"
                icon={require('@/assets/icons/plus.svg')}
                outlined
                onPress={() => router.push('/add-trip')}
                contentStyle={styles.smallButton}
              />
            </View>
            <View style={styles.list}>
              {trips.length ? (
                trips.map((trip) => <PastTripCard key={trip.id} trip={trip} />)
              ) : (
                <Text style={styles.empty}>No trips yet. Add your first one!</Text>
              )}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.heading}>Achievements</Text>
              <Text style={styles.count}>{`${unlocked} of ${badges.length} unlocked`}</Text>
            </View>
            <View style={styles.list}>
              <AchievementGroups
                groups={groups}
                demoUnlocked={profile.demoUnlocked}
                demo={demo}
                onToggle={(id) =>
                  update((current) => ({ demoUnlocked: toggleIn(current.demoUnlocked, id) }))
                }
              />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.heading}>Testing</Text>
            <View style={styles.card}>
              <View style={styles.demoRow}>
                <View style={styles.demoText}>
                  <Text style={styles.demoTitle}>Demo mode</Text>
                  <Text style={styles.demoHint}>
                    Tap countries to light them up, and badges to unlock them.
                  </Text>
                </View>
                {/* The switch's colours aren't from Figma: blue300 on, gray200 off. */}
                <Switch
                  value={demo}
                  onValueChange={setDemo}
                  trackColor={{ true: colors.blue300, false: colors.gray200 }}
                  thumbColor={colors.white100}
                  ios_backgroundColor={colors.gray200}
                />
              </View>
              {demo ? (
                <View style={styles.buttonRow}>
                  <WhiteButton
                    label="Visit everything"
                    outlined
                    style={styles.grow}
                    onPress={() =>
                      update({
                        manual: COUNTRIES.map((country) => country.code),
                        demoUnlocked: ['everest'],
                      })
                    }
                  />
                  <WhiteButton
                    label="Clear demo"
                    outlined
                    style={styles.grow}
                    onPress={() => update({ manual: [], demoUnlocked: [] })}
                  />
                </View>
              ) : null}
            </View>
            <View style={styles.buttonRow}>
              <WhiteButton
                label="Reset Profile"
                outlined
                style={styles.grow}
                onPress={confirmReset}
              />
              <WhiteButton
                label="Restart Onboarding"
                outlined
                style={styles.grow}
                onPress={restart}
              />
            </View>
          </View>
        </View>
      </RubberBandScrollView>
    </View>
  );
}

// A count and what it counts, in a chip like the Planner's filters. Followers
// and Following can be tapped to see who.
function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  return (
    <ScalePressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${value} ${label}`}
      disabled={!onPress}
      onPress={onPress}
      style={styles.grow}
      contentStyle={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  scroll: {
    // Scrolled to the end, the last of it rests 24pt above the nav bar.
    paddingBottom: NAV_TABS_CLEARANCE + 24,
  },
  content: {
    gap: 40,
    paddingHorizontal: 16,
    paddingTop: 22,
  },
  section: {
    gap: 16,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  list: {
    gap: 8,
  },
  grow: {
    flex: 1,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  names: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -1.2,
    color: colors.blue900,
  },
  username: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.gray500,
  },
  bio: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.7,
    color: colors.gray700,
  },
  stats: {
    flexDirection: 'row',
    gap: 4,
  },
  stat: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.white200,
    borderRadius: 12,
    backgroundColor: colors.white100,
  },
  statValue: {
    fontFamily: fonts.semiBold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -1,
    color: colors.blue900,
  },
  statLabel: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  heading: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -1,
    color: colors.dark800,
  },
  count: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  // A shorter WhiteButton for beside a heading.
  smallButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  empty: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray400,
  },
  card: {
    gap: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.white200,
    borderRadius: 24,
    backgroundColor: colors.white100,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  demoText: {
    flex: 1,
    gap: 2,
  },
  demoTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  demoHint: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
});

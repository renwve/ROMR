import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryTabs } from '@/components/CategoryTabs';
import { CollectionHeader, StatusBarSpace } from '@/components/PageHeader';
import { RubberBandScrollView } from '@/components/RubberBandScrollView';
import { ScalePressable } from '@/components/ScalePressable';
import { WhiteButton } from '@/components/WhiteButton';
import { SLIDE } from '@/constants/motion';
import { colors, fonts, shadows } from '@/constants/theme';
import { Avatar } from '@/features/account/Avatar';
import { useProfile } from '@/features/account/ProfileContext';

const TABS = ['Followers', 'Following'] as const;
type Tab = (typeof TABS)[number];

// Someone unfollowed on the Following tab fades away while those below slide
// up into their place, as a deleted collection does on Saved.
const LEAVE = FadeOut.duration(200);
const CLOSE_UP = LinearTransition.duration(SLIDE.duration);

// Account's Followers / Following (tapping either count): the traveller's
// @username as the title, the two lists as tabs, and a follow button on each
// person. Opens on the tab whose count was tapped (`tab`).
export default function PeopleScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const { profile, update } = useProfile();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>(params.tab === 'Following' ? 'Following' : 'Followers');

  const people = profile.people.filter((person) =>
    tab === 'Followers' ? person.followsMe : person.following,
  );
  const toggleFollow = (id: string) =>
    update((current) => ({
      people: current.people.map((person) =>
        person.id === id ? { ...person, following: !person.following } : person,
      ),
    }));

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <StatusBarSpace />
      <CollectionHeader title={`@${profile.username}`} />
      <CategoryTabs options={TABS} value={tab} onChange={setTab} />
      <RubberBandScrollView
        style={styles.page}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}>
        <View style={styles.list}>
          {people.length ? (
            people.map((person) => (
              <Animated.View
                key={`${tab}-${person.id}`}
                exiting={LEAVE}
                layout={CLOSE_UP}
                style={styles.row}>
                <Avatar name={person.name} size={48} />
                <View style={styles.names}>
                  <Text style={styles.name} numberOfLines={1}>
                    {person.name}
                  </Text>
                  <Text style={styles.username} numberOfLines={1}>
                    {`@${person.username}`}
                  </Text>
                </View>
                {person.following ? (
                  <WhiteButton
                    label={tab === 'Following' ? 'Unfollow' : 'Following'}
                    outlined
                    onPress={() => toggleFollow(person.id)}
                    contentStyle={styles.followButton}
                  />
                ) : (
                  <FollowButton
                    label={tab === 'Followers' ? 'Follow back' : 'Follow'}
                    onPress={() => toggleFollow(person.id)}
                  />
                )}
              </Animated.View>
            ))
          ) : (
            <Text style={styles.empty}>Nobody here yet.</Text>
          )}
        </View>
      </RubberBandScrollView>
    </View>
  );
}

// Follow, in the onboarding buttons' white-on-navy, as a pill the size of a
// small WhiteButton.
function FollowButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <ScalePressable
      accessibilityRole="button"
      onPress={onPress}
      contentStyle={[styles.followButton, styles.followNavy]}>
      <Text style={styles.followLabel}>{label}</Text>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.white100,
  },
  list: {
    gap: 4,
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  // Like a "Destination card": a gray200 outline with 12pt corners.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.gray200,
    borderRadius: 12,
    backgroundColor: colors.white100,
  },
  names: {
    flex: 1,
  },
  name: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  username: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  followButton: {
    minWidth: 104,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  followNavy: {
    alignItems: 'center',
    justifyContent: 'center',
    // The outlined WhiteButton beside it is 1pt bigger each way.
    margin: 1,
    borderRadius: 100,
    backgroundColor: colors.blue900,
    boxShadow: shadows.soft,
  },
  followLabel: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.white100,
  },
  empty: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray400,
  },
});

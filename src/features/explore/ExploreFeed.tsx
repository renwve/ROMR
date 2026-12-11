
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { NAV_CLEARANCE } from '@/components/NavBar';
import { RubberBandScrollView } from '@/components/RubberBandScrollView';
import { WhiteButton } from '@/components/WhiteButton';
import { SLIDE } from '@/constants/motion';

import type { ExploreContent } from './content';
import { DailyRecs } from './DailyRecs';
import { ExploreSkeleton } from './ExploreSkeleton';
import { PlaceSection } from './PlaceSection';

const PARKED = 3;

export function ExploreFeed({
  content,
  active,
  enterFrom,
  loaded,
}: {
  content: ExploreContent;
  active: boolean;
  enterFrom: 'left' | 'right' | null;
  loaded: boolean;
}) {
  const { width } = useWindowDimensions();

  const startsShown = active && enterFrom === null;

  const offset = useSharedValue(
    startsShown ? 0 : width * PARKED,
  );

  const wasActive = useRef(startsShown);

  useEffect(() => {
    if (wasActive.current === active) return;

    wasActive.current = active;

    if (active) {
      offset.set(enterFrom === 'left' ? -width : width);
      offset.set(withTiming(0, SLIDE));
    } else {
      offset.set(width * PARKED);
    }
  }, [active, enterFrom, width, offset]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.get() }],
  }));

  return (
    <Animated.View
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={
        active ? 'auto' : 'no-hide-descendants'
      }
      style={[styles.page, slideStyle]}
    >
      {loaded ? (
        <RubberBandScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <DailyRecs recs={content.recs} />

          {content.sections.map((section, index) => (
            <PlaceSection
              key={section.id ?? `${section.title}-${index}`}
              title={section.title}
              subtitle={section.subtitle}
              places={section.places ?? []}
              action={
                section.refine ? (
                  <WhiteButton
                    icon={require('@/assets/icons/faders-horizontal.svg')}
                    label="Refine"
                    outlined
                  />
                ) : undefined
              }
            />
          ))}

          <View style={styles.footer}>
            <WhiteButton
              icon={require('@/assets/icons/plus.svg')}
              label="Share your own plans"
              outlined
            />

            <WhiteButton
              icon={require('@/assets/icons/faders-horizontal.svg')}
              label="Refine your preferences"
              outlined
            />
          </View>
        </RubberBandScrollView>
      ) : (
        <ExploreSkeleton />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...StyleSheet.absoluteFill,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: NAV_CLEARANCE + 24,
  },
  footer: {
    gap: 8,
    paddingHorizontal: 16,
  },
});

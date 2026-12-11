import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { NAV_CLEARANCE } from '@/components/NavBar';
import { colors, fonts, shadows } from '@/constants/theme';
import { getBottomCornerRadius } from '../../../modules/display-corners';
import { ROMIE_GRADIENT, ROMIE_STOPS } from './RomieCard';

// The Romie gradient glowing in from the page's edges, in place of Figma's
// purple inner shadow (8pt blur): a band this wide, its inner edge softened by
// the blur.
const GLOW_BAND = 4;
const GLOW_BLUR = 4;
// Room round the white cover for its blur to spread into.
const GLOW_ROOM = GLOW_BLUR * 3;
// The page reaches the bottom of the screen, so its bottom corners follow the
// screen's own rounded corners (and the glow with them). Read once: it doesn't
// change while the app runs.
const SCREEN_CORNER = getBottomCornerRadius();
const COVER_CORNER = Math.max(SCREEN_CORNER - GLOW_BAND, 0);
// One full turn of the gradient round the border (not specified in Figma).
const GLOW_TURN = { duration: 4000, easing: Easing.linear };

// The star turns a quarter turn clockwise in 300ms, rests 400ms, and turns
// again, for as long as the page is up.
const STAR_TURN = { duration: 300, easing: Easing.inOut(Easing.quad) };
const STAR_REST = 400;

// How long the page takes to fade away once Explore is ready (not specified
// in Figma).
const FADE_OUT = { duration: 300, easing: Easing.out(Easing.quad) };

// Figma "Explore/Home - Loading Preferences": over Explore's feed (below the
// header and tabs) while it loads the traveller's first recommendations. A
// white200 card says "Give us a moment", with the Romie star turning in steps,
// while the Romie gradient turns round the page's border. Once `ready` (the
// first recommendations are in and their photos have downloaded) it fades out,
// then calls `onHidden`.
export function LoadingPreferences({ ready, onHidden }: { ready: boolean; onHidden: () => void }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const turn = useSharedValue(0);
  const star = useSharedValue(0);
  const shown = useSharedValue(1);

  useEffect(() => {
    turn.set(withRepeat(withTiming(1, GLOW_TURN), -1));
    // Four quarter turns, then back to 0 (the same as 360°) so it repeats.
    star.set(
      withRepeat(
        withSequence(
          withTiming(90, STAR_TURN),
          withDelay(STAR_REST, withTiming(180, STAR_TURN)),
          withDelay(STAR_REST, withTiming(270, STAR_TURN)),
          withDelay(STAR_REST, withTiming(360, STAR_TURN)),
          withDelay(STAR_REST, withTiming(0, { duration: 0 })),
        ),
        -1,
      ),
    );
  }, [turn, star]);

  useEffect(() => {
    if (!ready) return;
    shown.set(
      withTiming(0, FADE_OUT, (finished) => {
        if (finished) scheduleOnRN(onHidden);
      }),
    );
  }, [ready, shown, onHidden]);

  const pageStyle = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const turnStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.get() * 360}deg` }],
  }));
  const starStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${star.get()}deg` }],
  }));

  // The gradient runs across a square as wide as the page's diagonal, so it
  // covers every edge as it turns (as on a Romie card).
  const diagonal = size ? Math.hypot(size.width, size.height) : 0;

  return (
    <Animated.View
      style={[styles.page, pageStyle]}
      pointerEvents={ready ? 'none' : 'auto'}
      accessibilityLiveRegion="polite"
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }>
      {size ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              width: diagonal,
              height: diagonal,
              left: (size.width - diagonal) / 2,
              top: (size.height - diagonal) / 2,
            },
            turnStyle,
          ]}>
          <LinearGradient
            colors={ROMIE_GRADIENT}
            locations={ROMIE_STOPS}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
      {/* White over all but a band along the page's edges, its edge blurred.
          Only this still layer is blurred, never the turning gradient, so the
          blur is drawn once rather than every frame. */}
      <View style={styles.glow} pointerEvents="none">
        <View style={styles.glowCover} />
      </View>
      <View style={styles.centre}>
        <View style={styles.card}>
          <Text style={styles.message}>
            {'Give us a moment\nWe’re loading in your preferences'}
          </Text>
          <Animated.View style={starStyle}>
            <Image source={require('@/assets/images/romie-star.png')} style={styles.star} />
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    borderBottomLeftRadius: SCREEN_CORNER,
    borderBottomRightRadius: SCREEN_CORNER,
    backgroundColor: colors.white100,
  },
  glow: {
    position: 'absolute',
    inset: -GLOW_ROOM,
    // As a CSS string: React Native Web ignores the array form.
    filter: `blur(${GLOW_BLUR}px)`,
  },
  glowCover: {
    position: 'absolute',
    inset: GLOW_ROOM + GLOW_BAND,
    borderBottomLeftRadius: COVER_CORNER,
    borderBottomRightRadius: COVER_CORNER,
    backgroundColor: colors.white100,
  },
  // The card sits in the middle of what the nav bar leaves uncovered.
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: NAV_CLEARANCE,
  },
  // Figma: 300 × 400, its text 170pt from the top and the star 31pt below it.
  card: {
    width: 300,
    height: 400,
    alignItems: 'center',
    gap: 31,
    paddingTop: 170,
    borderRadius: 24,
    backgroundColor: colors.white200,
    boxShadow: shadows.soft,
  },
  message: {
    fontFamily: fonts.medium,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    textAlign: 'center',
    color: colors.blue900,
  },
  star: {
    width: 44,
    height: 44,
  },
});

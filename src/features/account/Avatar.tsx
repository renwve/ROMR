import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';

// Up to two initials ("Alex Rivera" → "AR").
function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

// A round profile photo, or the person's initials in navy on blue100 when they
// haven't picked one.
export function Avatar({
  name,
  uri,
  size = 72,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <Text
          style={[styles.initials, { fontSize: size * 0.36, letterSpacing: -0.05 * size * 0.36 }]}>
          {initials(name)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.blue100,
  },
  initials: {
    fontFamily: fonts.bold,
    color: colors.blue900,
    includeFontPadding: false,
  },
});

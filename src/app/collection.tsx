import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CollectionHeader, StatusBarSpace } from '@/components/PageHeader';
import { RubberBandScrollView } from '@/components/RubberBandScrollView';
import { colors, fonts } from '@/constants/theme';
import type { DailyRec } from '@/features/explore/content';
import { useCollections } from '@/features/saved/CollectionsContext';
import { EVERYTHING_ID, placePhoto, useSaves } from '@/features/saved/SavesContext';

type SavedRec = {
  id: string;
  rec: DailyRec;
};

// Figma "Saved - Open Collection": a collection's saves, newest first.
// The newest spans the width; the rest follow two to a row. The Everything
// Collection holds every save; the user's own collections, the ones picked for
// them.
export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { savedIds, placeFor } = useSaves();
  const { collections } = useCollections();
  const insets = useSafeAreaInsets();

  const collection = collections.find((own) => own.id === id);
  const title = id === EVERYTHING_ID ? 'The Everything Collection' : (collection?.name ?? '');
  const ids = id === EVERYTHING_ID ? savedIds : (collection?.saveIds ?? []);
  const saves: SavedRec[] = ids.flatMap((saveId): SavedRec[] => {
    const rec = placeFor(saveId);
    return rec ? [{ id: saveId, rec }] : [];
  });

  const [first, ...rest] = saves;

  const pairs = rest.reduce<SavedRec[][]>((rows, save, index) => {
    if (index % 2 === 0) {
      rows.push([save]);
    } else {
      rows[rows.length - 1].push(save);
    }

    return rows;
  }, []);

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <StatusBarSpace />

      <CollectionHeader title={title} />

      <RubberBandScrollView
        style={styles.page}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.list}>
          {first ? <SaveTile id={first.id} rec={first.rec} /> : null}

          {pairs.map((row) => (
            <View key={row[0].id} style={styles.row}>
              {row.map((save) => (
                <SaveTile key={save.id} id={save.id} rec={save.rec} />
              ))}

              {/* An odd one out keeps a half-width tile. */}
              {row.length === 1 ? <View style={styles.tile} /> : null}
            </View>
          ))}
        </View>
      </RubberBandScrollView>
    </View>
  );
}

// One save: its photo and title.
function SaveTile({ id, rec }: { id: string; rec: DailyRec }) {
  const photo = placePhoto(rec);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rec.title}
      onPress={() =>
        router.push({
          pathname: '/daily-rec',
          // The page reads the place from here, as when opened from Explore.
          params: { id, place: JSON.stringify(rec) },
        })
      }
      style={styles.tile}>
      <View style={styles.photo}>
        {photo ? <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </View>

      <Text style={styles.title} numberOfLines={1}>
        {rec.title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.white100,
  },
  content: {
    paddingTop: 38,
    paddingHorizontal: 16,
  },
  list: {
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  tile: {
    flex: 1,
    gap: 8,
  },
  photo: {
    height: 170,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: colors.blue100,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
});

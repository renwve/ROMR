
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScalePressable } from '@/components/ScalePressable';
import { TextReveal } from '@/components/TextReveal';
import { colors, fonts } from '@/constants/theme';
import type { RecReviews, Review } from './content';
import { RomieCard, ROMIE_REVEAL_MS, useRomieGlow } from './RomieCard';
import { RomieHeading } from './RomieHeading';
import { REVIEW_SUMMARY } from './romieHeadings';

const SUMMARY_LINE_HEIGHT = 18;

const STARS = [1, 2, 3, 4, 5];

function ratingWord(rating: number) {
  if (rating >= 4.5) return 'Excellent';
  if (rating >= 4) return 'Very good';
  if (rating >= 3) return 'Good';
  if (rating >= 2) return 'Fair';
  return 'Mixed';
}

function openLink(url?: string) {
  if (!url) return;
  void Linking.openURL(url);
}

type ReviewsProps = {
  reviews?: RecReviews;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
};

// The Reviews tab of a Daily Rec page.
// Real Google reviews are displayed with their original author attribution.
// Romie summarizes the returned reviews without generating fake review content.
export function Reviews({
  reviews,
  loading = false,
  error,
  onRetry,
}: ReviewsProps) {
  const romie = useRomieGlow(true);

  if (loading && !reviews) {
    return (
      <View style={styles.stateContainer}>
        <ActivityIndicator size="large" color={colors.blue300} />
        <Text style={styles.stateTitle}>Finding real reviews...</Text>
        <Text style={styles.stateDescription}>
          Romie is gathering reviews from Google Maps.
        </Text>
      </View>
    );
  }

  if (error && !reviews) {
    return (
      <View style={styles.stateContainer}>
        <Text style={styles.stateTitle}>Couldn't load reviews</Text>
        <Text style={styles.stateDescription}>{error}</Text>
        {onRetry ? (
          <ScalePressable
            accessibilityRole="button"
            onPress={onRetry}
            style={styles.retryTarget}
            contentStyle={styles.retryButton}>
            <Text style={styles.retryText}>Try again</Text>
          </ScalePressable>
        ) : null}
      </View>
    );
  }

  if (!reviews || reviews.items.length === 0) {
    return (
      <View style={styles.stateContainer}>
        <Text style={styles.stateTitle}>No reviews available yet</Text>
        <Text style={styles.stateDescription}>
          We couldn't find any public Google reviews for this place.
        </Text>
        {reviews?.googleMapsUri ? (
          <Pressable onPress={() => openLink(reviews.googleMapsUri)}>
            <Text style={styles.googleLink}>View on Google Maps</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const numericRating = Number(reviews.rating);

  return (
    <View style={styles.content}>
      <View style={styles.rating}>
        <View style={styles.score}>
          <Image
            source={require('@/assets/icons/star-rating-40.svg')}
            style={styles.star}
          />
          <Text style={styles.scoreText} numberOfLines={1}>
            {reviews.rating}/5
          </Text>
        </View>

        <View style={styles.ratingText}>
          <Text style={styles.ratingWord}>
            {Number.isFinite(numericRating)
              ? ratingWord(numericRating)
              : 'Google rating'}
          </Text>
          <Text style={styles.count}>{reviews.count} Reviews</Text>
        </View>
      </View>

      <RomieCard romie={romie}>
        <View style={styles.summary}>
          <View style={styles.summaryHeading}>
            <RomieHeading
              heading={REVIEW_SUMMARY}
              turn={romie.turn}
              glow={romie.glow}
            />
            <Text style={styles.source}>
              Google reviews, summarized by Romie
            </Text>
          </View>

          <TextReveal
            text={reviews.summary}
            style={styles.summaryText}
            lineHeight={SUMMARY_LINE_HEIGHT}
            background={colors.white100}
            play
            duration={ROMIE_REVEAL_MS}
          />
        </View>
      </RomieCard>

      <Text style={styles.reviewOrder}>
        {reviews.reviewOrder ??
          'Reviews are ordered by Google by relevance.'}
      </Text>

      <View style={styles.reviews}>
        {reviews.items.map((review, index) => (
          <ReviewPane
            key={`${review.username}-${review.when}-${index}`}
            review={review}
          />
        ))}
      </View>

      {reviews.googleMapsUri ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => openLink(reviews.googleMapsUri)}
          style={styles.allReviewsLink}>
          <Text style={styles.googleLink}>
            View this place on Google Maps
          </Text>
        </Pressable>
      ) : null}

      {loading ? (
        <View style={styles.refreshing}>
          <ActivityIndicator size="small" color={colors.blue300} />
          <Text style={styles.refreshingText}>Updating reviews...</Text>
        </View>
      ) : null}

      {error ? (
        <Text style={styles.inlineError}>{error}</Text>
      ) : null}
    </View>
  );
}

// Individual Google review pane.
// Reviewer counts are intentionally omitted because Google does not provide
// that information in the review response.
function ReviewPane({ review }: { review: Review }) {
  const [liked, setLiked] = useState(false);

  const hasRating =
    typeof review.rating === 'number' &&
    Number.isFinite(review.rating);

  const roundedRating = hasRating
    ? Math.round(review.rating as number)
    : 0;

  return (
    <View style={styles.pane}>
      <View style={styles.reviewer}>
        <View style={styles.reviewerInfo}>
          {review.authorPhotoUri ? (
            <Image
              source={{ uri: review.authorPhotoUri }}
              style={styles.avatar}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.avatar} />
          )}

          <View style={styles.reviewerText}>
            {review.authorUri ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => openLink(review.authorUri)}>
                <Text style={styles.username} numberOfLines={1}>
                  {review.username}
                </Text>
              </Pressable>
            ) : (
              <Text style={styles.username} numberOfLines={1}>
                {review.username}
              </Text>
            )}

            <Text style={styles.reviewerSource}>Google reviewer</Text>
          </View>
        </View>

        {review.flagContentUri ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Report this review on Google"
            hitSlop={10}
            onPress={() => openLink(review.flagContentUri)}>
            <Image
              source={require('@/assets/icons/dots-three.svg')}
              style={styles.more}
            />
          </Pressable>
        ) : null}
      </View>

      <View
        style={styles.stars}
        accessible
        accessibilityLabel={
          hasRating
            ? `${review.rating} out of 5 stars, ${review.when}`
            : `No rating, ${review.when}`
        }>
        <View style={styles.starRow}>
          {STARS.map((star) => (
            <Image
              key={star}
              source={require('@/assets/icons/star-rating.svg')}
              style={[
                styles.smallStar,
                star > roundedRating && styles.emptyStar,
              ]}
            />
          ))}
        </View>

        {hasRating ? (
          <Text style={styles.reviewRating}>
            {review.rating}/5
          </Text>
        ) : null}

        <Text style={styles.when}>{review.when}</Text>
      </View>

      <Text style={styles.reviewText} numberOfLines={6}>
        {review.text}
      </Text>

      {review.googleMapsUri ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => openLink(review.googleMapsUri)}
          style={styles.reviewGoogleLink}>
          <Text style={styles.googleLink}>View on Google Maps</Text>
        </Pressable>
      ) : null}

      <ScalePressable
        accessibilityRole="button"
        accessibilityState={{ selected: liked }}
        hitSlop={8}
        onPress={() => setLiked(!liked)}
        style={styles.helpfulTarget}
        contentStyle={styles.helpful}>
        <Image
          source={
            liked
              ? require('@/assets/icons/thumbs-up-liked.svg')
              : require('@/assets/icons/thumbs-up.svg')
          }
          style={styles.thumb}
        />
        <Text
          style={[
            styles.helpfulText,
            liked && styles.helpfulTextLiked,
          ]}>
          This was helpful
        </Text>
      </ScalePressable>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 16,
    padding: 16,
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: colors.white200,
    borderRadius: 24,
    backgroundColor: colors.white100,
  },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 4,
  },
  ratingText: {
    flex: 1,
  },
  star: {
    width: 40,
    height: 40,
  },
  scoreText: {
    flexShrink: 0,
    paddingRight: 4,
    fontFamily: fonts.semiBold,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -1.6,
    color: colors.blue900,
  },
  ratingWord: {
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.blue300,
  },
  count: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray700,
  },
  summary: {
    gap: 20,
    padding: 16,
  },
  summaryHeading: {
    gap: 4,
  },
  source: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  summaryText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: SUMMARY_LINE_HEIGHT,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  reviewOrder: {
    marginTop: -6,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: -0.4,
    color: colors.gray500,
  },
  reviews: {
    gap: 10,
  },
  pane: {
    gap: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.white200,
    borderRadius: 24,
    backgroundColor: colors.white100,
  },
  reviewer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingRight: 12,
  },
  reviewerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.echoGreen,
  },
  reviewerText: {
    flexShrink: 1,
    gap: 4,
  },
  username: {
    fontFamily: fonts.medium,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  reviewerSource: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  more: {
    width: 24,
    height: 24,
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  starRow: {
    flexDirection: 'row',
    gap: 4,
  },
  smallStar: {
    width: 16,
    height: 16,
  },
  emptyStar: {
    opacity: 0.25,
  },
  reviewRating: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.blue900,
  },
  when: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  reviewText: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.gray700,
  },
  reviewGoogleLink: {
    alignSelf: 'flex-start',
    marginTop: -12,
  },
  googleLink: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.blue300,
    textDecorationLine: 'underline',
  },
  helpfulTarget: {
    alignSelf: 'flex-start',
  },
  helpful: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  thumb: {
    width: 20,
    height: 20,
  },
  helpfulText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray500,
  },
  helpfulTextLiked: {
    color: colors.blue900,
  },
  stateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 28,
    paddingVertical: 56,
  },
  stateTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
    lineHeight: 22,
    color: colors.blue900,
    textAlign: 'center',
  },
  stateDescription: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.gray500,
    textAlign: 'center',
  },
  retryTarget: {
    marginTop: 4,
  },
  retryButton: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 20,
    backgroundColor: colors.blue900,
  },
  retryText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.white100,
  },
  allReviewsLink: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
  refreshing: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  refreshingText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.gray500,
  },
  inlineError: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.gray500,
    textAlign: 'center',
  },
});

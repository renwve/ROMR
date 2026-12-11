
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Platform,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { INPUT_CARD, KEYBOARD_GAP, PLAN_REST } from '@/components/NavBar';
import {
  LineCover,
  linesFromLayout,
  linesFromTextLayout,
  REVEAL_MS,
  revealSpans,
  type TextLine,
} from '@/components/TextReveal';
import { colors, fonts } from '@/constants/theme';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import type { ChatMessage } from './NewPlanContext';

// The user's message text wraps at this width (Figma "New Plan - Chatting");
// the assistant's can use the chat's full width.
const USER_TEXT_MAX = 250;
const BUBBLE_PADDING_X = 16;
const BUBBLE_PADDING_Y = 12;
// Where the text sits in the bubble, for the reveal's line covers.
const BUBBLE_PADDING = { x: BUBBLE_PADDING_X, y: BUBBLE_PADDING_Y };
const LINE_HEIGHT = 20;
// Layout rounds text to whole pixels, so the shown text gets this much more
// than it measured (reaching into the bubble's padding) to keep its line breaks.
const TEXT_SLACK = 1;

// Figma "Chat Box Animation": a bubble enters as a 24pt-wide pill and springs
// out to its full width, from its own side, overshooting by about 3% before it
// settles. The width move takes 600ms (75.541% of a 794.27ms timeline that
// then holds).
const GROW_FROM = 24;
const GROW_MS = 600;
// That spring as Figma exports it: CSS linear() stops, evenly spaced in time.
const GROW_EASING = [
  0, 0.0196, 0.0706, 0.1428, 0.228, 0.3195, 0.4123, 0.5026, 0.5877, 0.6657,
  0.7357, 0.7971, 0.8499, 0.8944, 0.9311, 0.9607, 0.984, 1.0017, 1.0147,
  1.0238, 1.0296, 1.0327, 1.0338, 1.0334, 1.0318, 1.0294, 1.0266, 1.0235,
  1.0204, 1.0173, 1.0144, 1.0117, 1.0093, 1.0072, 1.0054, 1.0038, 1.0025,
  1.0015, 1.0007, 1, 0.9996, 0.9992, 0.999, 0.9989, 0.9989, 0.9989, 0.9989,
  0.999, 0.9991, 0.9992, 0.9993,
];
const GROW_STOPS = GROW_EASING.map((_, i) => i / (GROW_EASING.length - 1));

type DataObject = Record<string, unknown>;

function asObject(value: unknown): DataObject {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as DataObject;
  }
  return {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return fallback;
}

function formatAmount(value: unknown, currency: string) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return asText(value, 'Not provided');
  }

  return `${currency} ${value.toLocaleString()}`;
}

function ResponseHeading({ children }: { children: string }) {
  if (!children) return null;

  return <Text style={styles.responseHeading}>{children}</Text>;
}

function ResponseText({ children }: { children: string }) {
  if (!children) return null;

  return <Text style={styles.responseText}>{children}</Text>;
}

function ResponseCard({
  children,
}: {
  children: ReactNode;
}) {
  return <View style={styles.responseCard}>{children}</View>;
}

function BulletList({ items }: { items: unknown[] }) {
  const validItems = items
    .map((item) => asText(item))
    .filter((item) => item.length > 0);

  if (validItems.length === 0) return null;

  return (
    <View style={styles.bulletList}>
      {validItems.map((item, index) => (
        <View key={`${item}-${index}`} style={styles.bulletRow}>
          <View style={styles.bullet} />
          <Text style={styles.responseText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function InfoLine({
  label,
  value,
}: {
  label: string;
  value: unknown;
}) {
  const text = asText(value);
  if (!text) return null;

  return (
    <View style={styles.infoLine}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{text}</Text>
    </View>
  );
}

function ItemList({
  items,
  renderItem,
}: {
  items: unknown[];
  renderItem: (item: DataObject, index: number) => ReactNode;
}) {
  const validItems = items.map(asObject);

  if (validItems.length === 0) return null;

  return (
    <View style={styles.responseList}>
      {validItems.map((item, index) => (
        <View key={`${asText(item.name) || asText(item.title) || 'item'}-${index}`}>
          {renderItem(item, index)}
        </View>
      ))}
    </View>
  );
}

function StructuredResponse({ message }: { message: ChatMessage }) {
  const response = message.response;
  if (!response) return null;

  const data = asObject(response.data);

  switch (response.type) {
    case 'destinations':
      return (
        <View style={styles.structuredResponse}>
          <ItemList
            items={asArray(data.items)}
            renderItem={(item) => (
              <ResponseCard>
                <ResponseHeading>{asText(item.name, 'Destination')}</ResponseHeading>
                <Text style={styles.responseMeta}>{asText(item.country)}</Text>
                <ResponseText>{asText(item.description)}</ResponseText>
                <InfoLine label="Best time to visit" value={item.bestTimeToVisit} />
                <InfoLine label="Budget level" value={item.budgetLevel} />
                {asArray(item.highlights).length > 0 && (
                  <>
                    <Text style={styles.smallHeading}>Highlights</Text>
                    <BulletList items={asArray(item.highlights)} />
                  </>
                )}
              </ResponseCard>
            )}
          />
        </View>
      );

    case 'itinerary':
      return (
        <View style={styles.structuredResponse}>
          <ResponseCard>
            <ResponseHeading>{asText(data.destination, 'Your itinerary')}</ResponseHeading>
            <InfoLine label="Duration" value={data.duration} />
          </ResponseCard>

          <ItemList
            items={asArray(data.days)}
            renderItem={(day) => (
              <ResponseCard>
                <Text style={styles.dayLabel}>DAY {asText(day.day)}</Text>
                <ResponseHeading>{asText(day.title, 'Daily plan')}</ResponseHeading>
                <ItemList
                  items={asArray(day.activities)}
                  renderItem={(activity) => (
                    <View style={styles.activityItem}>
                      <Text style={styles.activityTime}>
                        {asText(activity.time)}
                      </Text>
                      <Text style={styles.itemTitle}>
                        {asText(activity.title, 'Activity')}
                      </Text>
                      <ResponseText>{asText(activity.description)}</ResponseText>
                      <InfoLine label="Location" value={activity.location} />
                    </View>
                  )}
                />
              </ResponseCard>
            )}
          />

          {asArray(data.notes).length > 0 && (
            <ResponseCard>
              <ResponseHeading>Travel Notes</ResponseHeading>
              <BulletList items={asArray(data.notes)} />
            </ResponseCard>
          )}
        </View>
      );

    case 'budget': {
      const total = asObject(data.estimatedTotal);
      const currency = asText(data.currency, 'Estimated');

      return (
        <View style={styles.structuredResponse}>
          <ResponseCard>
            <Text style={styles.responseMeta}>
              {asText(data.destination)}
              {data.duration ? ` · ${asText(data.duration)}` : ''}
            </Text>
            <Text style={styles.budgetLabel}>Estimated total</Text>
            <Text style={styles.budgetTotal}>
              {formatAmount(total.low, currency)} – {formatAmount(total.high, currency)}
            </Text>
            <Text style={styles.responseMeta}>
              Approximate costs, not guaranteed prices.
            </Text>
          </ResponseCard>

          <ResponseCard>
            <ResponseHeading>Budget Breakdown</ResponseHeading>
            <ItemList
              items={asArray(data.categories)}
              renderItem={(category) => (
                <View style={styles.budgetCategory}>
                  <Text style={styles.itemTitle}>
                    {asText(category.name, 'Expense')}
                  </Text>
                  <Text style={styles.budgetRange}>
                    {formatAmount(category.low, currency)} – {formatAmount(category.high, currency)}
                  </Text>
                  <ResponseText>{asText(category.notes)}</ResponseText>
                </View>
              )}
            />
          </ResponseCard>

          {asArray(data.assumptions).length > 0 && (
            <ResponseCard>
              <ResponseHeading>Assumptions</ResponseHeading>
              <BulletList items={asArray(data.assumptions)} />
            </ResponseCard>
          )}
        </View>
      );
    }

    case 'weather':
      return (
        <View style={styles.structuredResponse}>
          <ResponseCard>
            <ResponseHeading>{asText(data.location, 'Weather Overview')}</ResponseHeading>
            <Text style={styles.responseMeta}>{asText(data.period)}</Text>
            <ResponseText>{asText(data.summary)}</ResponseText>
            <InfoLine label="Typical temperature" value={data.temperature} />
            <InfoLine label="Rainfall" value={data.rainfall} />
            <Text style={styles.responseMeta}>
              {data.liveDataAvailable === true
                ? 'Live weather information was provided.'
                : 'Seasonal guidance only — this is not a live forecast.'}
            </Text>
          </ResponseCard>
          {asArray(data.clothingAdvice).length > 0 && (
            <ResponseCard>
              <ResponseHeading>What to Wear</ResponseHeading>
              <BulletList items={asArray(data.clothingAdvice)} />
            </ResponseCard>
          )}
        </View>
      );

    case 'food':
      return (
        <View style={styles.structuredResponse}>
          <ItemList
            items={asArray(data.items)}
            renderItem={(item) => (
              <ResponseCard>
                <ResponseHeading>{asText(item.name, 'Local Dish')}</ResponseHeading>
                <ResponseText>{asText(item.description)}</ResponseText>
                <InfoLine label="Where to try it" value={item.whereToTry} />
                <InfoLine label="Good to know" value={item.notes} />
              </ResponseCard>
            )}
          />
        </View>
      );

    case 'transport':
      return (
        <View style={styles.structuredResponse}>
          <ResponseCard>
            <ResponseHeading>{asText(data.destination, 'Getting Around')}</ResponseHeading>
            <ItemList
              items={asArray(data.options)}
              renderItem={(option) => (
                <View style={styles.transportOption}>
                  <ResponseHeading>{asText(option.mode, 'Transport option')}</ResponseHeading>
                  <InfoLine label="Estimated duration" value={option.duration} />
                  <InfoLine label="Estimated cost" value={option.costEstimate} />
                  <ResponseText>{asText(option.notes)}</ResponseText>
                </View>
              )}
            />
          </ResponseCard>
        </View>
      );

    case 'comparison':
      return (
        <View style={styles.structuredResponse}>
          <ItemList
            items={asArray(data.items)}
            renderItem={(item) => (
              <ResponseCard>
                <ResponseHeading>{asText(item.name, 'Destination')}</ResponseHeading>
                <Text style={styles.responseMeta}>{asText(item.country)}</Text>
                <InfoLine label="Budget level" value={item.budgetLevel} />
                {asArray(item.pros).length > 0 && (
                  <>
                    <Text style={styles.smallHeading}>Advantages</Text>
                    <BulletList items={asArray(item.pros)} />
                  </>
                )}
                {asArray(item.cons).length > 0 && (
                  <>
                    <Text style={styles.smallHeading}>Things to consider</Text>
                    <BulletList items={asArray(item.cons)} />
                  </>
                )}
              </ResponseCard>
            )}
          />
          {asText(data.recommendation) ? (
            <ResponseCard>
              <ResponseHeading>ROMR's Recommendation</ResponseHeading>
              <ResponseText>{asText(data.recommendation)}</ResponseText>
            </ResponseCard>
          ) : null}
        </View>
      );

    case 'packing_list':
      return (
        <View style={styles.structuredResponse}>
          <ResponseCard>
            <ResponseHeading>{asText(data.destination, 'Packing List')}</ResponseHeading>
            <Text style={styles.responseMeta}>{asText(data.period)}</Text>
          </ResponseCard>
          <ItemList
            items={asArray(data.categories)}
            renderItem={(category) => (
              <ResponseCard>
                <ResponseHeading>{asText(category.name, 'Essentials')}</ResponseHeading>
                <BulletList items={asArray(category.items)} />
              </ResponseCard>
            )}
          />
        </View>
      );

    case 'accommodation':
      return (
        <View style={styles.structuredResponse}>
          <ResponseCard>
            <ResponseHeading>Where to Stay</ResponseHeading>
            <Text style={styles.responseMeta}>{asText(data.destination)}</Text>
          </ResponseCard>
          <ItemList
            items={asArray(data.areas)}
            renderItem={(area) => (
              <ResponseCard>
                <ResponseHeading>{asText(area.name, 'Area')}</ResponseHeading>
                <ResponseText>{asText(area.description)}</ResponseText>
                <InfoLine label="Budget level" value={area.budgetLevel} />
                {asArray(area.goodFor).length > 0 && (
                  <>
                    <Text style={styles.smallHeading}>Good for</Text>
                    <BulletList items={asArray(area.goodFor)} />
                  </>
                )}
              </ResponseCard>
            )}
          />
        </View>
      );

    case 'activities':
      return (
        <View style={styles.structuredResponse}>
          <ItemList
            items={asArray(data.items)}
            renderItem={(item) => (
              <ResponseCard>
                <ResponseHeading>{asText(item.name, 'Activity')}</ResponseHeading>
                <ResponseText>{asText(item.description)}</ResponseText>
                <InfoLine label="Location" value={item.location} />
                <InfoLine label="Suggested duration" value={item.duration} />
                <InfoLine label="Budget level" value={item.budgetLevel} />
              </ResponseCard>
            )}
          />
        </View>
      );

    case 'tips':
      return (
        <View style={styles.structuredResponse}>
          <ItemList
            items={asArray(data.items)}
            renderItem={(item) => (
              <ResponseCard>
                <ResponseHeading>{asText(item.title, 'Travel Tip')}</ResponseHeading>
                <ResponseText>{asText(item.description)}</ResponseText>
              </ResponseCard>
            )}
          />
        </View>
      );

    case 'general':
    default:
      return (
        <View style={styles.structuredResponse}>
          {asText(data.text) ? (
            <ResponseCard>
              <ResponseText>{asText(data.text)}</ResponseText>
            </ResponseCard>
          ) : null}
        </View>
      );
  }
}

// Figma "New Plan - Chatting": the conversation under the New Plan header.
export function Chat({
  messages,
  isLoading = false,
}: {
  messages: ChatMessage[];
  isLoading?: boolean;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const keyboardHeight = useKeyboardHeight();

  // Keeps the last message clear of the input card, wherever the keyboard puts it.
  const footerStyle = useAnimatedStyle(() => ({
    height: Math.max(PLAN_REST, keyboardHeight.value + KEYBOARD_GAP) + INPUT_CARD,
  }));

  return (
    <ScrollView
      ref={scroll}
      style={styles.scroll}
      contentContainerStyle={styles.thread}
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
      {messages.map((message) => (
        <Bubble key={message.id} message={message} />
      ))}
      {isLoading ? (
        <View style={styles.loadingRow}>
          <View style={styles.loadingBubble}>
            <Text style={styles.loadingText}>ROMR is thinking...</Text>
          </View>
        </View>
      ) : null}
      <Animated.View style={footerStyle} />
    </ScrollView>
  );
}

function Bubble({ message }: { message: ChatMessage }) {
  const fromUser = message.from === 'user';
  const textColor = fromUser ? colors.dark800 : colors.white100;
  const bubbleColor = fromUser ? colors.blue100 : colors.dark800;
  const textStyle = [
    styles.text,
    { color: textColor, maxWidth: fromUser ? USER_TEXT_MAX : undefined },
  ];
  // The bubble's settled width, measured from an invisible copy before it shows.
  const [fullWidth, setFullWidth] = useState<number | null>(null);
  // Where the shown text's lines landed, so the reveal can sweep along them.
  const [lines, setLines] = useState<TextLine[] | null>(null);
  const grow = useSharedValue(0);
  const reveal = useSharedValue(0);

  useEffect(() => {
    if (fullWidth === null) return;
    grow.set(withTiming(1, { duration: GROW_MS, easing: Easing.linear }));
  }, [fullWidth, grow]);

  useEffect(() => {
    if (lines === null) return;
    reveal.set(withTiming(1, { duration: REVEAL_MS, easing: Easing.linear }));
  }, [lines, reveal]);

  const growStyle = useAnimatedStyle(() => {
    const target = fullWidth ?? GROW_FROM;
    const eased = interpolate(grow.value, GROW_STOPS, GROW_EASING);
    return { width: GROW_FROM + (target - GROW_FROM) * eased };
  });

  // Each line's share of the reveal (each bubble's text reveals like TextReveal).
  const spans = lines ? revealSpans(lines) : null;

  return (
    <View style={fromUser ? styles.userRow : styles.assistantRow}>
      {fullWidth === null ? (
        <View
          pointerEvents="none"
          style={[styles.bubble, styles.measure]}
          onLayout={(event) => setFullWidth(event.nativeEvent.layout.width)}>
          <Text style={textStyle}>{message.text}</Text>
        </View>
      ) : (
        // Clips the text while it grows; the text sits at its settled width,
        // pinned to the bubble's anchored side, so it never reflows.
        <Animated.View
          style={[
            styles.bubbleClip,
            { backgroundColor: bubbleColor, alignItems: fromUser ? 'flex-end' : 'flex-start' },
            growStyle,
          ]}>
          <View style={[styles.bubble, { width: fullWidth }]}>
            {/* One plain Text that's never restyled while it reveals, so its
                letter spacing and line breaks stay exactly as measured. */}
            <Text
              style={[
                textStyle,
                {
                  width: fullWidth - BUBBLE_PADDING_X * 2 + TEXT_SLACK,
                  marginRight: -TEXT_SLACK,
                  opacity: lines ? 1 : 0,
                },
              ]}
              onTextLayout={(event) => {
                if (Platform.OS === 'web' || lines) return;
                setLines(linesFromTextLayout(event));
              }}
              onLayout={(event) => {
                // react-native-web has no onTextLayout.
                if (Platform.OS !== 'web' || lines) return;
                setLines(linesFromLayout(event, LINE_HEIGHT));
              }}>
              {message.text}
            </Text>
            {spans?.map(({ line, from, to }, i) => (
              <LineCover
                key={i}
                line={line}
                from={from}
                to={to}
                reveal={reveal}
                color={bubbleColor}
                offset={BUBBLE_PADDING}
              />
            ))}
          </View>
        </Animated.View>
      )}

      {!fromUser && message.response ? (
        <StructuredResponse message={message} />
      ) : null}

      {message.time ? <Text style={styles.time}>{message.time}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  thread: {
    gap: 14,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 16,
  },
  userRow: {
    alignItems: 'flex-end',
    gap: 4,
  },
  assistantRow: {
    alignItems: 'flex-start',
    gap: 6,
    width: '100%',
  },
  bubble: {
    paddingHorizontal: BUBBLE_PADDING_X,
    paddingVertical: BUBBLE_PADDING_Y,
  },
  bubbleClip: {
    borderRadius: 13,
    overflow: 'hidden',
  },
  measure: {
    position: 'absolute',
    opacity: 0,
  },
  text: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: LINE_HEIGHT,
    letterSpacing: -0.35,
  },
  time: {
    alignSelf: 'flex-end',
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: -0.2,
    color: colors.gray400,
    marginTop: 1,
    marginRight: 2,
  },
  structuredResponse: {
    width: '100%',
    gap: 7,
  },
  responseCard: {
    width: '100%',
    backgroundColor: colors.dark800,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 6,
  },
  responseHeading: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 19,
    letterSpacing: -0.35,
    color: colors.white100,
  },
  responseText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: -0.2,
    color: colors.white200,
  },
  responseMeta: {
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: -0.1,
    color: colors.gray300,
  },
  responseList: {
    gap: 7,
  },
  smallHeading: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.blue100,
    marginTop: 2,
  },
  bulletList: {
    gap: 5,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bullet: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.blue100,
    marginTop: 6,
  },
  infoLine: {
    gap: 1,
  },
  infoLabel: {
    fontFamily: fonts.medium,
    fontSize: 10,
    lineHeight: 14,
    color: colors.gray300,
  },
  infoValue: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 16,
    color: colors.white100,
  },
  dayLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.blue100,
  },
  activityItem: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.gray700,
    paddingTop: 8,
    gap: 4,
  },
  activityTime: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.blue100,
  },
  itemTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 17,
    color: colors.white100,
  },
  budgetLabel: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.gray300,
  },
  budgetTotal: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 26,
    color: colors.white100,
  },
  budgetCategory: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.gray700,
    paddingTop: 8,
    gap: 4,
  },
  budgetRange: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.blue100,
  },
  transportOption: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.gray700,
    paddingTop: 8,
    gap: 5,
  },
  loadingRow: {
    alignItems: 'flex-start',
    width: '100%',
  },
  loadingBubble: {
    backgroundColor: colors.dark800,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  loadingText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.gray300,
  },
});

/**
 * One topic-icon lookup for Study a Topic and My Lists.
 * Study a Topic passes wellSize 56, which keeps the original sizes.
 */
import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

export const BASIC_WORDS_KEY = '__basic_words__';

const VECTOR_ICON_SIZE = 28;
/** Ionicons "body". At 36 points the painted figure is about 36 points tall. */
const BODY_GLYPH_SIZE = 36;
/** Ascender-to-descender box, so the line holds the ink and stays centered. */
const BODY_GLYPH_LINE = 37;
const BODY_COLOR = '#FF6F91';
const BODY_WELL = '#FFEEF2';

type IconWell = 'orange' | 'purple' | 'teal' | 'food' | 'blue' | 'nature';

interface CategoryIcon {
  source: number;
  well: IconWell;
  width: number;
  height: number;
  /** The asset already includes its circular well. */
  baked?: boolean;
}

const BOOK_ICON: CategoryIcon = {
  source: require('@/assets/images/lists/icon-books.png'),
  well: 'orange',
  width: 28,
  height: 28,
};

const CATEGORY_ICONS: Record<string, CategoryIcon> = {
  [BASIC_WORDS_KEY]: BOOK_ICON,
  people: {
    source: require('@/assets/images/lists/icon-people.png'),
    well: 'purple',
    width: 30,
    height: 30,
  },
  home: {
    source: require('@/assets/images/lists/icon-home.png'),
    well: 'teal',
    width: 28,
    height: 30,
  },
  food: {
    source: require('@/assets/images/lists/icon-food.png'),
    well: 'food',
    width: 30,
    height: 30,
  },
  nature: {
    source: require('@/assets/images/lists/icon-nature.png'),
    well: 'nature',
    width: 30,
    height: 30,
  },
  animals: {
    source: require('@/assets/images/lists/icon-paw.png'),
    well: 'blue',
    width: 28,
    height: 28,
  },
};

/** Library icons in the 56 pt circle. Omitted colors use the existing purple. */
export const VECTOR_TOPIC_ICONS: Record<
  string,
  {
    name: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
    color?: string;
    background?: string;
  }
> = {
  // Drawn with Ionicons "body", not this community name.
  body: { name: 'human-male', color: BODY_COLOR, background: BODY_WELL },
  travel: { name: 'airplane', color: '#4A7FA5', background: '#E9F0F4' },
  work: { name: 'briefcase', color: '#7A5642', background: '#EFEBE8' },
  emotions: { name: 'emoticon-happy', color: '#C08448', background: '#F7F0E9' },
  health: { name: 'heart-pulse', color: '#C4544F', background: '#F8EAEA' },
  time: { name: 'clock', color: '#1C1C1C', background: '#E4E4E4' },
  technology: { name: 'laptop', color: '#7A828A', background: '#EFF0F1' },
  objects: { name: 'cube', color: '#8A6246', background: '#F1ECE9' },
  shopping: { name: 'cart', color: '#3E8F5A', background: '#E8F2EB' },
  culture: { name: 'drama-masks', color: '#2E9CB0', background: '#E6F4F7' },
  leisure: { name: 'party-popper' },
  connectors: { name: 'link-variant', color: '#6F7378', background: '#EEEEEF' },
};

const KNOWN_TOPIC_KEYS = new Set([
  ...Object.keys(CATEGORY_ICONS),
  ...Object.keys(VECTOR_TOPIC_ICONS),
]);

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Exact original topic title, used only to fill a missing stored key. */
export function topicKeyForExactCuratedName(name: string): string | undefined {
  if (name === 'Basic Words') return BASIC_WORDS_KEY;
  const key = name.charAt(0).toLowerCase() + name.slice(1);
  if (KNOWN_TOPIC_KEYS.has(key) && capitalise(key) === name) return key;
  return undefined;
}

export function isKnownTopicIcon(topicKey: string | undefined): boolean {
  return !!topicKey && KNOWN_TOPIC_KEYS.has(topicKey);
}

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function TopicIcon({ topicKey, wellSize }: { topicKey: string; wellSize: number }) {
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const vector = VECTOR_TOPIC_ICONS[topicKey];
  const image = CATEGORY_ICONS[topicKey] ?? BOOK_ICON;
  const wellColor = {
    orange: hexAlpha(palette.listIconOrange, 0.12),
    purple: hexAlpha(palette.primary, 0.12),
    teal: hexAlpha(palette.teal, 0.12),
    food: hexAlpha(palette.listIconFood, 0.12),
    blue: hexAlpha(palette.listIconBlue, 0.12),
    nature: hexAlpha(palette.listIconNature, 0.12),
  }[image.well];

  if (vector) {
    return (
      <View
        style={[
          styles.well,
          {
            width: wellSize,
            height: wellSize,
            borderRadius: wellSize / 2,
            backgroundColor: vector.background ?? hexAlpha(palette.primary, 0.12),
          },
        ]}
      >
        {topicKey === 'body' ? (
          <Ionicons
            name="body"
            size={BODY_GLYPH_SIZE}
            color={vector.color ?? BODY_COLOR}
            style={styles.bodyGlyph}
          />
        ) : (
          <MaterialCommunityIcons
            name={vector.name}
            size={VECTOR_ICON_SIZE}
            color={vector.color ?? palette.primary}
          />
        )}
      </View>
    );
  }

  if (image.baked) {
    return (
      <Image
        source={image.source}
        style={{ width: wellSize, height: wellSize }}
        accessibilityIgnoresInvertColors
      />
    );
  }

  return (
    <View
      style={[
        styles.well,
        {
          width: wellSize,
          height: wellSize,
          borderRadius: wellSize / 2,
          backgroundColor: wellColor,
        },
      ]}
    >
      <Image
        source={image.source}
        style={{ width: image.width, height: image.height }}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  well: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyGlyph: {
    lineHeight: BODY_GLYPH_LINE,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});

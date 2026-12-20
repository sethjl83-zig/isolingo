/**
 * One topic-icon lookup. Wells and the saved-list key rule live in listTopicIcon.
 * A 44-point or larger well keeps these glyph sizes. A smaller well scales them.
 */
import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Entypo from '@expo/vector-icons/Entypo';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import {
  BASIC_WORDS_KEY,
  LIST_ICON_GLYPH,
  listIconScale,
} from '@/src/components/lists/listTopicIcon';

export { BASIC_WORDS_KEY, isKnownTopicIcon, LIST_ICON_WELL } from '@/src/components/lists/listTopicIcon';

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

type VectorTopicIcon =
  | {
      set: 'ionicons';
      name: React.ComponentProps<typeof Ionicons>['name'];
      color?: string;
      background?: string;
    }
  | {
      set: 'material-community';
      name: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
      color?: string;
      background?: string;
    }
  | {
      set: 'entypo';
      name: React.ComponentProps<typeof Entypo>['name'];
      color?: string;
      background?: string;
    };

/** Library icons in the 56 pt circle. Omitted colors use the existing purple. */
export const VECTOR_TOPIC_ICONS: Record<string, VectorTopicIcon> = {
  body: { set: 'ionicons', name: 'body', color: BODY_COLOR, background: BODY_WELL },
  travel: { set: 'material-community', name: 'airplane', color: '#4A7FA5', background: '#E9F0F4' },
  work: { set: 'material-community', name: 'briefcase', color: '#7A5642', background: '#EFEBE8' },
  emotions: { set: 'material-community', name: 'emoticon-happy', color: '#C08448', background: '#F7F0E9' },
  health: { set: 'material-community', name: 'heart-pulse', color: '#C4544F', background: '#F8EAEA' },
  time: { set: 'material-community', name: 'clock', color: '#1C1C1C', background: '#E4E4E4' },
  technology: { set: 'material-community', name: 'laptop', color: '#7A828A', background: '#EFF0F1' },
  objects: { set: 'material-community', name: 'cube', color: '#8A6246', background: '#F1ECE9' },
  shopping: { set: 'material-community', name: 'cart', color: '#3E8F5A', background: '#E8F2EB' },
  culture: { set: 'material-community', name: 'drama-masks', color: '#2E9CB0', background: '#E6F4F7' },
  leisure: { set: 'material-community', name: 'party-popper' },
  connectors: { set: 'material-community', name: 'link-variant', color: '#6F7378', background: '#EEEEEF' },
  music: { set: 'entypo', name: 'note', color: '#1C1C1C', background: '#E4E4E4' },
  sports: { set: 'ionicons', name: 'american-football', color: '#8B4513', background: '#E4E4E4' },
  civics: { set: 'material-community', name: 'bank', color: '#4E5D78', background: '#ECEFF3' },
  finance: { set: 'material-community', name: 'currency-usd', color: '#1F6B4A', background: '#E6F3EC' },
  school: { set: 'material-community', name: 'school', color: '#C47A2C', background: '#F8F1E6' },
  science: { set: 'material-community', name: 'flask', color: '#2A7A72', background: '#E7F4F2' },
};

/** These six turn font padding off so Android centers the glyph. Existing icons are unchanged. */
const ANDROID_CENTERED_TOPICS = new Set([
  'music',
  'sports',
  'civics',
  'finance',
  'school',
  'science',
]);

export { topicKeyForExactCuratedName } from '@/src/utils/curatedTopics';

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function TopicIcon({
  topicKey,
  wellSize,
  tint,
}: {
  topicKey: string;
  wellSize: number;
  /**
   * Chip drawing. The glyph uses this color and the well fill is left off.
   * Omit it everywhere else. Those callers keep the colored glyph and tinted well.
   */
  tint?: string;
}) {
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const scale = listIconScale(wellSize);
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
            backgroundColor: tint
              ? 'transparent'
              : (vector.background ?? hexAlpha(palette.primary, 0.12)),
          },
        ]}
      >
        {vector.set === 'ionicons' ? (
          <Ionicons
            name={vector.name}
            size={(vector.name === 'body' ? LIST_ICON_GLYPH.body : LIST_ICON_GLYPH.vector) * scale}
            color={tint ?? vector.color ?? (vector.name === 'body' ? BODY_COLOR : palette.primary)}
            style={
              tint
                ? styles.centeredGlyph
                : vector.name === 'body'
                  ? [styles.bodyGlyph, { lineHeight: LIST_ICON_GLYPH.bodyLine * scale }]
                  : ANDROID_CENTERED_TOPICS.has(topicKey)
                    ? styles.centeredGlyph
                    : undefined
            }
          />
        ) : vector.set === 'entypo' ? (
          <Entypo
            name={vector.name}
            size={LIST_ICON_GLYPH.vector * scale}
            color={tint ?? vector.color ?? palette.primary}
            style={
              tint || ANDROID_CENTERED_TOPICS.has(topicKey) ? styles.centeredGlyph : undefined
            }
          />
        ) : (
          <MaterialCommunityIcons
            name={vector.name}
            size={LIST_ICON_GLYPH.vector * scale}
            color={tint ?? vector.color ?? palette.primary}
            style={
              tint || ANDROID_CENTERED_TOPICS.has(topicKey) ? styles.centeredGlyph : undefined
            }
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
          backgroundColor: tint ? 'transparent' : wellColor,
        },
      ]}
    >
      <Image
        source={image.source}
        style={{
          width: image.width * scale,
          height: image.height * scale,
          ...(tint ? { tintColor: tint } : null),
        }}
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
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  centeredGlyph: {
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});

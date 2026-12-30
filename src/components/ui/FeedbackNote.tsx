import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  PixelRatio,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { HomeFonts } from '@/constants/homeFonts';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const infoIcon = require('@/assets/images/gameplay/info.png');

/** One-line box, about 10 percent under the old 15 + 20 + 15. */
const BOX_PAD = 13.5;

export function feedbackBoxHeight(fontScale = PixelRatio.getFontScale()) {
  const line = 20 * fontScale;
  return Math.round((15 + Math.max(20, line) + 15) * 0.9);
}

/** Blank or filled hint strip. margin 4 + border 2 + padding 12 + the 18-pt line. */
export function feedbackStripHeight(fontScale = PixelRatio.getFontScale()) {
  const line = 18 * fontScale;
  return Math.round(4 + 2 + 12 + line);
}

interface Props {
  tone: 'info' | 'correct';
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Locks the box to one reserved line and, with reserveNote, a strip under it. */
  singleLine?: boolean;
  /** Production. The strip under the box stays reserved even when blank. */
  reserveNote?: boolean;
  note?: string | null;
  /** Phrase inside note that opens a sheet. The strip height stays the same. */
  noteLink?: string | null;
  onNoteLink?: () => void;
  /** False keeps the empty slot. The message fills that same slot. */
  visible?: boolean;
}

/** Purple info note from Gameplay 2C. Correct uses the same card in teal. */
export default function FeedbackNote({
  tone,
  children,
  style,
  singleLine,
  reserveNote,
  note,
  noteLink,
  onNoteLink,
  visible = true,
}: Props) {
  const correct = tone === 'correct';
  const boxHeight = feedbackBoxHeight();
  const box = (
    <View
      style={[
        styles.note,
        correct && styles.correct,
        singleLine && {
          height: boxHeight,
          marginTop: 0,
          paddingVertical: BOX_PAD,
          paddingHorizontal: BOX_PAD,
        },
        singleLine ? null : style,
      ]}
    >
      <Image
        source={infoIcon}
        style={singleLine ? styles.iconFixed : styles.icon}
        tintColor={correct ? '#38A19A' : undefined}
      />
      <View style={[styles.body, singleLine && styles.bodySingle]}>{children}</View>
    </View>
  );

  if (!singleLine) return box;

  return (
    <View style={style}>
      {visible ? box : <View style={{ height: boxHeight }} />}
      {reserveNote ? <NoteSlot text={note} linkLabel={noteLink} onLink={onNoteLink} /> : null}
    </View>
  );
}

function NoteSlot({
  text,
  linkLabel,
  onLink,
}: {
  text?: string | null;
  linkLabel?: string | null;
  onLink?: () => void;
}) {
  return (
    <View style={[styles.slot, { height: feedbackStripHeight() }]}>
      {text ? <FeedbackExtra text={text} linkLabel={linkLabel} onLink={onLink} /> : null}
    </View>
  );
}

/** 18-point line plus this slop is at least 44 points, without growing the strip. */
const LINK_HIT_SLOP = { top: 16, bottom: 16, left: 12, right: 12 };

function FeedbackExtra({
  text,
  linkLabel,
  onLink,
}: {
  text: string;
  linkLabel?: string | null;
  onLink?: () => void;
}) {
  const scheme = useColorScheme();
  const palette = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }, [opacity, text]);

  const textStyle = [
    styles.extraText,
    { color: palette.subtext },
    Platform.OS === 'android' ? styles.androidText : null,
  ];
  const linkAt = linkLabel && onLink ? text.indexOf(linkLabel) : -1;
  const before = linkAt >= 0 && linkLabel ? text.slice(0, linkAt) : '';
  const after = linkAt >= 0 && linkLabel ? text.slice(linkAt + linkLabel.length) : '';

  return (
    <Animated.View
      style={[
        styles.extra,
        {
          opacity,
          backgroundColor: palette.card,
          borderColor: palette.border,
        },
      ]}
    >
      {linkAt >= 0 && linkLabel && onLink ? (
        <View style={styles.extraRow}>
          {before ? <Text style={textStyle}>{before}</Text> : null}
          <Pressable
            onPress={onLink}
            hitSlop={LINK_HIT_SLOP}
            accessibilityRole="link"
            accessibilityLabel={linkLabel}
          >
            <Text style={[textStyle, styles.link]}>{linkLabel}</Text>
          </Pressable>
          {after ? <Text style={textStyle}>{after}</Text> : null}
        </View>
      ) : (
        <Text style={textStyle} numberOfLines={1}>{text}</Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Platform.OS === 'android' ? '#EEEBF8' : 'rgba(94,81,164,0.06)',
    borderRadius: 12,
    padding: 15,
    marginTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  correct: {
    backgroundColor: Platform.OS === 'android' ? '#E8EEF5' : 'rgba(56,161,154,0.08)',
  },
  icon: { width: 20, height: 20 },
  iconFixed: { width: 18, height: 18 },
  body: { flex: 1, gap: 4, justifyContent: 'center' },
  bodySingle: { flexDirection: 'row', alignItems: 'center' },
  slot: { justifyContent: 'flex-end', overflow: 'hidden' },
  extra: {
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 15,
    justifyContent: 'center',
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  extraText: {
    fontFamily: HomeFonts.interRegular,
    fontWeight: 'normal',
    fontSize: 13,
    lineHeight: 18,
  },
  link: {
    color: '#5E51A4',
    textDecorationLine: 'underline',
  },
  androidText: { includeFontPadding: false },
});

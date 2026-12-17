/**
 * SCREEN — START
 * Static layout. The dashboard does not open this screen yet.
 * Direction and deck size live in component state and are not saved.
 */
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  PanResponder,
  Animated,
  Platform,
  PixelRatio,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';
import { TopicIcon } from '@/src/components/lists/TopicIcon';
import { LIST_ICON_WELL } from '@/src/components/lists/listTopicIcon';
import StudyButton from '@/src/components/ui/StudyButton';
import type { DirectionMode } from '@/src/types/state';
import type { Language } from '@/src/types/vocab';
import {
  defaultStartDeckSize,
  startActions,
  startDeckPills,
  studyingAllLine,
  wordCountLabel,
  type StartDeckSize,
} from '@/src/utils/startScreenState';

const backChevron = require('@/assets/images/lists/back-chevron.png');
const rowChevron = require('@/assets/images/lists/row-chevron.png');

/**
 * Stand-in content until the screen is wired.
 * Set hasSavedDeck to true to preview Continue and Start New.
 */
const START_PREVIEW = {
  listName: 'List 1',
  wordCount: 20,
  hasSavedDeck: false,
  savedDeckWordCount: 12,
};

const MODES: DirectionMode[] = ['target_to_native', 'native_to_target', 'mixed'];
const TRACK_HEIGHT = 29;
const KNOB_INSET = 2;
const TAP_MOVE = 8;

const androidFont = Platform.OS === 'android' ? { includeFontPadding: false as const } : null;

function languageCode(language: Language): string {
  if (language === 'fr') return 'Fr';
  if (language === 'es') return 'Sp';
  return 'Ge';
}

function segmentLabel(mode: DirectionMode, code: string): string {
  if (mode === 'native_to_target') return `En → ${code}`;
  if (mode === 'mixed') return 'Mixed';
  return `${code} → En`;
}

function nearestIndex(value: number): number {
  return Math.min(MODES.length - 1, Math.max(0, Math.round(value)));
}

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function DirectionSlider({
  language,
  direction,
  onChange,
}: {
  language: Language;
  direction: DirectionMode;
  onChange: (mode: DirectionMode) => void;
}) {
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const code = languageCode(language);
  const fontScale = PixelRatio.getFontScale();
  const fontSize = 13 * fontScale;
  const lineHeight = fontSize * (18 / 13);
  const directionRef = useRef(direction);
  const onChangeRef = useRef(onChange);
  directionRef.current = direction;
  onChangeRef.current = onChange;
  const segmentRef = useRef(194 / MODES.length);
  const trackWidthRef = useRef(194);
  const trackPageX = useRef(0);
  const trackRef = useRef<View>(null);
  const position = useRef(new Animated.Value(MODES.indexOf(direction))).current;
  const dragging = useRef(false);
  const dragOrigin = useRef(MODES.indexOf(direction));
  const [knobIndex, setKnobIndex] = useState(MODES.indexOf(direction));
  const [trackWidth, setTrackWidth] = useState(194);

  const rememberTrackX = () => {
    trackRef.current?.measureInWindow(x => {
      trackPageX.current = x;
    });
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragging.current = true;
        dragOrigin.current = MODES.indexOf(directionRef.current);
        rememberTrackX();
        position.stopAnimation(value => {
          dragOrigin.current = value;
        });
      },
      onPanResponderMove: (_, gesture) => {
        if (Math.hypot(gesture.dx, gesture.dy) < TAP_MOVE) return;
        const segment = segmentRef.current;
        const next = Math.min(
          MODES.length - 1,
          Math.max(0, dragOrigin.current + gesture.dx / segment),
        );
        position.setValue(next);
        const landed = nearestIndex(next);
        setKnobIndex(prev => (prev === landed ? prev : landed));
      },
      onPanResponderRelease: (event, gesture) => {
        dragging.current = false;
        const segment = segmentRef.current;
        const width = trackWidthRef.current;
        const tapped = Math.hypot(gesture.dx, gesture.dy) < TAP_MOVE;
        const touchedX = event.nativeEvent.locationX;
        const localX = touchedX >= 0 && touchedX <= width
          ? touchedX
          : gesture.x0 - trackPageX.current;
        const index = tapped
          ? Math.min(MODES.length - 1, Math.max(0, Math.floor(localX / segment)))
          : nearestIndex(dragOrigin.current + gesture.dx / segment);
        setKnobIndex(index);
        Animated.timing(position, {
          toValue: index,
          duration: 180,
          useNativeDriver: true,
        }).start();
        const next = MODES[index];
        if (next !== directionRef.current) onChangeRef.current(next);
      },
      onPanResponderTerminate: () => {
        dragging.current = false;
        const index = MODES.indexOf(directionRef.current);
        setKnobIndex(index);
        Animated.timing(position, {
          toValue: index,
          duration: 180,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  const segment = trackWidth / MODES.length;
  const knobShift = position.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [KNOB_INSET, segment + KNOB_INSET, segment * 2 + KNOB_INSET],
  });
  const labelStyle = [
    styles.segmentText,
    styles.segmentSlot,
    { fontSize, lineHeight, color: palette.primary },
  ];
  const selectedLabelStyle = [
    styles.segmentText,
    styles.selectedText,
    { fontSize, lineHeight, color: palette.buttonPrimaryText },
  ];

  return (
    <View
      ref={trackRef}
      onLayout={event => {
        const width = event.nativeEvent.layout.width;
        if (width <= 0) return;
        trackWidthRef.current = width;
        segmentRef.current = width / MODES.length;
        setTrackWidth(width);
        rememberTrackX();
      }}
      style={[styles.track, { backgroundColor: palette.badgeFill }]}
      accessibilityRole="adjustable"
      accessibilityLabel="Study direction"
      accessibilityValue={{ text: segmentLabel(direction, code) }}
      {...pan.panHandlers}
    >
      {MODES.map(mode => (
        <Text
          key={mode}
          style={labelStyle}
          numberOfLines={1}
          allowFontScaling={false}
          pointerEvents="none"
        >
          {segmentLabel(mode, code)}
        </Text>
      ))}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.knob,
          {
            width: Math.max(0, segment - KNOB_INSET * 2),
            backgroundColor: palette.primary,
            transform: [{ translateX: knobShift }],
          },
        ]}
      >
        <Text style={selectedLabelStyle} numberOfLines={1} allowFontScaling={false}>
          {segmentLabel(MODES[knobIndex], code)}
        </Text>
      </Animated.View>
    </View>
  );
}

export default function StartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const { state } = useAppContext();
  const language = state.languageSelected ?? 'de';
  const title = state.studyTypeSelected === 'gender' ? 'Gender' : 'General Vocab';
  const [direction, setDirection] = useState<DirectionMode>('mixed');
  const pills = startDeckPills(START_PREVIEW.wordCount);
  const [deckSize, setDeckSize] = useState<StartDeckSize | null>(
    defaultStartDeckSize(START_PREVIEW.wordCount),
  );
  const allLine = studyingAllLine(START_PREVIEW.wordCount);
  const actions = startActions(START_PREVIEW.hasSavedDeck, START_PREVIEW.savedDeckWordCount);

  const goBack = useCallback(() => {
    router.back();
  }, [router]);

  useAndroidBackHandler(useCallback(() => {
    goBack();
    return true;
  }, [goBack]));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <View pointerEvents="none" style={styles.titleOverlay}>
          <Text style={styles.screenTitle} numberOfLines={1}>{title}</Text>
        </View>
        <View style={styles.headerRow} pointerEvents="box-none">
          <TouchableOpacity
            onPress={goBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={[styles.backBtn, { backgroundColor: hexAlpha(palette.primary, 0.15) }]}
          >
            <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          accessibilityRole="button"
          accessibilityLabel={`${START_PREVIEW.listName}, ${wordCountLabel(START_PREVIEW.wordCount)}`}
        >
          <View style={styles.cardShadow}>
            <View style={[styles.card, { borderColor: palette.listCardBorder }]}>
              <TopicIcon topicKey="" wellSize={LIST_ICON_WELL.row} />
              <View style={styles.cardInfo}>
                <Text style={styles.cardName} numberOfLines={1}>{START_PREVIEW.listName}</Text>
                <Text style={styles.cardCount}>{wordCountLabel(START_PREVIEW.wordCount)}</Text>
              </View>
              <Image source={rowChevron} style={styles.rowChevron} accessibilityIgnoresInvertColors />
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.block}>
          <Text style={styles.sectionLabel}>Direction</Text>
          <DirectionSlider language={language} direction={direction} onChange={setDirection} />
        </View>

        <View style={styles.block}>
          <Text style={styles.sectionLabel}>Deck size</Text>
          {allLine ? (
            <Text style={styles.allLine}>{allLine}</Text>
          ) : (
            <View style={styles.pills}>
              {pills.map(size => {
                const selected = size === deckSize;
                return (
                  <TouchableOpacity
                    key={size}
                    style={[styles.pill, selected ? styles.pillOn : styles.pillOff]}
                    onPress={() => setDeckSize(size)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${size} words`}
                  >
                    <Text style={[styles.pillText, selected ? styles.pillTextOn : styles.pillTextOff, androidFont]}>
                      {size}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.actions}>
          <StudyButton
            label={actions.primaryLabel}
            variant="primary"
            size="medium"
            onPress={() => {}}
            style={styles.actionButton}
          />
          {actions.secondaryLabel ? (
            <StudyButton
              label={actions.secondaryLabel}
              variant="secondary"
              size="medium"
              onPress={() => {}}
              style={styles.actionButton}
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const cardShadow = {
  shadowColor: '#000',
  shadowOpacity: 0.05,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F5FD' },
  topBar: {
    height: 36,
    marginHorizontal: 16,
  },
  headerRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 56,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  backIcon: {
    width: 17,
    height: 17,
    transform: [{ rotate: '-90deg' }],
  },
  screenTitle: {
    textAlign: 'center',
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 22,
    lineHeight: 27,
    color: '#25262B',
    includeFontPadding: false,
  },
  scroll: { flex: 1, marginTop: 25 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
    gap: 28,
  },
  cardShadow: {
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    ...cardShadow,
  },
  card: {
    minHeight: 78,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cardInfo: { flex: 1, minWidth: 0, gap: 6 },
  cardName: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 18,
    lineHeight: 22,
    color: '#25262B',
  },
  cardCount: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 13.5,
    lineHeight: 16,
    color: 'rgba(0,0,0,0.6)',
  },
  rowChevron: {
    width: 14,
    height: 13,
    transform: [{ rotate: '90deg' }],
  },
  block: { gap: 12 },
  sectionLabel: {
    fontFamily: HomeFonts.jakartaMedium,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(0,0,0,0.8)',
  },
  allLine: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 16,
    lineHeight: 22,
    color: '#25262B',
  },
  track: {
    alignSelf: 'stretch',
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  knob: {
    position: 'absolute',
    left: 0,
    top: KNOB_INSET,
    height: TRACK_HEIGHT - KNOB_INSET * 2,
    borderRadius: (TRACK_HEIGHT - KNOB_INSET * 2) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSlot: { flex: 1 },
  segmentText: {
    textAlign: 'center',
    textAlignVertical: 'center',
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    includeFontPadding: false,
  },
  selectedText: {
    alignSelf: 'stretch',
    fontFamily: HomeFonts.interSemiBold,
  },
  pills: {
    flexDirection: 'row',
    gap: 8,
  },
  pill: {
    minWidth: 44,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: '#5E51A4' },
  pillOff: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#5E51A4',
  },
  pillText: {
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 15,
    lineHeight: 20,
  },
  pillTextOn: { color: '#FFFFFF' },
  pillTextOff: { color: '#5E51A4' },
  actions: {
    marginTop: 'auto',
    gap: 12,
    paddingTop: 8,
  },
  actionButton: {
    alignSelf: 'stretch',
    width: '100%',
  },
});

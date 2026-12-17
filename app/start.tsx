/**
 * SCREEN — START
 * Opened from the dashboard for the competency that was just chosen.
 * The list, direction, and deck size are the real saved values.
 * Continue reopens the saved deck. Start draws a fresh one.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { goHome } from '@/src/navigation/goHome';
import {
  interceptStartRemoval,
  leaveStart,
  planStartBack,
} from '@/src/navigation/returnToStart';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';
import { TopicIcon } from '@/src/components/lists/TopicIcon';
import { LIST_ICON_WELL, listRowTopicKey } from '@/src/components/lists/listTopicIcon';
import StudyButton from '@/src/components/ui/StudyButton';
import type { DirectionMode, StudyType } from '@/src/types/state';
import type { Language } from '@/src/types/vocab';
import type { Pool } from '@/src/types/pool';
import {
  startCountLabel,
  continueDeckIds,
  freshDeckCount,
  snappedDeckSize,
  startActions,
  startDeckPills,
  startEmptyMessage,
  studyingAllLine,
  type StartDeckSize,
} from '@/src/utils/startScreenState';
import {
  deckSizePatch,
  directionForStudy,
  readDeckSize,
  resolveStartListId,
  sessionLaunchParams,
  takeStartListPick,
} from '@/src/utils/competencySettings';
import {
  drawSizedListDeck,
  eligibleStudyWords,
  loadContinuableDeck,
} from '@/src/utils/listDeckLaunch';
import { saveListDeck } from '@/src/storage/listDecks';

const backChevron = require('@/assets/images/lists/back-chevron.png');
const rowChevron = require('@/assets/images/lists/row-chevron.png');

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
  const navigation = useNavigation();
  const { poolId: poolIdParam } = useLocalSearchParams<{ poolId?: string | string[] }>();
  const initialPoolId = Array.isArray(poolIdParam) ? poolIdParam[0] : poolIdParam;
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const { state, setDirectionMode, updatePool, setLastStudiedList, getLanguagePools } = useAppContext();
  const language = state.languageSelected ?? 'de';
  const studyType: StudyType = state.studyTypeSelected === 'gender' ? 'gender' : 'general_vocab';
  const isGender = studyType === 'gender';
  const title = isGender ? 'Gender' : 'General Vocab';
  const direction = directionForStudy(
    state.directionModes,
    studyType,
    state.languageSelected,
    state.directionMode,
  );
  const [listId, setListId] = useState<string | null>(null);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [deckSize, setDeckSize] = useState<StartDeckSize | null>(null);
  const [continuableIds, setContinuableIds] = useState<string[]>([]);
  const startingRef = useRef(false);
  const listIdRef = useRef<string | null>(null);
  const shownDeckListRef = useRef<string | null>(null);
  listIdRef.current = listId;

  const pools = state.languageSelected ? getLanguagePools(state.languageSelected) : [];
  const selected = pools.find(pool => pool.id === listId) ?? null;
  const pills = startDeckPills(eligibleCount);
  const allLine = selected ? studyingAllLine(eligibleCount) : null;
  const actions = startActions(continuableIds.length > 0, continuableIds.length);
  const emptyMessage = startEmptyMessage(isGender);

  const applyList = useCallback((pool: Pool | null, count: number) => {
    setListId(pool?.id ?? null);
    setEligibleCount(count);
    const remembered = pool ? readDeckSize(pool, studyType) : null;
    const snapped = pool
      ? snappedDeckSize(remembered?.deckSizeChosen ? remembered.deckSize : count, count)
      : null;
    setDeckSize(snapped);
    if (
      pool &&
      remembered &&
      snapped != null &&
      remembered.deckSizeChosen &&
      remembered.deckSize !== snapped
    ) {
      updatePool(pool.id, deckSizePatch(pool, studyType, snapped, true));
    }
  }, [studyType, updatePool]);

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    const lang = state.languageSelected;
    if (!lang) {
      applyList(null, 0);
      setContinuableIds([]);
      shownDeckListRef.current = null;
      return undefined;
    }
    const ordered = [...getLanguagePools(lang)].sort((a, b) =>
      a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase()),
    );
    const eligibleOf = (pool: Pool) => eligibleStudyWords(pool, studyType).length;
    const pickedId = takeStartListPick();
    const picked = pickedId ? ordered.find(pool => pool.id === pickedId) : undefined;
    const current = ordered.find(pool => pool.id === listIdRef.current);
    const chosen = picked
      ?? (current && eligibleOf(current) > 0 ? current : null);
    const initialPool = initialPoolId ? ordered.find(pool => pool.id === initialPoolId) : undefined;
    const nextId = chosen
      ? chosen.id
      : resolveStartListId({
          initialId: initialPool?.id ?? null,
          initialEligible: !!initialPool && eligibleOf(initialPool) > 0,
          pools: ordered.map(pool => ({ id: pool.id, eligible: eligibleOf(pool) > 0 })),
          defaultIds: state.defaultPoolIdByLanguage?.[lang] ? [state.defaultPoolIdByLanguage[lang]] : [],
          lastStudiedId: state.lastStudiedListIds?.[studyType]?.[lang] ?? null,
        });
    const next = nextId ? ordered.find(pool => pool.id === nextId) ?? null : null;
    const count = next ? eligibleOf(next) : 0;
    applyList(next, count);
    if ((next?.id ?? null) !== shownDeckListRef.current) {
      shownDeckListRef.current = next?.id ?? null;
      setContinuableIds([]);
    }
    if (!next) return undefined;
    const requestedId = next.id;
    void loadContinuableDeck(next, lang, studyType).then(saved => {
      if (cancelled || shownDeckListRef.current !== requestedId) return;
      setContinuableIds(continueDeckIds(saved) ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [applyList, getLanguagePools, initialPoolId, state.defaultPoolIdByLanguage, state.languageSelected, state.lastStudiedListIds, studyType]));

  const chooseSize = (size: StartDeckSize) => {
    if (!selected) return;
    setDeckSize(size);
    updatePool(selected.id, deckSizePatch(selected, studyType, size, true));
  };

  const openPicker = () => {
    router.push('/select-study-list' as never);
  };

  const continueSaved = () => {
    if (startingRef.current || !selected || !state.languageSelected || continuableIds.length === 0) return;
    startingRef.current = true;
    try {
      const deckIds = continuableIds.slice();
      setLastStudiedList(studyType, state.languageSelected, selected.id);
      router.push({
        pathname: '/session',
        params: sessionLaunchParams(selected.id, deckIds),
      } as never);
    } finally {
      startingRef.current = false;
    }
  };

  const startNew = async () => {
    if (startingRef.current || !selected || !state.languageSelected || eligibleCount <= 0) return;
    startingRef.current = true;
    try {
      const words = eligibleStudyWords(selected, studyType);
      const count = freshDeckCount(words.length, deckSize ?? words.length);
      const deckIds = words.length <= 10
        ? words.map(word => word.id)
        : drawSizedListDeck(selected, studyType, count);
      if (deckIds.length === 0) return;
      await saveListDeck(state.languageSelected, studyType, selected.id, deckIds);
      setLastStudiedList(studyType, state.languageSelected, selected.id);
      setContinuableIds(deckIds.slice());
      shownDeckListRef.current = selected.id;
      router.push({
        pathname: '/session',
        params: sessionLaunchParams(selected.id, deckIds),
      } as never);
    } finally {
      startingRef.current = false;
    }
  };

  const goBack = useCallback(() => {
    leaveStart(navigation);
  }, [navigation]);

  useEffect(() => {
    return navigation.addListener('beforeRemove', (event) => {
      const action = event.data.action as { type?: string };
      const stack = navigation.getState();
      const plan = planStartBack(stack?.routes ?? [], stack?.index ?? 0);
      if (!interceptStartRemoval(action.type ?? '', plan)) return;
      event.preventDefault();
      goHome(navigation);
    });
  }, [navigation]);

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
          activeOpacity={0.75}
          onPress={openPicker}
          accessibilityRole="button"
          accessibilityLabel={selected ? `${selected.name}, ${startCountLabel(eligibleCount, isGender)}` : emptyMessage}
        >
          <View style={styles.cardShadow}>
            <View style={[styles.card, { borderColor: palette.listCardBorder }]}>
              <TopicIcon topicKey={selected ? listRowTopicKey(selected) : ''} wellSize={LIST_ICON_WELL.row} />
              <View style={styles.cardInfo}>
                <Text style={styles.cardName} numberOfLines={1}>
                  {selected ? selected.name : emptyMessage}
                </Text>
                {selected ? (
                  <Text style={styles.cardCount}>{startCountLabel(eligibleCount, isGender)}</Text>
                ) : null}
              </View>
              <Image source={rowChevron} style={styles.rowChevron} accessibilityIgnoresInvertColors />
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.block}>
          <Text style={styles.sectionLabel}>Direction</Text>
          <DirectionSlider language={language} direction={direction} onChange={setDirectionMode} />
        </View>

        {selected ? (
          <View style={styles.block}>
            <Text style={styles.sectionLabel}>Deck size</Text>
            {allLine ? (
              <Text style={styles.allLine}>{allLine}</Text>
            ) : (
              <View style={styles.pills}>
                {pills.map(size => {
                  const on = size === deckSize;
                  return (
                    <TouchableOpacity
                      key={size}
                      style={[styles.pill, on ? styles.pillOn : styles.pillOff]}
                      onPress={() => chooseSize(size)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${size} words`}
                    >
                      <Text style={[styles.pillText, on ? styles.pillTextOn : styles.pillTextOff, androidFont]}>
                        {size}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        <View style={styles.actions}>
          <StudyButton
            label={actions.primaryLabel}
            variant="primary"
            size="medium"
            disabled={actions.kind === 'continue' ? !selected : (!selected || eligibleCount <= 0)}
            onPress={() => {
              if (actions.kind === 'continue') continueSaved();
              else void startNew();
            }}
            style={styles.actionButton}
          />
          {actions.secondaryLabel ? (
            <StudyButton
              label={actions.secondaryLabel}
              variant="secondary"
              size="medium"
              disabled={!selected || eligibleCount <= 0}
              onPress={() => { void startNew(); }}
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

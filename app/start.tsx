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
  Platform,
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
  startActions,
  startDeckPills,
  startDeckSizeForList,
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
const directionArrow = require('@/assets/images/study/direction-arrow.png');

const LANGUAGE_NAMES: Record<Language, string> = {
  de: 'German',
  fr: 'French',
  es: 'Spanish',
};

const androidFont = Platform.OS === 'android' ? { includeFontPadding: false as const } : null;

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function directionOptions(langName: string): {
  id: DirectionMode;
  leading: string;
  trailing?: string;
}[] {
  return [
    {
      id: 'target_to_native',
      leading: langName,
      trailing: 'English',
    },
    {
      id: 'native_to_target',
      leading: 'English',
      trailing: langName,
    },
    {
      id: 'mixed',
      leading: 'Mixed (Random)',
    },
  ];
}

function DirectionCards({
  language,
  direction,
  onChange,
}: {
  language: Language;
  direction: DirectionMode;
  onChange: (mode: DirectionMode) => void;
}) {
  const langName = LANGUAGE_NAMES[language] ?? 'Target';
  return (
    <View style={styles.options}>
      {directionOptions(langName).map(opt => {
        const selected = direction === opt.id;
        return (
          <TouchableOpacity
            key={opt.id}
            style={[styles.option, selected ? styles.optionOn : styles.optionOff]}
            onPress={() => onChange(opt.id)}
            activeOpacity={0.75}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${opt.leading}${opt.trailing ? ` to ${opt.trailing}` : ''}`}
          >
            <View style={styles.optionText}>
              <View style={styles.optionTitle}>
                <Text style={styles.optionLabel}>{opt.leading}</Text>
                {opt.trailing ? (
                  <>
                    <Image
                      source={directionArrow}
                      style={styles.directionArrow}
                      accessibilityIgnoresInvertColors
                    />
                    <Text style={styles.optionLabel}>{opt.trailing}</Text>
                  </>
                ) : null}
              </View>
            </View>
            <View style={[styles.radio, selected ? styles.radioOn : styles.radioOff]}>
              {selected ? <View style={styles.radioDot} /> : null}
            </View>
          </TouchableOpacity>
        );
      })}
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
  const [listReady, setListReady] = useState(false);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [deckSize, setDeckSize] = useState<StartDeckSize | null>(null);
  const [continuableIds, setContinuableIds] = useState<string[]>([]);
  const startingRef = useRef(false);
  const listIdRef = useRef<string | null>(null);
  const shownDeckListRef = useRef<string | null>(null);
  const deckSizeRef = useRef<StartDeckSize | null>(null);
  listIdRef.current = listId;
  deckSizeRef.current = deckSize;

  const pools = state.languageSelected ? getLanguagePools(state.languageSelected) : [];
  const selected = pools.find(pool => pool.id === listId) ?? null;
  const pills = startDeckPills(eligibleCount);
  const allLine = selected ? studyingAllLine(eligibleCount) : null;
  const actions = startActions(continuableIds.length > 0, continuableIds.length);
  const emptyMessage = startEmptyMessage(isGender);
  const hasSavedDeck = actions.kind === 'continue';

  const applyList = useCallback((pool: Pool | null, count: number) => {
    const nextId = pool?.id ?? null;
    const remembered = pool ? readDeckSize(pool, studyType) : null;
    const snapped = pool
      ? startDeckSizeForList(
          !!remembered?.deckSizeChosen,
          remembered?.deckSize ?? null,
          deckSizeRef.current,
          count,
        )
      : null;
    listIdRef.current = nextId;
    deckSizeRef.current = snapped;
    setListId(nextId);
    setEligibleCount(count);
    setDeckSize(snapped);
    setListReady(true);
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

  const listRow = !listReady ? (
    <View style={styles.cardShadow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.card, { borderColor: palette.listCardBorder }]} />
    </View>
  ) : (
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
  );

  const sizeBlock = selected ? (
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
  ) : null;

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
        {hasSavedDeck && selected ? (
          <View style={styles.continueCard}>
            <View style={styles.continueCopy}>
              <Text style={styles.continueTitle}>Pick up where you left off</Text>
              <Text style={styles.continueName} numberOfLines={1}>{selected.name}</Text>
              <Text style={styles.continueLine}>
                {continuableIds.length} {isGender
                  ? (continuableIds.length === 1 ? 'noun' : 'nouns')
                  : (continuableIds.length === 1 ? 'word' : 'words')} in deck
              </Text>
            </View>
            <StudyButton
              label="Continue"
              variant="primary"
              size="medium"
              onPress={continueSaved}
              style={styles.continueButton}
              numberOfLines={1}
            />
          </View>
        ) : null}

        {hasSavedDeck ? (
          <Text style={styles.sectionHeading}>Start a new deck</Text>
        ) : null}

        {listRow}

        <View style={styles.block}>
          <Text style={styles.sectionLabel}>Direction</Text>
          <DirectionCards language={language} direction={direction} onChange={setDirectionMode} />
        </View>

        {sizeBlock}

        <View style={styles.actions}>
          <StudyButton
            label={hasSavedDeck ? 'Start new deck' : 'Start'}
            variant="primary"
            size="medium"
            disabled={!selected || eligibleCount <= 0}
            onPress={() => { void startNew(); }}
            style={styles.actionButton}
          />
          {hasSavedDeck ? (
            <Text style={styles.replaceLine}>Replaces your saved deck</Text>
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
  scroll: { flex: 1, marginTop: 12 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
  cardShadow: {
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    ...cardShadow,
  },
  card: {
    minHeight: 72,
    height: 72,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cardInfo: { flex: 1, minWidth: 0, gap: 4 },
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
  continueCard: {
    height: 88,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DAECDF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...cardShadow,
  },
  continueCopy: { flex: 1, minWidth: 0, gap: 1 },
  continueTitle: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 13,
    lineHeight: 16,
    color: '#25262B',
  },
  continueName: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 16,
    lineHeight: 20,
    color: '#25262B',
  },
  continueLine: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 13,
    lineHeight: 16,
    color: 'rgba(0,0,0,0.6)',
  },
  continueButton: {
    width: Platform.OS === 'android' ? undefined : 118,
    minWidth: 118,
    paddingHorizontal: 12,
    flexShrink: 0,
  },
  sectionHeading: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 18,
    lineHeight: 22,
    color: '#25262B',
    marginBottom: -4,
  },
  block: { gap: 8 },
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
  options: { gap: 8 },
  option: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 0,
    ...cardShadow,
  },
  optionOn: { borderColor: '#5E51A4' },
  optionOff: { borderColor: '#DAECDF' },
  optionText: { flex: 1, marginRight: 12 },
  optionTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  optionLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 16,
    color: '#25262B',
  },
  directionArrow: { width: 16.5, height: 8.6 },
  radio: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioOn: { borderColor: '#5E51A4' },
  radioOff: { borderColor: 'rgba(0,0,0,0.2)' },
  radioDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#5E51A4',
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
    gap: 8,
    paddingTop: 4,
  },
  actionButton: {
    alignSelf: 'stretch',
    width: '100%',
  },
  replaceLine: {
    textAlign: 'center',
    fontFamily: HomeFonts.interRegular,
    fontSize: 13.5,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.6)',
  },
});

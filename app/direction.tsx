/**
 * SCREEN — DIRECTION SELECT
 * Reached from Dashboard after tapping a study mode that already has a bank.
 * Reads studyTypeSelected from global state (set by dashboard before navigating here).
 * Lets the user pick a study direction, then starts the session.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import CenteredOverlay from '@/src/components/ui/CenteredOverlay';
import { useConfirmation } from '@/src/components/ui/ConfirmationBanner';
import type { StudyType, DirectionMode } from '@/src/types/state';
import type { Language } from '@/src/types/vocab';
import { parsePoolIdsParam } from '@/src/utils/studyLaunch';
import {
  directionDeckAfterReload,
  idsInList,
  nextDirectionDeck,
  type DirectionDeckView,
} from '@/src/utils/directionDeck';
import { saveListDeck } from '@/src/storage/listDecks';
import { deckSizePatch, directionForStudy, readDeckSize } from '@/src/utils/competencySettings';
import {
  deckSizeChoices,
  drawSizedListDeck,
  eligibleStudyWords,
  loadContinuableDeck,
  resolveRedrawCount,
} from '@/src/utils/listDeckLaunch';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';

const backChevron = require('@/assets/images/lists/back-chevron.png');
const directionArrow = require('@/assets/images/study/direction-arrow.png');
const continueArrow = require('@/assets/images/study/continue-arrow.png');

const LANGUAGE_NAMES: Record<Language, string> = {
  de: 'German',
  fr: 'French',
  es: 'Spanish',
};

function getDirectionOptions(langName: string): {
  id: DirectionMode;
  leading: string;
  trailing?: string;
  desc: string;
}[] {
  return [
    {
      id: 'target_to_native',
      leading: langName,
      trailing: 'English',
      desc: `See the ${langName} word, type English`,
    },
    {
      id: 'native_to_target',
      leading: 'English',
      trailing: langName,
      desc: `See English, type the ${langName} word`,
    },
    {
      id: 'mixed',
      leading: 'Mixed (Random)',
      desc: 'Both directions at random',
    },
  ];
}

const MODE_LABELS: Record<StudyType, string> = {
  general_vocab: 'General Vocabulary',
  gender: 'Gender',
};

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function formatDeckSummary(
  listName: string,
  deckCount: number,
  totalCount: number,
  eligibleCount: number,
  studyType: StudyType,
): [string, string] {
  const nouns = studyType === 'gender';
  const line1 = nouns
    ? `${listName} · ${countLabel(eligibleCount, 'noun', 'nouns')} (${countLabel(totalCount, 'word', 'words')} total)`
    : `${listName} · ${countLabel(totalCount, 'word', 'words')}`;
  const unit = nouns ? 'noun' : 'word';
  const units = nouns ? 'nouns' : 'words';
  const all = deckCount === eligibleCount ? 'all ' : '';
  const line2 = `Current deck: ${all}${countLabel(deckCount, unit, units)}`;
  return [line1, line2];
}

export default function DirectionScreen() {
  const router = useRouter();
  const { state, setDirectionMode, getLanguagePools, updatePool } = useAppContext();
  // Pool IDs and the current deck are forwarded from list launch / deck-size to the session.
  const { poolIds, deckIds } = useLocalSearchParams<{
    poolIds?: string;
    deckSize?: string;
    deckIds?: string;
  }>();

  // studyTypeSelected is set by the dashboard before navigating here.
  const studyType: StudyType = state.studyTypeSelected ?? 'general_vocab';
  const directionMode = directionForStudy(
    state.directionModes,
    studyType,
    state.languageSelected,
    state.directionMode,
  );
  const listId = useMemo(() => parsePoolIdsParam(poolIds)[0] ?? '', [poolIds]);
  const routeDeckIds = useMemo(() => parsePoolIdsParam(deckIds), [deckIds]);
  const pool = useMemo(() => {
    if (!state.languageSelected || !listId) return null;
    return getLanguagePools(state.languageSelected).find(item => item.id === listId) ?? null;
  }, [state.languageSelected, listId, getLanguagePools]);
  const poolWordIds = useMemo(() => {
    const ids = new Set<string>();
    if (!pool) return ids;
    for (const word of pool.words) {
      if (word?.item?.id) ids.add(word.item.id);
    }
    return ids;
  }, [pool]);
  const deckParamKey = Array.isArray(deckIds) ? deckIds.join('\n') : (deckIds ?? '');
  // Pool length is part of the key so a list that arrives after the first render
  // still filters the route deck. A local redraw does not change this key.
  const routeKey = `${listId}\0${deckParamKey}\0${pool?.id ?? ''}\0${poolWordIds.size}`;
  const deckRevision = useRef(0);
  const [trackedKey, setTrackedKey] = useState(routeKey);
  const [trackedDeck, setTrackedDeck] = useState<DirectionDeckView>(() =>
    nextDirectionDeck(null, routeKey, listId, routeDeckIds, poolWordIds).deck,
  );
  const routed = nextDirectionDeck(
    { key: trackedKey, deck: trackedDeck },
    routeKey,
    listId,
    routeDeckIds,
    poolWordIds,
  );
  if (routed.changed) {
    deckRevision.current += 1;
    setTrackedKey(routed.key);
    setTrackedDeck(routed.deck);
  }
  const activeDeck = routed.deck.listId === (pool?.id ?? listId) ? routed.deck.deckIds : [];

  const eligibleCount = pool ? eligibleStudyWords(pool, studyType).length : 0;

  useFocusEffect(
    useCallback(() => {
      if (!pool || !state.languageSelected) return undefined;
      let cancelled = false;
      const revision = deckRevision.current;
      const requestedListId = pool.id;
      const wordIds = poolWordIds;
      loadContinuableDeck(pool, state.languageSelected, studyType).then(kept => {
        if (cancelled || deckRevision.current !== revision) return;
        setTrackedDeck(current => {
          if (current.listId !== requestedListId) return current;
          return directionDeckAfterReload(current, kept, wordIds);
        });
      });
      return () => {
        cancelled = true;
      };
    }, [pool, poolWordIds, state.languageSelected, studyType]),
  );

  const langName = state.languageSelected
    ? (LANGUAGE_NAMES[state.languageSelected] ?? 'Target')
    : 'Target';
  const directionOptions = getDirectionOptions(langName);
  const totalWordCount = pool?.words.length ?? 0;
  const deckSummary = pool
    ? formatDeckSummary(pool.name, activeDeck.length, totalWordCount, eligibleCount, studyType)
    : null;

  const handleChangeSize = () => {
    if (!pool || eligibleCount <= 10) return;
    router.push({
      pathname: '/deck-size',
      params: {
        poolIds: JSON.stringify([pool.id]),
        totalCount: String(eligibleCount),
        fromDirection: '1',
      },
    } as never);
  };

  const showConfirmation = useConfirmation();

  const [newDeckOpen, setNewDeckOpen] = useState(false);
  const [newDeckSize, setNewDeckSize] = useState<number | null>(null);
  const newDeckOpenRef = useRef(false);
  newDeckOpenRef.current = newDeckOpen;
  const newDeckChoices = deckSizeChoices(eligibleCount);

  const applyDrawnDeck = (next: string[], chosenSize: number | null) => {
    if (!pool || !state.languageSelected || next.length === 0) return;
    deckRevision.current += 1;
    setTrackedDeck({ listId: pool.id, deckIds: idsInList(next, poolWordIds) });
    void saveListDeck(state.languageSelected, studyType, pool.id, next);
    if (chosenSize !== null) {
      updatePool(pool.id, deckSizePatch(pool, studyType, chosenSize, true));
    }
    setNewDeckOpen(false);
    showConfirmation('New deck drawn');
  };

  const handleNewDeck = () => {
    if (!pool || !state.languageSelected) return;
    if (newDeckChoices.length === 0) {
      if (activeDeck.length === 0) return;
      applyDrawnDeck(drawSizedListDeck(pool, studyType, activeDeck.length), null);
      return;
    }
    const requested = activeDeck.length > 0 ? activeDeck.length : readDeckSize(pool, studyType).deckSize;
    const snapped = newDeckChoices.includes(requested)
      ? requested
      : resolveRedrawCount(requested, eligibleCount);
    setNewDeckSize(newDeckChoices.includes(snapped) ? snapped : newDeckChoices[newDeckChoices.length - 1]);
    setNewDeckOpen(true);
  };

  const confirmNewDeck = () => {
    if (!pool || newDeckSize === null) return;
    applyDrawnDeck(drawSizedListDeck(pool, studyType, newDeckSize), newDeckSize);
  };

  const handleStart = () => {
    if (!pool || routed.deck.listId !== pool.id) return;
    const deckIdsForSession = idsInList(activeDeck, poolWordIds);
    router.replace({
      pathname: '/session',
      params: {
        poolIds: JSON.stringify([pool.id]),
        deckSize: String(deckIdsForSession.length),
        deckIds: JSON.stringify(deckIdsForSession),
      },
    } as never);
  };

  useAndroidBackHandler(
    useCallback(() => {
      if (newDeckOpenRef.current) {
        setNewDeckOpen(false);
        return true;
      }
      router.back();
      return true;
    }, [router]),
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View pointerEvents="none" style={styles.titleOverlay}>
          <Text style={styles.screenTitle} numberOfLines={1}>
            {MODE_LABELS[studyType]}
          </Text>
        </View>
        <View style={styles.headerRow} pointerEvents="box-none">
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityLabel="Back"
            style={styles.backBtn}
          >
            <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.directionBlock}>
          <View style={styles.deckBlock}>
            <View>
              <Text style={styles.subheading}>
                {deckSummary
                  ? deckSummary[0]
                  : `${activeDeck.length} ${activeDeck.length === 1 ? 'word' : 'words'}`}
              </Text>
              {deckSummary ? <Text style={styles.subheading}>{deckSummary[1]}</Text> : null}
            </View>
            <View style={styles.deckLinks}>
              {eligibleCount > 10 ? (
                <TouchableOpacity onPress={handleChangeSize} accessibilityRole="link">
                  <Text style={styles.deckLink}>Change Deck Size</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={handleNewDeck} accessibilityRole="link">
                <Text style={styles.deckLink}>New Deck</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.heading}>Study Direction</Text>
            <Text style={styles.subheading}>
              Choose how you want to see the cards
            </Text>
          </View>

          <View style={styles.options}>
            {directionOptions.map(opt => {
              const selected = directionMode === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.option, selected ? styles.optionOn : styles.optionOff]}
                  onPress={() => setDirectionMode(opt.id)}
                  activeOpacity={0.75}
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
                    <Text style={styles.optionDesc}>{opt.desc}</Text>
                  </View>
                  <View style={[styles.radio, selected ? styles.radioOn : styles.radioOff]}>
                    {selected ? <View style={styles.radioDot} /> : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <TouchableOpacity style={styles.primaryBtn} onPress={handleStart} activeOpacity={0.75}>
          <Text style={styles.primaryLabel}>Start Study</Text>
          <Image source={continueArrow} style={styles.primaryArrow} accessibilityIgnoresInvertColors />
        </TouchableOpacity>
      </ScrollView>
      {newDeckOpen ? (
        <CenteredOverlay onBackdropPress={() => setNewDeckOpen(false)}>
            <Text style={styles.sheetTitle}>New Deck</Text>
            <View style={styles.pills}>
              {newDeckChoices.map(size => {
                const selected = size === newDeckSize;
                return (
                  <TouchableOpacity
                    key={size}
                    style={[styles.pill, selected ? styles.pillOn : styles.pillOff]}
                    onPress={() => setNewDeckSize(size)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${size} words`}
                  >
                    <Text style={[styles.pillText, selected ? styles.pillTextOn : styles.pillTextOff]}>
                      {size}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.sheetActions}>
              <TouchableOpacity
                style={styles.sheetFilled}
                onPress={confirmNewDeck}
                activeOpacity={0.75}
                accessibilityRole="button"
              >
                <Text style={styles.sheetFilledLabel}>Draw Deck</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.sheetOutline}
                onPress={() => setNewDeckOpen(false)}
                activeOpacity={0.75}
                accessibilityRole="button"
              >
                <Text style={styles.sheetOutlineLabel}>Cancel</Text>
              </TouchableOpacity>
            </View>
        </CenteredOverlay>
      ) : null}
    </SafeAreaView>
  );
}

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
    paddingHorizontal: 48,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(94,81,164,0.15)',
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

  content: {
    paddingHorizontal: 16,
    paddingTop: 25,
    paddingBottom: 32,
    gap: 80,
  },
  directionBlock: { gap: 18 },
  deckBlock: { gap: 8 },
  deckLinks: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16 },
  deckLink: {
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 18,
    color: '#5E51A4',
  },
  titleBlock: { gap: 4 },
  heading: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 22,
    color: '#25262B',
  },
  subheading: {
    fontFamily: HomeFonts.jakartaRegular,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.6)',
  },

  options: { gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  optionOn: { borderColor: '#5E51A4' },
  optionOff: { borderColor: '#DAECDF' },
  optionText: { flex: 1, gap: 6, marginRight: 12 },
  optionTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  optionLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 16,
    color: '#25262B',
  },
  directionArrow: { width: 16.5, height: 8.6 },
  optionDesc: {
    maxWidth: 183,
    fontFamily: HomeFonts.jakartaRegular,
    fontSize: 13,
    lineHeight: 17,
    color: 'rgba(0,0,0,0.7)',
  },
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

  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#5E51A4',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  primaryLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  primaryArrow: { width: 12, height: 12 },

  sheetTitle: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 22,
    color: '#25262B',
    textAlign: 'center',
  },
  pills: {
    flexDirection: 'row',
    justifyContent: 'center',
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
  sheetActions: { gap: 10, alignItems: 'center' },
  sheetFilled: {
    width: 220,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#5E51A4',
  },
  sheetFilledLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  sheetOutline: {
    width: 220,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#5E51A4',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  sheetOutlineLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#5E51A4',
  },
});

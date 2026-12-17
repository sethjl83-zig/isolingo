/**
 * SCREEN — SELECT STUDY LIST
 * The list picker opened from Start's list row.
 * Tapping a row returns that list to Start. Back pops to Start.
 */
import React, { useMemo, useRef, useCallback } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { TopicIcon } from '@/src/components/lists/TopicIcon';
import { LIST_ICON_WELL, listRowTopicKey } from '@/src/components/lists/listTopicIcon';
import { Colors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import type { StudyType } from '@/src/types/state';
import type { Pool } from '@/src/types/pool';
import { rememberStartListPick, studyListRowAction } from '@/src/utils/competencySettings';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';

const backChevron = require('@/assets/images/lists/back-chevron.png');

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Number of nouns in a pool that have an assigned gender (gender-mode eligible). */
function countNouns(pool: Pool): number {
  return pool.words.filter(
    pw => pw.item.partOfSpeech === 'noun' && pw.item.gender !== null,
  ).length;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function SelectStudyListScreen() {
  const router = useRouter();
  const { state, getLanguagePools } = useAppContext();
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];

  const studyType: StudyType = state.studyTypeSelected ?? 'general_vocab';
  const language = state.languageSelected;
  const isGender = studyType === 'gender';

  const pools = useMemo(
    () =>
      language
        ? [...getLanguagePools(language)].sort((a, b) =>
            a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase()),
          )
        : [],
    [language, getLanguagePools],
  );

  // Pre-compute the relevant word count per pool (nouns for gender, all for vocab)
  const poolCounts = useMemo<Record<string, number>>(
    () =>
      Object.fromEntries(
        pools.map(p => [p.id, isGender ? countNouns(p) : p.words.length]),
      ),
    [pools, isGender],
  );

  const navigatingRef = useRef(false);
  const countLabel = isGender ? 'nouns' : 'words';

  const openList = useCallback((pool: Pool, disabled: boolean) => {
    const action = studyListRowAction({ disabled });
    if (action === 'disabled' || navigatingRef.current || !language) return;
    navigatingRef.current = true;
    rememberStartListPick(pool.id);
    router.back();
  }, [language, router]);

  const handleBack = useCallback(() => {
    router.back();
  }, [router]);

  useAndroidBackHandler(
    useCallback(() => {
      handleBack();
      return true;
    }, [handleBack]),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <View pointerEvents="none" style={styles.titleOverlay}>
          <Text style={styles.screenTitle} numberOfLines={1}>
            Choose What to Study
          </Text>
        </View>
        <View style={styles.headerRow} pointerEvents="box-none">
          <TouchableOpacity
            onPress={handleBack}
            hitSlop={8}
            accessibilityLabel="Back"
            style={[styles.backBtn, styles.headerControl, { backgroundColor: hexAlpha(palette.primary, 0.15) }]}
          >
            <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator
      >
        {pools.length === 0 ? (
          <Text style={styles.emptyText}>
            No lists found. Go back and create one first.
          </Text>
        ) : (
          pools.map(pool => {
            const count = poolCounts[pool.id] ?? 0;
            const disabled = isGender && count === 0;

            return (
              <TouchableOpacity
                key={pool.id}
                style={[styles.cardShadow, disabled && styles.rowDisabled]}
                onPress={() => openList(pool, disabled)}
                activeOpacity={disabled ? 1 : 0.75}
                disabled={disabled}
              >
                <View style={[styles.card, { borderColor: palette.listCardBorder }]}>
                  <TopicIcon topicKey={listRowTopicKey(pool)} wellSize={LIST_ICON_WELL.row} />
                  <View style={styles.poolInfo}>
                    <Text
                      style={[styles.poolName, disabled && styles.poolNameDisabled]}
                      numberOfLines={1}
                    >
                      {pool.name}
                    </Text>
                    <Text style={styles.poolCount}>
                      {count} {countLabel}
                      {disabled ? ' — no nouns for Gender mode' : ''}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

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
  headerControl: { zIndex: 1 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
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
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 10,
  },

  emptyText: {
    fontFamily: HomeFonts.jakartaRegular,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.6)',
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
  rowDisabled: { opacity: 0.45 },
  poolInfo: { flex: 1, minWidth: 0, gap: 6 },
  poolName: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 18,
    lineHeight: 22,
    color: '#25262B',
  },
  poolNameDisabled: { color: 'rgba(0,0,0,0.45)' },
  poolCount: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 13.5,
    lineHeight: 16,
    color: 'rgba(0,0,0,0.6)',
  },
});

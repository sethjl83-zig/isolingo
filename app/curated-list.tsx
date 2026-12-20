/**
 * SCREEN — STUDY A TOPIC
 * Single-select topic picker. Tapping a topic reuses a matching list,
 * or creates one, then continues. Linking Words also matches "Connectors".
 */
import React, { useRef, useMemo, useCallback, useEffect, useState } from 'react';
import { getAddListLaunchSource } from './add-list';
import { View, Text, Image, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { readUserAddedWords, userAddedItemsForLanguage } from '@/src/storage/userAddedWords';
import { mergeCuratedTopicWords } from '@/src/utils/missingWordSave';
import { openStart } from '@/src/navigation/returnToStart';
import { Colors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import { getMasterDataset } from '@/src/data';
import type { VocabItem } from '@/src/types/vocab';
import type { Pool } from '@/src/types/pool';
import { generatePoolId } from '@/src/types/pool';
import { sharedDeckFields } from '@/src/utils/competencySettings';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';
import { TopicIcon } from '@/src/components/lists/TopicIcon';
import { LIST_ICON_WELL } from '@/src/components/lists/listTopicIcon';
import { buildCuratedTopicEntries, findCuratedListToReuse } from '@/src/utils/curatedTopics';
import { useConfirmation } from '@/src/components/ui/ConfirmationBanner';
import {
  TOPIC_ADDED_MESSAGE,
  TOPIC_ADDED_PAUSE_MS,
  topicsStillToAdd,
} from '@/src/utils/availableTopics';

const backChevron = require('@/assets/images/lists/back-chevron.png');

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

interface CuratedEntry {
  key: string;
  displayName: string;
  words: VocabItem[];
}

export default function CuratedListScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { state, isReady, getLanguagePools, createPool, updatePool } = useAppContext();
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];

  const language = state.languageSelected;
  const [repositoryWords, setRepositoryWords] = useState<VocabItem[]>([]);
  const showConfirmation = useConfirmation();
  const busyRef = useRef(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pauseCancelled = useRef(false);
  const pauseResolve = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (isReady && !language) router.replace('/');
  }, [isReady, language, router]);

  useFocusEffect(
    useCallback(() => {
      if (pauseTimer.current) return;
      busyRef.current = false;
      setPendingKey(null);
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      if (!language) return;
      let cancelled = false;
      void readUserAddedWords().then(store => {
        if (!cancelled) setRepositoryWords(userAddedItemsForLanguage(store, language));
      });
      return () => {
        cancelled = true;
      };
    }, [language]),
  );

  useEffect(() => {
    return () => {
      pauseCancelled.current = true;
      if (pauseTimer.current) clearTimeout(pauseTimer.current);
      pauseTimer.current = null;
      pauseResolve.current?.();
    };
  }, []);

  const entries: CuratedEntry[] = useMemo(() => {
    if (!language) return [];
    return buildCuratedTopicEntries(getMasterDataset(language)).map(entry => ({
      ...entry,
      words: mergeCuratedTopicWords(entry.words, repositoryWords, entry.key, language),
    }));
  }, [language, repositoryWords]);

  const visibleEntries = useMemo(() => {
    if (!language) return [];
    return topicsStillToAdd(entries, getLanguagePools(language), language, pendingKey);
  }, [entries, getLanguagePools, language, pendingKey]);

  const continueWithList = useCallback((pool: Pool) => {
    const { source } = getAddListLaunchSource();
    if (source === 'study_mode') {
      openStart(navigation, pool.id);
      return;
    }
    router.dismiss(2);
  }, [navigation, router]);

  const waitForAddedPause = useCallback(() => {
    return new Promise<void>(resolve => {
      pauseResolve.current = resolve;
      pauseTimer.current = setTimeout(() => {
        pauseTimer.current = null;
        pauseResolve.current = null;
        resolve();
      }, TOPIC_ADDED_PAUSE_MS);
    });
  }, []);

  const leaveNow = useCallback(() => {
    if (pauseTimer.current) {
      clearTimeout(pauseTimer.current);
      pauseTimer.current = null;
      pauseCancelled.current = true;
      pauseResolve.current?.();
      pauseResolve.current = null;
    }
    router.back();
  }, [router]);

  const handleTopicPress = useCallback(async (entry: CuratedEntry) => {
    if (!language || busyRef.current || entry.words.length === 0) return;
    busyRef.current = true;
    pauseCancelled.current = false;
    setPendingKey(entry.key);
    try {
      const existing = findCuratedListToReuse(getLanguagePools(language), entry);
      let pool = existing;

      if (!pool) {
        const store = await readUserAddedWords();
        const masterEntry = buildCuratedTopicEntries(getMasterDataset(language)).find(item => item.key === entry.key);
        const words = mergeCuratedTopicWords(
          masterEntry?.words ?? entry.words,
          userAddedItemsForLanguage(store, language),
          entry.key,
          language,
        );
        pool = {
          id: generatePoolId(),
          name: entry.displayName,
          language,
          words: words.map(item => ({ item, frequency: 'normal' as const })),
          ...sharedDeckFields(0, false),
          createdVia: 'curated',
          pausedWordIds: [],
          topicKey: entry.key,
        };
        createPool(pool);
      } else if (pool.createdVia === 'curated' && !pool.topicKey) {
        pool = { ...pool, topicKey: entry.key };
        updatePool(pool.id, { topicKey: entry.key });
      }

      showConfirmation(TOPIC_ADDED_MESSAGE);
      await waitForAddedPause();
      if (pauseCancelled.current) return;

      continueWithList(pool);
    } catch {
      if (!pauseCancelled.current) {
        busyRef.current = false;
        setPendingKey(null);
      }
    }
  }, [language, getLanguagePools, createPool, updatePool, continueWithList, showConfirmation, waitForAddedPause]);

  useAndroidBackHandler(
    useCallback(() => {
      leaveNow();
      return true;
    }, [leaveNow]),
  );

  if (!isReady || !language) return null;

  const renderEntry = ({ item: entry }: { item: CuratedEntry }) => {
    const isEmpty = entry.words.length === 0;

    return (
      <TouchableOpacity
        style={[styles.cardShadow, isEmpty && styles.rowDisabled]}
        onPress={() => { void handleTopicPress(entry); }}
        disabled={isEmpty || pendingKey != null}
        activeOpacity={isEmpty ? 1 : 0.75}
      >
        <View style={[
          styles.card,
          { borderColor: pendingKey === entry.key ? palette.primary : palette.listCardBorder },
          pendingKey === entry.key && { backgroundColor: hexAlpha(palette.primary, 0.08) },
        ]}>
          <TopicIcon topicKey={entry.key} wellSize={LIST_ICON_WELL.topic} />
          <View style={styles.rowInfo}>
            <Text style={[styles.rowName, isEmpty && { color: 'rgba(0,0,0,0.45)' }]}>
              {entry.displayName}
            </Text>
            <Text style={styles.rowCount}>
              {entry.words.length === 0
                ? 'No words available'
                : `${entry.words.length} ${entry.words.length === 1 ? 'word' : 'words'}`}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <View pointerEvents="none" style={styles.titleOverlay}>
          <Text style={styles.screenTitle} numberOfLines={1}>Study a Topic</Text>
        </View>
        <View style={styles.headerRow} pointerEvents="box-none">
          <TouchableOpacity
            onPress={leaveNow}
            hitSlop={8}
            accessibilityLabel="Back"
            style={[styles.backBtn, { backgroundColor: hexAlpha(palette.primary, 0.15) }]}
          >
            <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
          </TouchableOpacity>
        </View>
      </View>

      {visibleEntries.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>You've added every topic.</Text>
        </View>
      ) : (
        <FlatList
          data={visibleEntries}
          keyExtractor={e => e.key}
          renderItem={renderEntry}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator
        />
      )}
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
    paddingHorizontal: 48,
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

  list: { flex: 1, marginTop: 25 },
  empty: {
    flex: 1,
    marginTop: 25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyText: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    color: 'rgba(0,0,0,0.6)',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 10,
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
  rowInfo: { flex: 1, gap: 6 },
  rowName: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 18,
    lineHeight: 22,
    color: '#25262B',
  },
  rowCount: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 13.5,
    lineHeight: 16,
    color: 'rgba(0,0,0,0.6)',
  },
});

/**
 * SCREEN — BUILD YOUR OWN
 * Two-step flow:
 *   Step 1 — Browse + filter the master vocab list, tap to select words (min 10)
 *   Step 2 — Name the list and confirm pool creation
 */
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { getAddListLaunchSource } from './add-list';
import {
  View, Text, Image, TouchableOpacity, FlatList, ScrollView, StyleSheet, Platform, TextInput, KeyboardAvoidingView, TouchableWithoutFeedback, Keyboard, Animated } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect, useNavigation } from 'expo-router';
import { openStart } from '@/src/navigation/returnToStart';
import { Colors, GenderColors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import { getMasterDataset } from '@/src/data';
import { readUserAddedWords, recordUserAddedWord, userAddedItemsForLanguage } from '@/src/storage/userAddedWords';
import { mergeBrowseWords, poolsToAppend, selectMissingWordTargets } from '@/src/utils/missingWordSave';
import { syncListDecks } from '@/src/utils/listDeckLaunch';
import { categoryChipLabel, sortCategoriesByLabel } from '@/src/utils/curatedTopics';
import {
  filterVocabBySearch,
  getLanguageDisplayName,
  getUniqueCategories,
  getWordLemmaColor,
  sortVocabByLemma,
  type VocabSearchMode,
} from '@/src/utils/vocabBank';
import type { VocabItem } from '@/src/types/vocab';
import type { Pool } from '@/src/types/pool';
import { generatePoolId } from '@/src/types/pool';
import { sharedDeckFields } from '@/src/utils/competencySettings';
import KeyboardCollapseTab, { KEYBOARD_COLLAPSE_TAB_HEIGHT } from '@/src/components/ui/KeyboardCollapseTab';
import { useFieldRestore, useKeyboardTab } from '@/src/components/ui/useKeyboardTab';
import SearchBar from '@/src/components/ui/SearchBar';
import SearchModeToggle from '@/src/components/ui/SearchModeToggle';
import StudyButton from '@/src/components/ui/StudyButton';
import AddWordButton from '@/src/components/ui/AddWordButton';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';
import { iosBoxedTextFieldFix, singleLineFieldLineHeight } from '@/src/components/ui/iosTextFieldFix';

const MIN_WORDS = 10;
const backChevron = require('@/assets/images/lists/back-chevron.png');
const checkIcon = require('@/assets/images/lists/check-white.png');

/** Words saved on New Word while Build Your Own is still open. */
let pendingBuildWords: VocabItem[] = [];

type BuildDraft = {
  step: 'select' | 'naming';
  searchQuery: string;
  searchMode: VocabSearchMode;
  selectedCategory: string | null;
  selectedIds: string[];
  newWords: VocabItem[];
  listName: string;
};

/** Keeps the in-progress list if this screen remounts on the way back from New Word. */
let buildDraft: BuildDraft | null = null;

export function holdBuildYourOwnWord(item: VocabItem): void {
  pendingBuildWords = [...pendingBuildWords, item];
}

function takePendingBuildWords(): VocabItem[] {
  const words = pendingBuildWords;
  pendingBuildWords = [];
  return words;
}

export function discardBuildYourOwnDraft(): void {
  buildDraft = null;
  pendingBuildWords = [];
}

function clearBuildDraft(): void {
  discardBuildYourOwnDraft();
}

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ── Helper: next "List N" name ────────────────────────────────────────────────

function nextListName(existingPools: Pool[]): string {
  const nums = existingPools
    .map(p => {
      const m = p.name.match(/^List (\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter(n => n > 0);
  const max = nums.length > 0 ? Math.max(...nums) : 0;
  return `List ${max + 1}`;
}

// ── Screen ────────────────────────────────────────────────────────────────────

type Step = 'select' | 'naming';

export default function BuildYourOwnScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const keepDraft = useRef(true);
  const { state, isReady, getLanguagePools, createPool, updatePool } = useAppContext();
  const [repositoryWords, setRepositoryWords] = useState<VocabItem[]>([]);
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const language = state.languageSelected;

  // Redirect if no language selected
  useEffect(() => {
    if (isReady && !language) router.replace('/');
  }, [isReady, language, router]);

  // ── Master data ───────────────────────────────────────────────────────────
  const masterWords = useMemo(
    () => (language ? mergeBrowseWords(getMasterDataset(language), repositoryWords) : []),
    [language, repositoryWords],
  );

  const allCategories = useMemo(
    () => sortCategoriesByLabel(getUniqueCategories(masterWords)),
    [masterWords],
  );

  // ── Step 1 state ──────────────────────────────────────────────────────────
  const [step, setStep] = useState<Step>(buildDraft?.step ?? 'select');
  const searchRef = useRef<TextInput>(null);
  const nameRef = useRef<TextInput>(null);
  const keyboardTab = useKeyboardTab({
    restoreEnabled: true,
    popupOpen: false,
    hasVisibleField: true,
  });
  const { note: noteField, show: showKeyboard } = useFieldRestore([
    { id: 'search', visible: step === 'select', focus: () => searchRef.current?.focus() },
    { id: 'name', visible: step === 'naming', focus: () => nameRef.current?.focus() },
  ]);
  const [searchQuery, setSearchQuery] = useState(buildDraft?.searchQuery ?? '');
  const [searchMode, setSearchMode] = useState<VocabSearchMode>(buildDraft?.searchMode ?? 'target');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(buildDraft?.selectedCategory ?? null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(buildDraft?.selectedIds ?? []),
  );
  const [newWords, setNewWords] = useState<VocabItem[]>(buildDraft?.newWords ?? []);

  // ── Step 2 state ──────────────────────────────────────────────────────────
  const [listName, setListName] = useState(buildDraft?.listName ?? '');

  // ── Derived lists ─────────────────────────────────────────────────────────
  const categoryFiltered = useMemo(
    () =>
      selectedCategory
        ? masterWords.filter(w => w.category.includes(selectedCategory))
        : masterWords,
    [masterWords, selectedCategory],
  );

  const filteredWords = useMemo(
    () =>
      filterVocabBySearch(
        sortVocabByLemma(categoryFiltered, language ?? undefined),
        searchQuery,
        searchMode,
      ),
    [categoryFiltered, searchQuery, searchMode, language],
  );

  const listedWords = useMemo(() => {
    const newIds = new Set(newWords.map(word => word.id));
    return [...newWords, ...filteredWords.filter(word => !newIds.has(word.id))];
  }, [newWords, filteredWords]);

  const searchPlaceholder =
    searchMode === 'target'
      ? `Search ${getLanguageDisplayName(language)} words…`
      : 'Search English words…';

  const selectedCount = selectedIds.size + newWords.length;
  const canProceed = selectedCount >= MIN_WORDS;
  const wordsStillNeeded = Math.max(0, MIN_WORDS - selectedCount);
  const addListLabel = canProceed
    ? `Add to My Lists (${selectedCount})`
    : `Select ${wordsStillNeeded} more ${wordsStillNeeded === 1 ? 'word' : 'words'}`;
  const countScale = useRef(new Animated.Value(1)).current;
  const countReady = useRef(false);

  useEffect(() => {
    if (!countReady.current) {
      countReady.current = true;
      return;
    }
    countScale.setValue(1.25);
    Animated.timing(countScale, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [selectedCount, countScale]);

  useFocusEffect(
    useCallback(() => {
      const arrived = takePendingBuildWords();
      if (arrived.length > 0) {
        setNewWords(prev => {
          const seen = new Set(prev.map(word => word.id));
          const added = arrived.filter(word => !seen.has(word.id));
          return added.length > 0 ? [...added, ...prev] : prev;
        });
      }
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
    if (!keepDraft.current) return;
    buildDraft = {
      step,
      searchQuery,
      searchMode,
      selectedCategory,
      selectedIds: [...selectedIds],
      newWords,
      listName,
    };
  }, [step, searchQuery, searchMode, selectedCategory, selectedIds, newWords, listName]);

  useEffect(() => {
    return navigation.addListener('beforeRemove', () => {
      keepDraft.current = false;
      clearBuildDraft();
    });
  }, [navigation]);

  const leaveBuild = useCallback(() => {
    router.back();
  }, [router]);

  // ── Toggle word selection ─────────────────────────────────────────────────
  const toggleSelection = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const removeNewWord = useCallback((id: string) => {
    setNewWords(prev => prev.filter(word => word.id !== id));
  }, []);

  // ── Proceed to naming step ────────────────────────────────────────────────
  const handleProceed = useCallback(() => {
    if (!language || !canProceed) return;
    const existing = getLanguagePools(language);
    setListName(nextListName(existing));
    setStep('naming');
  }, [language, canProceed, getLanguagePools]);

  // ── Confirm pool creation ─────────────────────────────────────────────────
  const confirming = useRef(false);
  const handleConfirm = useCallback(async () => {
    if (!language || confirming.current) return;
    const selectedWords = [
      ...newWords,
      ...masterWords.filter(w => selectedIds.has(w.id)),
    ];
    if (selectedWords.length === 0) return;
    confirming.current = true;

    const trimmed = listName.trim() || nextListName(getLanguagePools(language));

    const pool: Pool = {
      id: generatePoolId(),
      name: trimmed,
      language,
      words: selectedWords.map(item => ({ item, frequency: 'normal' })),
      ...sharedDeckFields(0, false),
      createdVia: 'custom',
      pausedWordIds: [],
    };

    createPool(pool);
    const heldWords = newWords.filter(item => item.user_added === 'y');
    let languagePools = getLanguagePools(language);
    for (const item of heldWords) {
      const recorded = await recordUserAddedWord(language, item);
      if (!recorded) console.warn('[build-your-own] user-added repository write failed');
      const { autoCurated } = selectMissingWordTargets({
        pools: languagePools,
        language,
        checkedCustomIds: new Set(),
        categories: item.category,
      });
      for (const target of poolsToAppend(autoCurated, item.lemma)) {
        const words = [...target.words, { item, frequency: 'normal' as const }];
        updatePool(target.id, { words });
        languagePools = languagePools.map(entry => (entry.id === target.id ? { ...entry, words } : entry));
        try {
          await syncListDecks(target.language, { ...target, words });
        } catch {
          // The word stays in the list. The deck catch-up can happen the next time it opens.
        }
      }
    }
    clearBuildDraft();

    const { source } = getAddListLaunchSource();
    if (source === 'study_mode') {
      openStart(navigation, pool.id);
    } else {
      router.dismiss(2);
    }
  }, [language, masterWords, selectedIds, newWords, listName, getLanguagePools, createPool, updatePool, navigation, router]);

  useAndroidBackHandler(
    useCallback(() => {
      if (step === 'naming') {
        setStep('select');
      } else {
        leaveBuild();
      }
      return true;
    }, [step, leaveBuild]),
  );

  // ── Guard ─────────────────────────────────────────────────────────────────
  if (!isReady || !language) return null;

  // ── Row renderer ──────────────────────────────────────────────────────────
  const renderWord = ({ item }: { item: VocabItem }) => {
    const isNew = newWords.some(word => word.id === item.id);
    const isSelected = isNew || selectedIds.has(item.id);
    const lemmaColor = getWordLemmaColor(item, palette.text, GenderColors);

    return (
      <TouchableOpacity
        style={styles.cardShadow}
        onPress={() => (isNew ? removeNewWord(item.id) : toggleSelection(item.id))}
        activeOpacity={0.75}
      >
        <View style={[styles.card, { borderColor: palette.listCardBorder }]}>
          <View style={styles.wordInfo}>
            <Text style={[styles.lemma, { color: lemmaColor }]}>{item.lemma}</Text>
            <Text style={styles.english}>{item.english}</Text>
          </View>
          <View
            style={[
              styles.checkbox,
              isSelected
                ? { backgroundColor: palette.teal, borderColor: palette.teal }
                : { backgroundColor: 'transparent', borderColor: 'rgba(0,0,0,0.2)' },
            ]}
          >
            {isSelected && (
              <Image source={checkIcon} style={styles.checkIcon} accessibilityIgnoresInvertColors />
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (step === 'naming') {
    return (
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: '#F7F5FD' }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
            <View style={styles.topBar}>
              <View pointerEvents="none" style={styles.titleOverlay}>
                <Text style={styles.screenTitle} numberOfLines={1}>
                  Name Your List
                </Text>
              </View>
              <View style={styles.headerRow} pointerEvents="box-none">
                <TouchableOpacity
                  onPress={() => setStep('select')}
                  hitSlop={8}
                  accessibilityLabel="Back"
                  style={[styles.backBtn, { backgroundColor: hexAlpha(palette.primary, 0.15) }]}
                >
                  <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView
              contentContainerStyle={styles.namingContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.stepHeading}>
                Name Your List
              </Text>
              <Text style={styles.stepSub}>
                {selectedCount} words selected
              </Text>

              <TextInput
                ref={nameRef}
                onFocus={() => noteField('name')}
                style={styles.nameInput}
                value={listName}
                onChangeText={setListName}
                placeholder="Enter list name"
                placeholderTextColor="rgba(0,0,0,0.5)"
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleConfirm}
                maxLength={60}
                selectTextOnFocus
              />

              <View style={[styles.summaryCard, { borderColor: palette.listCardBorder }]}>
                <SummaryRow label="Words" value={String(selectedCount)} showDivider />
                <SummaryRow label="Created via" value="Custom" />
              </View>
            </ScrollView>

            <KeyboardCollapseTab
              mode={keyboardTab}
              onShowKeyboard={showKeyboard}
              backgroundColor={palette.background}
              chevronColor={palette.primary}
              style={styles.bottomBar}
            >
              <StudyButton
                label="Confirm"
                variant="primary"
                size="medium"
                onPress={handleConfirm}
                disabled={listName.trim().length === 0}
                style={styles.primaryBtn}
                textStyle={styles.primaryLabel}
              />
            </KeyboardCollapseTab>
          </SafeAreaView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    );
  }

  // ── Step 1: Word selection ────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View>
          <View style={styles.topBar}>
            <View pointerEvents="none" style={styles.titleOverlay}>
              <Text style={styles.screenTitle} numberOfLines={1}>
                Build Your Own
              </Text>
            </View>
            <View style={styles.headerRow} pointerEvents="box-none">
              <TouchableOpacity
                onPress={leaveBuild}
                hitSlop={8}
                accessibilityLabel="Back"
                style={[styles.backBtn, { backgroundColor: hexAlpha(palette.primary, 0.15) }]}
              >
                <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.searchWrap}>
            <View style={styles.modeRow}>
              <View style={styles.modeToggle}>
                <SearchModeToggle
                  compact
                  mode={searchMode}
                  onModeChange={setSearchMode}
                  language={language}
                />
              </View>
              <AddWordButton
                placement="row"
                label="Add Missing Word"
                accessibilityLabel="Add Missing Word"
                onPress={() => router.push({ pathname: '/add-word', params: { fromBuild: '1' } } as never)}
              />
            </View>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={searchPlaceholder}
              inputRef={searchRef}
              onFocus={() => noteField('search')}
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chipRow}
            keyboardShouldPersistTaps="always"
          >
            <TouchableOpacity
              style={[styles.chip, selectedCategory === null ? styles.chipOn : styles.chipOff]}
              onPress={() => setSelectedCategory(null)}
            >
              <Text style={[styles.chipText, selectedCategory === null ? styles.chipTextOn : styles.chipTextOff]}>
                All
              </Text>
            </TouchableOpacity>
            {allCategories.map(cat => (
              <TouchableOpacity
                key={cat}
                style={[styles.chip, selectedCategory === cat ? styles.chipOn : styles.chipOff]}
                onPress={() =>
                  setSelectedCategory(prev => (prev === cat ? null : cat))
                }
              >
                <Text style={[styles.chipText, selectedCategory === cat ? styles.chipTextOn : styles.chipTextOff]}>
                  {categoryChipLabel(cat)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </TouchableWithoutFeedback>

      <FlatList
        data={listedWords}
        keyExtractor={item => item.id}
        renderItem={renderWord}
        extraData={newWords}
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: 16 + KEYBOARD_COLLAPSE_TAB_HEIGHT },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No words match your search.
          </Text>
        }
      />

      <KeyboardCollapseTab
        mode={keyboardTab}
        onShowKeyboard={showKeyboard}
        backgroundColor={palette.background}
        chevronColor={palette.primary}
        style={[
          styles.bottomBar,
          { paddingBottom: keyboardOpen ? 0 : Math.max(insets.bottom, 29) },
          keyboardOpen && styles.bottomBarOpen,
        ]}
      >
        <View style={styles.progressBlock}>
          <View style={styles.progressLine}>
            <Animated.Text
              style={[
                styles.progressRest,
                { color: canProceed ? palette.teal : palette.destructive },
                canProceed && { transform: [{ scale: countScale }] },
              ]}
            >
              {canProceed ? `${selectedCount} selected` : 'Minimum 10 words required'}
            </Animated.Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: palette.badgeFill }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: palette.primary,
                  width: `${Math.min(100, (selectedCount / MIN_WORDS) * 100)}%`,
                },
              ]}
            />
          </View>
        </View>
        <AddWordButton
          label={addListLabel}
          accessibilityLabel={addListLabel}
          onPress={handleProceed}
          disabled={!canProceed}
        />
      </KeyboardCollapseTab>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Summary row sub-component ─────────────────────────────────────────────────

function SummaryRow({
  label,
  value,
  showDivider = false,
}: {
  label: string;
  value: string;
  showDivider?: boolean;
}) {
  return (
    <View style={[styles.summaryRow, showDivider && styles.summaryDivider]}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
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
  flex: { flex: 1, backgroundColor: '#F7F5FD' },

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

  searchWrap: {
    marginTop: 15,
    marginHorizontal: 16,
    gap: 15,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modeToggle: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
  },

  chipScroll: { flexGrow: 0, marginTop: 15 },
  chipRow: {
    paddingHorizontal: 16,
    gap: 6,
    alignItems: 'center',
  },
  chip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  chipOn: { borderColor: '#38A19A' },
  chipOff: { borderColor: 'rgba(94,81,164,0.2)' },
  chipText: {
    fontFamily: HomeFonts.jakartaMedium,
    fontWeight: 'normal',
    fontSize: 14,
    lineHeight: 20,
    textTransform: 'capitalize',
  },
  chipTextOn: { color: '#38A19A' },
  chipTextOff: { color: 'rgba(0,0,0,0.5)' },

  list: { flex: 1 },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 15,
    paddingBottom: 16,
    gap: 10,
  },
  emptyText: {
    fontFamily: HomeFonts.jakartaRegular,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.6)',
    textAlign: 'center',
    marginTop: 32,
    paddingHorizontal: 20,
  },

  cardShadow: {
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    ...cardShadow,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 4,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  wordInfo: { flex: 1 },
  lemma: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 15,
    lineHeight: 22,
    includeFontPadding: false,
  },
  english: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 13,
    lineHeight: 20,
    color: 'rgba(0,0,0,0.6)',
    includeFontPadding: false,
  },
  checkbox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkIcon: { width: 18, height: 18 },

  progressBlock: {
    alignSelf: 'stretch',
    gap: 8,
  },
  progressLine: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressRest: {
    fontFamily: HomeFonts.jakartaRegular,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.6)',
  },
  progressTrack: {
    alignSelf: 'stretch',
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
  },
  bottomBar: {
    alignItems: 'center',
    paddingTop: 15,
    paddingBottom: 29,
    paddingHorizontal: 29,
    backgroundColor: '#F7F5FD',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
    gap: 12,
  },
  bottomBarOpen: {
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryBtn: {
    alignSelf: 'stretch',
    height: 48,
    minWidth: 0,
    paddingVertical: 0,
    borderRadius: 12,
  },
  primaryLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
  },

  namingContent: {
    paddingHorizontal: 16,
    paddingTop: 25,
    paddingBottom: 16 + KEYBOARD_COLLAPSE_TAB_HEIGHT,
    gap: 16,
  },
  stepHeading: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 22,
    lineHeight: 27,
    color: '#25262B',
  },
  stepSub: {
    fontFamily: HomeFonts.jakartaRegular,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.6)',
    marginTop: -8,
  },
  nameInput: {
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.4)',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 15,
    fontFamily: HomeFonts.jakartaMedium,
    fontWeight: 'normal',
    fontSize: 16,
    ...singleLineFieldLineHeight(Platform.OS),
    ...iosBoxedTextFieldFix(Platform.OS),
    color: '#25262B',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  summaryDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(210,232,215,0.8)',
  },
  summaryLabel: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 14,
    color: '#636265',
  },
  summaryValue: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 14,
    color: '#25262B',
  },
});

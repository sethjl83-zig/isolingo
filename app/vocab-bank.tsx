/**
 * SCREEN — VOCAB BANK MANAGER
 *
 * Navigated with a `poolId` param from My Lists. Reads words and frequencies
 * from state.languagePools. Frequency changes are written back via updatePool.
 * Paused words appear in a separate section below a divider.
 */
import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, Image, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, InteractionManager, Platform, Keyboard, KeyboardAvoidingView, TextInput } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Colors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import { enrichVocabItemsFromMasterAsync } from '@/src/data';
import type { VocabItem } from '@/src/types/vocab';
import type { WordFrequencySetting } from '@/src/types/state';
import type { Pool, PoolWord } from '@/src/types/pool';
import { filterVocabBySearch, sortVocabByLemma } from '@/src/utils/vocabBank';
import { checkListRename, LIST_NAME_MAX_LENGTH, showsRenamePencil } from '@/src/utils/listRename';
import { syncListDecks, takeAddedWordsNote } from '@/src/utils/listDeckLaunch';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';
import ConfirmSheet, { type ConfirmSheetRequest } from '@/src/components/ui/ConfirmSheet';
import StudyButton from '@/src/components/ui/StudyButton';
import AddWordButton from '@/src/components/ui/AddWordButton';
import { useConfirmation } from '@/src/components/ui/ConfirmationBanner';
import KeyboardCollapseTab, { KEYBOARD_COLLAPSE_TAB_HEIGHT } from '@/src/components/ui/KeyboardCollapseTab';
import { useFieldRestore, useKeyboardTab } from '@/src/components/ui/useKeyboardTab';
import SearchBar from '@/src/components/ui/SearchBar';
import {
  ActiveWordRow,
  PausedWordRow,
  PausedSectionHeader,
} from '@/src/components/vocab-bank/WordListRows';
import { iosBoxedTextFieldFix, singleLineFieldLineHeight } from '@/src/components/ui/iosTextFieldFix';

const backChevron = require('@/assets/images/lists/back-chevron.png');
const searchIcon = require('@/assets/images/lists/icon-search.png');

type WordListRow =
  | { kind: 'section-header'; key: string; title: string }
  | { kind: 'active'; key: string; item: VocabItem }
  | { kind: 'paused'; key: string; item: VocabItem };

interface DisplayWords {
  activeWords: VocabItem[];
  pausedWords: VocabItem[];
}

function splitPoolWords(pool: Pool): { active: VocabItem[]; paused: VocabItem[] } {
  const pausedSet = new Set(pool.pausedWordIds ?? []);
  const active: VocabItem[] = [];
  const paused: VocabItem[] = [];
  for (const pw of pool.words) {
    if (pausedSet.has(pw.item.id)) paused.push(pw.item);
    else active.push(pw.item);
  }
  return { active, paused };
}

export default function VocabBankScreen() {
  const router = useRouter();
  const { poolId: poolIdParam } = useLocalSearchParams<{ poolId?: string | string[] }>();
  const poolId = Array.isArray(poolIdParam) ? poolIdParam[0] : poolIdParam;
  const { state, updatePool, getLanguagePools } = useAppContext();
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

  const [searchQuery, setSearchQuery] = useState('');
  const [sheet, setSheet] = useState<ConfirmSheetRequest | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const searchRef = useRef<TextInput>(null);
  const nameRef = useRef<TextInput>(null);
  const keyboardTab = useKeyboardTab({
    restoreEnabled: true,
    popupOpen: sheet != null,
    hasVisibleField: true,
  });
  const { note: noteField, show: showKeyboard } = useFieldRestore([
    { id: 'search', visible: true, focus: () => searchRef.current?.focus() },
    { id: 'name', visible: editingName, focus: () => nameRef.current?.focus() },
  ]);
  const [draft, setDraft] = useState<Record<string, WordFrequencySetting>>({});
  const showConfirmation = useConfirmation();
  const [displayWords, setDisplayWords] = useState<DisplayWords | null>(null);
  const [loadingWords, setLoadingWords] = useState(true);

  const isPoolMode = !!poolId;
  const language = state.languageSelected;

  const pool: Pool | null = useMemo(() => {
    if (!isPoolMode || !language) return null;
    return getLanguagePools(language).find(p => p.id === poolId) ?? null;
  }, [isPoolMode, language, poolId, getLanguagePools, state.languagePools]);

  useEffect(() => {
    if (!language) {
      router.replace('/');
      return;
    }
    if (!poolId) {
      router.replace('/my-lists');
    }
  }, [language, poolId, router]);

  const poolRef = useRef(pool);
  poolRef.current = pool;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const hasDraftChanges = Object.keys(draft).length > 0;

  const writeDraft = useCallback(
    (thenLeave: boolean) => {
      const current = poolRef.current;
      const pending = draftRef.current;
      if (!current) return;
      const words: PoolWord[] = current.words.map(pw => {
        const next = pending[pw.item.id];
        if (!next || next === pw.frequency) return pw;
        return { ...pw, frequency: next as PoolWord['frequency'] };
      });
      updatePool(current.id, { words });
      setDraft({});
      if (thenLeave) {
        router.back();
        return;
      }
      showConfirmation('Changes saved');
    },
    [router, showConfirmation, updatePool],
  );

  const requestLeave = useCallback(() => {
    const clearNameEdit = () => {
      setEditingName(false);
      setNameDraft('');
    };
    if (Object.keys(draftRef.current).length === 0) {
      clearNameEdit();
      router.back();
      return;
    }
    setSheet({
      title: 'Save your changes?',
      buttons: [
        {
          label: 'Save',
          onPress: () => {
            clearNameEdit();
            writeDraft(true);
          },
        },
        {
          label: 'Discard',
          style: 'cancel',
          onPress: () => {
            clearNameEdit();
            setDraft({});
            router.back();
          },
        },
      ],
    });
  }, [router, writeDraft]);

  useAndroidBackHandler(
    useCallback(() => {
      if (sheet) {
        setSheet(null);
        return true;
      }
      requestLeave();
      return true;
    }, [requestLeave, sheet]),
  );

  const poolWordsKey = useMemo(() => {
    if (!pool) return '';
    const wordIds = pool.words.map(pw => pw.item.id).sort().join('|');
    const pausedIds = [...(pool.pausedWordIds ?? [])].sort().join('|');
    return `${pool.id}:${wordIds}:${pausedIds}`;
  }, [pool]);

  useEffect(() => {
    const currentPool = poolRef.current;
    if (!currentPool || !language) {
      setDisplayWords(null);
      setLoadingWords(false);
      return;
    }

    let cancelled = false;
    setLoadingWords(true);
    setDisplayWords(null);

    const { active, paused } = splitPoolWords(currentPool);
    const allItems = [...active, ...paused];

    const interactionTask = InteractionManager.runAfterInteractions(() => {
      void (async () => {
        try {
          const enriched = await enrichVocabItemsFromMasterAsync(allItems, language);
          if (cancelled) return;

          const enrichedById = new Map(enriched.map(item => [item.id, item]));
          setDisplayWords({
            activeWords: active.map(item => enrichedById.get(item.id) ?? item),
            pausedWords: paused.map(item => enrichedById.get(item.id) ?? item),
          });
        } catch (err) {
          console.warn('[VocabBank] word enrichment failed', err);
          if (!cancelled) {
            setDisplayWords({ activeWords: active, pausedWords: paused });
          }
        } finally {
          if (!cancelled) setLoadingWords(false);
        }
      })();
    });

    return () => {
      cancelled = true;
      interactionTask.cancel();
    };
  }, [poolWordsKey, language]);

  const frequencyById = useMemo(() => {
    if (!pool) return new Map<string, WordFrequencySetting>();
    return new Map(
      pool.words.map((pw: PoolWord) => [pw.item.id, pw.frequency as WordFrequencySetting]),
    );
  }, [pool]);

  const frequencyByIdRef = useRef(frequencyById);
  frequencyByIdRef.current = frequencyById;

  const activeWords = displayWords?.activeWords ?? [];
  const pausedWords = displayWords?.pausedWords ?? [];

  const listRows = useMemo((): WordListRow[] => {
    const sortLocale = pool?.language ?? language ?? undefined;
    const sortedActive = filterVocabBySearch(
      sortVocabByLemma(activeWords, sortLocale),
      searchQuery,
    );
    const rows: WordListRow[] = sortedActive.map(item => ({
      kind: 'active',
      key: item.id,
      item,
    }));

    if (pausedWords.length > 0) {
      const sortedPaused = filterVocabBySearch(
        sortVocabByLemma(pausedWords, sortLocale),
        searchQuery,
      );
      if (sortedPaused.length > 0) {
        rows.push({
          kind: 'section-header',
          key: 'paused-header',
          title: 'Paused Words',
        });
        for (const item of sortedPaused) {
          rows.push({ kind: 'paused', key: item.id, item });
        }
      }
    }

    return rows;
  }, [activeWords, pausedWords, searchQuery, pool, language]);

  const wordCount = activeWords.length + pausedWords.length;

  const handleFrequencyChange = useCallback((id: string, frequency: WordFrequencySetting) => {
    const saved = frequencyByIdRef.current.get(id) ?? 'normal';
    setDraft(prev => {
      const next = { ...prev };
      if (frequency === saved) delete next[id];
      else next[id] = frequency;
      return next;
    });
  }, []);

  const handleUnpause = useCallback(
    async (id: string) => {
      if (!pool || !language) return;
      const pausedWordIds = pool.pausedWordIds.filter(pid => pid !== id);
      updatePool(pool.id, { pausedWordIds });
      try {
        await syncListDecks(language, { ...pool, pausedWordIds });
      } catch {
        // The word is unpaused. The deck catch-up can happen the next time the list opens.
      }
    },
    [pool, language, updatePool],
  );

  const removeWordFromPool = useCallback(
    async (item: VocabItem) => {
      if (!pool || !language) return;
      const words = pool.words.filter(pw => pw.item.id !== item.id);
      const pausedWordIds = pool.pausedWordIds.filter(pid => pid !== item.id);
      updatePool(pool.id, { words, pausedWordIds });
      try {
        await syncListDecks(language, { ...pool, words, pausedWordIds });
      } catch {
        // The word is off the list. The deck catch-up can happen the next time the list opens.
      }
      setDraft(prev => {
        if (!(item.id in prev)) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      showConfirmation('Word removed.');
    },
    [pool, language, updatePool, showConfirmation],
  );

  useFocusEffect(
    useCallback(() => {
      const note = takeAddedWordsNote();
      if (!note) return undefined;
      showConfirmation(note);
    }, [showConfirmation]),
  );

  const handleRemoveActiveWord = useCallback(
    (item: VocabItem) => {
      setSheet({
        title: 'Remove this word from this list?',
        buttons: [
          { label: 'Cancel', style: 'cancel' },
          {
            label: 'Remove',
            style: 'destructive',
            onPress: () => removeWordFromPool(item),
          },
        ],
      });
    },
    [removeWordFromPool],
  );

  const handleRemovePausedWord = useCallback(
    (item: VocabItem) => {
      setSheet({
        title: 'Remove this word from your list?',
        message: `“${item.lemma}” will be permanently removed from this pool.`,
        buttons: [
          { label: 'Cancel', style: 'cancel' },
          {
            label: 'Remove',
            style: 'destructive',
            onPress: () => removeWordFromPool(item),
          },
        ],
      });
    },
    [removeWordFromPool],
  );

  const renderItem = useCallback(
    ({ item: row }: { item: WordListRow }) => {
      switch (row.kind) {
        case 'section-header':
          return <PausedSectionHeader title={row.title} />;
        case 'active':
          return (
            <ActiveWordRow
              item={row.item}
              frequency={draftRef.current[row.item.id] ?? frequencyByIdRef.current.get(row.item.id) ?? 'normal'}
              onFrequencyChange={handleFrequencyChange}
              onRemove={handleRemoveActiveWord}
            />
          );
        case 'paused':
          return (
            <PausedWordRow
              item={row.item}
              onUnpause={handleUnpause}
              onRemove={handleRemovePausedWord}
            />
          );
      }
    },
    [handleFrequencyChange, handleRemoveActiveWord, handleUnpause, handleRemovePausedWord],
  );

  const keyExtractor = useCallback((row: WordListRow) => row.key, []);

  const canRename = pool != null && showsRenamePencil(pool.createdVia);
  const otherNames = useMemo(() => {
    if (!language || !pool) return [];
    return getLanguagePools(language).filter(item => item.id !== pool.id).map(item => item.name);
  }, [language, pool, getLanguagePools]);
  const renameCheck = editingName && pool
    ? checkListRename(nameDraft, pool.name, otherNames)
    : null;
  const renameMessage = renameCheck?.kind === 'duplicate'
    ? 'You already have a list with that name.'
    : null;

  const startRename = useCallback(() => {
    if (!pool || !showsRenamePencil(pool.createdVia)) return;
    setNameDraft(pool.name);
    setEditingName(true);
  }, [pool]);

  const commitRename = useCallback(() => {
    if (!pool || !renameCheck || !renameCheck.ok) return;
    if (renameCheck.kind === 'rename') {
      updatePool(pool.id, { name: renameCheck.name });
      showConfirmation('List renamed.');
    }
    setEditingName(false);
    setNameDraft('');
    Keyboard.dismiss();
  }, [pool, renameCheck, showConfirmation, updatePool]);

  if (!pool) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
    <KeyboardAvoidingView
      style={styles.safe}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <View style={[styles.topBar, editingName && styles.topBarEditing]}>
        <View pointerEvents="box-none" style={styles.titleOverlay}>
          {editingName ? (
            <View style={styles.editRow}>
              <TextInput
                ref={nameRef}
                value={nameDraft}
                onChangeText={setNameDraft}
                onFocus={() => noteField('name')}
                autoFocus
                selectTextOnFocus
                maxLength={LIST_NAME_MAX_LENGTH}
                returnKeyType="done"
                onSubmitEditing={commitRename}
                placeholder="List name"
                placeholderTextColor="rgba(0,0,0,0.5)"
                style={styles.nameField}
              />
              <StudyButton
                label="Save"
                variant="primary"
                size="medium"
                onPress={commitRename}
                disabled={renameCheck != null && !renameCheck.ok}
                style={styles.nameSave}
                textStyle={styles.nameSaveLabel}
              />
            </View>
          ) : (
            <View style={styles.titleGroup}>
              <Text style={styles.topBarTitle} numberOfLines={1}>
                {pool.name}
              </Text>
              {canRename ? (
                <TouchableOpacity
                  onPress={startRename}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Rename list"
                  style={styles.pencilBtn}
                >
                  <MaterialCommunityIcons name="pencil" size={16} color={palette.primary} />
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </View>
        <View style={styles.headerRow} pointerEvents="box-none">
          <TouchableOpacity
            onPress={requestLeave}
            hitSlop={8}
            accessibilityLabel="Back"
            style={[styles.backBtn, { backgroundColor: 'rgba(94,81,164,0.15)' }]}
          >
            <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
          </TouchableOpacity>
        </View>
      </View>
      {renameMessage ? (
        <Text style={styles.renameMessage} accessibilityRole="alert">
          {renameMessage}
        </Text>
      ) : null}

      <View style={styles.header}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          icon={searchIcon}
          containerStyle={{ flex: 1 }}
          inputRef={searchRef}
          onFocus={() => noteField('search')}
        />
        <View style={styles.countPill}>
          <Text style={styles.counter}>
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </Text>
        </View>
      </View>

      {loadingWords ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={palette.tint} />
          <Text style={styles.loadingText}>
            Loading words…
          </Text>
        </View>
      ) : (
        <FlatList
          data={listRows}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          extraData={draft}
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 16 + KEYBOARD_COLLAPSE_TAB_HEIGHT },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={12}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {searchQuery
                ? 'No words match your search.'
                : 'No words in this list yet.'}
            </Text>
          }
        />
      )}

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
        <StudyButton
          label="Save Changes"
          variant={hasDraftChanges ? 'primary' : 'inactive'}
          size="medium"
          onPress={() => writeDraft(false)}
          style={styles.actionBtn}
          textStyle={styles.actionLabel}
          disabled={loadingWords || !hasDraftChanges}
        />
        <AddWordButton
          label="Add Word"
          accessibilityLabel="Add Word"
          onPress={() =>
            router.push({
              pathname: '/add-existing-word',
              params: { poolId: poolId ?? '' },
            } as never)
          }
          disabled={loadingWords}
        />
      </KeyboardCollapseTab>
      {sheet ? <ConfirmSheet {...sheet} onDismiss={() => setSheet(null)} /> : null}
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F5FD' },

  topBar: {
    minHeight: 36,
    marginHorizontal: 16,
    marginTop: 0,
  },
  topBarEditing: {
    minHeight: 48,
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
  topBarTitle: {
    flexShrink: 1,
    minWidth: 0,
    textAlign: 'center',
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 22,
    lineHeight: 27,
    color: '#25262B',
    includeFontPadding: false,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    maxWidth: '100%',
  },
  pencilBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(94,81,164,0.15)',
    flexShrink: 0,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  nameField: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.4)',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 15,
    ...(Platform.OS === 'ios' ? {} : { paddingVertical: 0 }),
    fontFamily: HomeFonts.jakartaMedium,
    fontWeight: 'normal',
    fontSize: 16,
    ...singleLineFieldLineHeight(Platform.OS),
    ...iosBoxedTextFieldFix(Platform.OS),
    color: '#25262B',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  nameSave: {
    height: 48,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 0,
    borderRadius: 12,
  },
  nameSaveLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
  },
  renameMessage: {
    marginTop: 8,
    marginHorizontal: 16,
    fontFamily: HomeFonts.jakartaMedium,
    fontWeight: 'normal',
    fontSize: 14,
    lineHeight: 20,
    color: '#F74856',
  },

  header: {
    marginTop: 15,
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  countPill: {
    height: 46,
    minWidth: 92,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#FAEDDB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  counter: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 14,
    lineHeight: 18,
    color: '#6B3B06',
  },

  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  loadingText: {
    fontFamily: HomeFonts.jakartaRegular,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.6)',
    textAlign: 'center',
  },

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

  bottomBar: {
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: 10,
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
  },
  bottomBarOpen: {
    shadowOpacity: 0,
    elevation: 0,
  },
  actionBtn: {
    alignSelf: 'stretch',
    height: 48,
    minWidth: 0,
    paddingVertical: 0,
    borderRadius: 12,
  },
  actionLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 15,
    lineHeight: 24,
  },
});

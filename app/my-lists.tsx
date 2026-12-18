/**
 * SCREEN — MY LISTS
 * Shows all named vocabulary pools for the active language.
 * Replaces the old Word Banks screen as the target of the
 * dashboard "My Vocabulary" button.
 */
import React, { useEffect, useCallback, useState } from 'react';
import { View, Text, Image, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import type { Pool } from '@/src/types/pool';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';
import ConfirmSheet, { type ConfirmSheetRequest } from '@/src/components/ui/ConfirmSheet';
import { useConfirmation } from '@/src/components/ui/ConfirmationBanner';
import { setAddListLaunchSource } from './add-list';
import { TopicIcon } from '@/src/components/lists/TopicIcon';
import { LIST_ICON_WELL, listRowTopicKey } from '@/src/components/lists/listTopicIcon';

const backChevron = require('@/assets/images/lists/back-chevron.png');
const plusIcon = require('@/assets/images/lists/plus.png');
const trashIcon = require('@/assets/images/lists/trash.png');
const rowChevron = require('@/assets/images/lists/row-chevron.png');
const emptyClipboard = require('@/assets/images/lists/empty-clipboard.png');
const HEADER_HEIGHT = 39;
const SUBTITLE_GAP = 22;
const SUBTITLE_HEIGHT = 17;
/** Empty-state top on the 852 pt "No List Yet" frame, measured from the top of the phone. */
const EMPTY_STATE_FRAME_Y = 345;

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function MyListsScreen() {
  const router = useRouter();
  const {
    state,
    isReady,
    getLanguagePools,
    getLanguageDefault,
    deletePool,
    setLanguageDefault,
  } = useAppContext();
  const showConfirmation = useConfirmation();
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<ConfirmSheetRequest | null>(null);

  const language = state.languageSelected;

  useEffect(() => {
    if (isReady && !language) {
      router.replace('/');
    }
  }, [isReady, language, router]);

  useAndroidBackHandler(
    useCallback(() => {
      if (sheet) {
        setSheet(null);
        return true;
      }
      router.back();
      return true;
    }, [router, sheet]),
  );

  if (!isReady || !language) return null;

  const pools = [...getLanguagePools(language)].sort((a, b) =>
    a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase()),
  );

  const defaultList = getLanguageDefault(language);

  // ── Action handlers ────────────────────────────────────────────────────────

  const handleViewEdit = (pool: Pool) => {
    // Pass poolId so vocab-bank reads words directly from the pool,
    // not from the old modeBanks / activeVocabBank structure.
    router.push({ pathname: '/vocab-bank', params: { poolId: pool.id } });
  };

  const handleSetDefault = (pool: Pool) => {
    setLanguageDefault(language, pool.id);
    showConfirmation('Default set.');
  };

  const handleRemoveDefault = () => {
    setLanguageDefault(language, null);
    showConfirmation('Default removed.');
  };

  const handleDelete = (pool: Pool) => {
    setSheet({
      title: 'Delete List',
      message: `Delete "${pool.name}"? This cannot be undone.`,
      buttons: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Delete',
          style: 'destructive',
          onPress: () => deletePool(pool.id, language),
        },
      ],
    });
  };

  // ── Pool row renderer ──────────────────────────────────────────────────────

  const renderPool = ({ item: pool }: { item: Pool }) => {
    const isDefault = defaultList?.id === pool.id;
    const wordCount = Array.isArray(pool.words) ? pool.words.length : 0;
    return (
      <View style={styles.cardShadow}>
        <View style={[styles.poolCard, { borderColor: palette.listCardBorder }]}>
          <LinearGradient
            colors={['#FFFFFF', '#F8F9FF']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.poolCardHeader}>
            <TopicIcon topicKey={listRowTopicKey(pool)} wellSize={LIST_ICON_WELL.row} />
            <View style={styles.poolCardInfo}>
              <Text style={styles.poolName} numberOfLines={1}>
                {pool.name}
              </Text>
              <Text style={styles.poolMeta}>
                {wordCount}{' '}
                {wordCount === 1 ? 'word' : 'words'}
              </Text>
              {isDefault && (
                <View style={styles.badgeRow}>
                  <DefaultBadge label="Default" fill="#E0DCF0" tint={palette.primary} />
                </View>
              )}
            </View>
          </View>

          <View style={styles.cardDivider} />

          <View style={styles.actionRow}>
            <TouchableOpacity
              onPress={() => (isDefault ? handleRemoveDefault() : handleSetDefault(pool))}
              activeOpacity={0.65}
              hitSlop={6}
            >
              <Text style={[styles.setDefault, { color: palette.primary }]}>
                {isDefault ? 'Remove Default' : 'Set as Default'}
              </Text>
            </TouchableOpacity>
            <View style={styles.iconActions}>
              <TouchableOpacity
                style={[
                  styles.iconBtn,
                  {
                    backgroundColor: hexAlpha(palette.destructive, 0.12),
                    borderColor: hexAlpha(palette.destructive, 0.6),
                  },
                ]}
                onPress={() => handleDelete(pool)}
                activeOpacity={0.7}
                accessibilityLabel="Delete"
              >
                <Image source={trashIcon} style={styles.trashIcon} accessibilityIgnoresInvertColors />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.iconBtn,
                  {
                    backgroundColor: hexAlpha(palette.primary, 0.15),
                    borderColor: hexAlpha(palette.primary, 0.6),
                  },
                ]}
                onPress={() => handleViewEdit(pool)}
                activeOpacity={0.7}
                accessibilityLabel="View / Edit"
              >
                <Image source={rowChevron} style={styles.rowChevron} accessibilityIgnoresInvertColors />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View pointerEvents="none" style={styles.titleOverlay}>
          <Text style={styles.screenTitle} numberOfLines={1}>
            My Lists
          </Text>
        </View>
        <View style={styles.headerRow} pointerEvents="box-none">
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: hexAlpha(palette.primary, 0.15) }]}
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityLabel="Back"
          >
            <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: palette.primary }]}
            onPress={() => {
              setAddListLaunchSource('my_lists');
              router.push('/add-list');
            }}
            hitSlop={8}
            activeOpacity={0.8}
            accessibilityLabel="Add List"
          >
            <Image source={plusIcon} style={styles.plusIcon} accessibilityIgnoresInvertColors />
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.subtitle}>Create and manage your word lists.</Text>

      <FlatList
        data={pools}
        keyExtractor={p => p.id}
        renderItem={renderPool}
        contentContainerStyle={[
          styles.listContent,
          pools.length === 0 && styles.emptyContent,
        ]}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyState,
              {
                marginTop: Math.max(
                  0,
                  EMPTY_STATE_FRAME_Y -
                    insets.top -
                    HEADER_HEIGHT -
                    SUBTITLE_GAP -
                    SUBTITLE_HEIGHT,
                ),
              },
            ]}
          >
            <View style={styles.emptyIconWell}>
              <Image source={emptyClipboard} style={styles.emptyIcon} accessibilityIgnoresInvertColors />
            </View>
            <View style={styles.emptyCopy}>
              <Text style={styles.emptyTitle}>
                No Lists Yet
              </Text>
              <Text style={styles.emptyDesc}>
                Tap <Text style={styles.emptyPlus}>+</Text> above to create
                your first vocabulary list
              </Text>
            </View>
          </View>
        }
      />

      {sheet ? <ConfirmSheet {...sheet} onDismiss={() => setSheet(null)} /> : null}
    </SafeAreaView>
  );
}

// ── Small shared sub-components ───────────────────────────────────────────────

function DefaultBadge({ label, fill, tint }: { label: string; fill: string; tint: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: fill }]}>
      <Text style={[styles.badgeText, { color: tint }]}>{label}</Text>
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
  safe: { flex: 1, backgroundColor: '#F7F5FD' },

  topBar: {
    height: HEADER_HEIGHT,
    marginHorizontal: 16,
  },
  headerRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 52,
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
    fontSize: 24,
    lineHeight: 29,
    color: '#25262B',
    includeFontPadding: false,
  },
  addBtn: {
    width: 39,
    height: 39,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    ...cardShadow,
  },
  plusIcon: { width: 21, height: 20 },

  subtitle: {
    marginTop: SUBTITLE_GAP,
    marginHorizontal: 16,
    height: SUBTITLE_HEIGHT,
    fontFamily: HomeFonts.jakartaRegular,
    fontSize: 14,
    lineHeight: SUBTITLE_HEIGHT,
    color: 'rgba(0,0,0,0.6)',
  },

  listContent: {
    paddingHorizontal: 16,
    paddingTop: 15,
    paddingBottom: 24,
    gap: 10,
  },
  emptyContent: {
    flexGrow: 1,
    paddingTop: 0,
  },

  cardShadow: {
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    ...cardShadow,
  },
  poolCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 16,
    gap: 10,
  },
  poolCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  poolCardInfo: { flex: 1, minWidth: 0, gap: 6 },
  poolName: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 18,
    lineHeight: 22,
    color: '#25262B',
  },
  poolMeta: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 13.5,
    lineHeight: 16,
    color: 'rgba(0,0,0,0.6)',
  },

  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge: {
    borderRadius: 20,
    paddingVertical: 3,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontFamily: HomeFonts.interMedium,
    fontSize: 11,
  },

  cardDivider: {
    height: 1,
    marginHorizontal: -3,
    backgroundColor: 'rgba(210,232,215,0.8)',
  },
  actionRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
  },
  setDefault: {
    fontFamily: HomeFonts.interMedium,
    fontSize: 13,
    lineHeight: 16,
  },
  iconActions: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trashIcon: { width: 17, height: 17 },
  rowChevron: {
    width: 14,
    height: 13,
    transform: [{ rotate: '90deg' }],
  },

  emptyState: {
    width: 268,
    alignSelf: 'center',
    alignItems: 'center',
    gap: 15,
  },
  emptyIconWell: {
    width: 100,
    height: 100,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: { width: 80, height: 80 },
  emptyCopy: { gap: 8, alignSelf: 'stretch' },
  emptyTitle: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 22,
    lineHeight: 27,
    textAlign: 'center',
    color: 'rgba(0,0,0,0.45)',
  },
  emptyDesc: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 15,
    lineHeight: 18,
    textAlign: 'center',
    color: 'rgba(0,0,0,0.4)',
  },
  emptyPlus: {
    fontFamily: HomeFonts.interMedium,
  },

  modalFrame: { flex: 1 },
  dialogBody: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 20,
  },
  dialogBadge: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(94,81,164,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogGear: { width: 35, height: 35 },
  dialogGender: { width: 25, height: 35 },
  dialogBadgeTeal: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(56,161,154,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogBookTeal: { width: 29.5, height: 35 },
  dialogCopy: { gap: 10, alignItems: 'center', alignSelf: 'stretch' },
  dialogTitle: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 22,
    color: '#25262B',
    textAlign: 'center',
  },
  alreadyTitle: {
    fontFamily: HomeFonts.interSemiBold,
    fontSize: 18,
    lineHeight: 22,
    color: '#25262B',
    textAlign: 'center',
  },
  alreadyAccent: { color: '#38A19A' },
  dialogMessage: {
    fontFamily: HomeFonts.interRegular,
    fontSize: 14.8,
    lineHeight: 20,
    textAlign: 'center',
    color: 'rgba(0,0,0,0.6)',
  },
  dialogActions: { gap: 10, alignItems: 'center', alignSelf: 'stretch' },
  dialogOption: {
    width: 220,
    borderRadius: 10,
    paddingHorizontal: 30,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  dialogOptionWell: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogOptionLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
  },
  dialogCancel: {
    width: 220,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#5E51A4',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  dialogCancelLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#5E51A4',
  },
});

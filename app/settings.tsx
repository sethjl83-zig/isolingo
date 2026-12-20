/**
 * SCREEN — SETTINGS
 * Sound preference, card frequency, links, and Start Over. Opened from the Home gear.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Linking,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { CommonActions, useNavigation } from '@react-navigation/native';
import Constants from 'expo-constants';
import { HomeFonts } from '@/constants/homeFonts';
import { useAppContext } from '@/src/context/AppContext';
import { getSoundEnabled, setSoundEnabled } from '@/src/storage/soundPref';
import {
  loadCardFrequency,
  saveCardFrequency,
  DEFAULT_CARD_FREQUENCY,
  DEFAULT_GENERAL_MIX,
  DEFAULT_GENDER_MIX,
  type CardFrequencyStore,
} from '@/src/storage/cardFrequency';
import LinkedPercentMix from '@/src/components/settings/LinkedPercentMix';
import { useAndroidBackHandler } from '@/src/hooks/useAndroidBackHandler';
import ConfirmSheet, { type ConfirmSheetRequest } from '@/src/components/ui/ConfirmSheet';
import { discardBuildYourOwnDraft } from './build-your-own';
import { clearUserAddedWords, readUserAddedWords } from '@/src/storage/userAddedWords';
import { startOverShouldClearAddedWords, startOverShowsAddedWordsRow } from '@/src/utils/startOverDelete';

const backChevron = require('@/assets/images/lists/back-chevron.png');
const rowChevron = require('@/assets/images/lists/row-chevron.png');

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

const PRIVACY_URL = 'https://akuity.app/privacy';
const SUPPORT_MAIL = 'mailto:support@akuity.app';
const FEATURE_MAIL = 'mailto:support@akuity.app?subject=Feature%20Request';
const RATE_URL = 'https://apps.apple.com/app/id6792583710';

export default function SettingsScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { resetApp } = useAppContext();
  const [soundOn, setSoundOn] = useState(true);
  const [wiping, setWiping] = useState(false);
  const [sheet, setSheet] = useState<ConfirmSheetRequest | null>(null);
  const deleteAddedRef = useRef(false);
  const showDeleteRowRef = useRef(false);
  const [frequency, setFrequency] = useState<CardFrequencyStore>(DEFAULT_CARD_FREQUENCY);

  useEffect(() => {
    let cancelled = false;
    getSoundEnabled().then(enabled => {
      if (!cancelled) setSoundOn(enabled);
    });
    loadCardFrequency().then(saved => {
      if (!cancelled) setFrequency(saved);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleBack = useCallback(() => {
    router.back();
  }, [router]);

  useAndroidBackHandler(
    useCallback(() => {
      if (sheet) {
        setSheet(null);
        return true;
      }
      if (wiping) return true;
      handleBack();
      return true;
    }, [handleBack, sheet, wiping]),
  );

  const openExternal = (url: string) => {
    Linking.openURL(url).catch(() => {
      setSheet({
        title: 'Couldn’t open that link',
        buttons: [{ label: 'OK' }],
      });
    });
  };

  const handleSound = (enabled: boolean) => {
    setSoundOn(enabled);
    void setSoundEnabled(enabled);
  };

  const saveMix = (update: (current: CardFrequencyStore) => CardFrequencyStore) => {
    setFrequency(current => {
      const next = update(current);
      void saveCardFrequency(next);
      return next;
    });
  };

  const handleGeneralMix = (values: number[]) => {
    saveMix(current => ({
      ...current,
      general_vocab: { CARD_1002: values[0] ?? 0, CARD_1006: values[1] ?? 0 },
    }));
  };

  const handleGenderMix = (values: number[]) => {
    saveMix(current => ({
      ...current,
      gender: { CARD_1001: values[0] ?? 0, CARD_1006: values[1] ?? 0 },
    }));
  };

  const handleResetGeneral = () => {
    saveMix(current => ({
      ...current,
      general_vocab: { ...DEFAULT_GENERAL_MIX },
    }));
  };

  const handleResetGender = () => {
    saveMix(current => ({
      ...current,
      gender: { ...DEFAULT_GENDER_MIX },
    }));
  };

  const handleStartOver = async () => {
    deleteAddedRef.current = false;
    showDeleteRowRef.current = false;
    let showRow = false;
    try {
      const store = await readUserAddedWords();
      showRow = startOverShowsAddedWordsRow({ ok: true, wordCount: store.words.length });
    } catch {
      showRow = startOverShowsAddedWordsRow({ ok: false, wordCount: 0 });
    }
    showDeleteRowRef.current = showRow;
    setSheet({
      title: 'Start Over',
      message: 'This will delete all your lists, progress, and settings. This cannot be undone.',
      checkboxLabel: showRow ? 'Also delete the words I added' : undefined,
      onCheckboxChange: checked => {
        deleteAddedRef.current = checked;
      },
      buttons: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Start Over',
          style: 'destructive',
          onPress: () => {
            void confirmStartOver();
          },
        },
      ],
    });
  };

  const confirmStartOver = async () => {
    if (wiping) return;
    setWiping(true);
    const clearAdded = startOverShouldClearAddedWords(showDeleteRowRef.current, deleteAddedRef.current);
    try {
      await resetApp();
      if (clearAdded) {
        try {
          await clearUserAddedWords();
        } catch (error) {
          console.warn('[settings] could not delete added words', error);
        }
      }
      discardBuildYourOwnDraft();
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'welcome' }],
        }),
      );
    } catch {
      setWiping(false);
      setSheet({
        title: 'Couldn’t start over',
        message: 'Your data is still on this device. Please try again.',
        buttons: [{ label: 'OK' }],
      });
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View pointerEvents="none" style={styles.titleOverlay}>
          <Text style={styles.screenTitle} numberOfLines={1}>Settings</Text>
        </View>
        <View style={styles.headerRow} pointerEvents="box-none">
          <TouchableOpacity
            style={styles.backBtn}
            onPress={handleBack}
            hitSlop={8}
            accessibilityLabel="Back"
            disabled={wiping}
          >
            <Image source={backChevron} style={styles.backIcon} accessibilityIgnoresInvertColors />
          </TouchableOpacity>
          <View style={styles.topBarSpacer} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.card}>
        <View style={[styles.row, styles.rowLast]}>
          <Text style={styles.rowLabel}>Sound Effects</Text>
          <Switch
            value={soundOn}
            onValueChange={handleSound}
            trackColor={{ false: '#E0DCF0', true: '#5E51A4' }}
            thumbColor="#FFFFFF"
            ios_backgroundColor="#E0DCF0"
            accessibilityLabel="Sound Effects"
          />
        </View>
      </View>

      <View style={[styles.card, styles.freqCard]}>
        <Text style={styles.sectionTitle}>Card Frequency</Text>
        <Text style={styles.mixTitle}>General Vocab Mixed</Text>
        <LinkedPercentMix
          rows={[
            { id: 'CARD_1002', label: 'Word Relationships' },
            { id: 'CARD_1006', label: 'Production' },
          ]}
          values={[frequency.general_vocab.CARD_1002, frequency.general_vocab.CARD_1006]}
          onChange={handleGeneralMix}
        />
        <Text style={styles.mixNote}>Pure directions are always Production.</Text>
        <TouchableOpacity
          style={styles.resetBtn}
          onPress={handleResetGeneral}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Reset General Vocab Mixed to Recommended"
        >
          <Text style={styles.resetLabel}>Reset to Recommended</Text>
        </TouchableOpacity>

        <Text style={styles.mixTitle}>Gender Mixed</Text>
        <LinkedPercentMix
          rows={[
            { id: 'CARD_1001', label: 'Gender Matching' },
            { id: 'CARD_1006', label: 'Production' },
          ]}
          values={[frequency.gender.CARD_1001, frequency.gender.CARD_1006]}
          onChange={handleGenderMix}
        />
        <Text style={styles.mixNote}>Pure directions are always Production.</Text>
        <TouchableOpacity
          style={styles.resetBtn}
          onPress={handleResetGender}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Reset Gender Mixed to Recommended"
        >
          <Text style={styles.resetLabel}>Reset to Recommended</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <TouchableOpacity
          style={styles.row}
          onPress={handleStartOver}
          activeOpacity={0.7}
          disabled={wiping}
          accessibilityRole="button"
          accessibilityLabel="Start Over"
        >
          <Text style={styles.destructiveLabel}>Start Over</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => openExternal(PRIVACY_URL)}
          activeOpacity={0.7}
          accessibilityRole="link"
          accessibilityLabel="Privacy Policy"
        >
          <Text style={styles.rowLabel}>Privacy Policy</Text>
          <Image source={rowChevron} style={styles.chevron} accessibilityIgnoresInvertColors />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => openExternal(SUPPORT_MAIL)}
          activeOpacity={0.7}
          accessibilityRole="link"
          accessibilityLabel="Contact Support"
        >
          <Text style={styles.rowLabel}>Contact Support</Text>
          <Image source={rowChevron} style={styles.chevron} accessibilityIgnoresInvertColors />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => openExternal(FEATURE_MAIL)}
          activeOpacity={0.7}
          accessibilityRole="link"
          accessibilityLabel="Request a Feature"
        >
          <Text style={styles.rowLabel}>Request a Feature</Text>
          <Image source={rowChevron} style={styles.chevron} accessibilityIgnoresInvertColors />
        </TouchableOpacity>

        {Platform.OS === 'ios' ? (
          <TouchableOpacity
            style={styles.row}
            onPress={() => openExternal(RATE_URL)}
            activeOpacity={0.7}
            accessibilityRole="link"
            accessibilityLabel="Rate Akuity"
          >
            <Text style={styles.rowLabel}>Rate Akuity</Text>
            <Image source={rowChevron} style={styles.chevron} accessibilityIgnoresInvertColors />
          </TouchableOpacity>
        ) : null}

        <View style={[styles.row, styles.rowLast]}>
          <Text style={styles.rowLabel}>Version</Text>
          <Text style={styles.versionValue}>{APP_VERSION}</Text>
        </View>
      </View>
      </ScrollView>
      {sheet ? <ConfirmSheet {...sheet} onDismiss={() => setSheet(null)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F5FD' },
  topBar: {
    height: 39,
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
  topBarSpacer: { width: 36, height: 36 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 24 },
  screenTitle: {
    textAlign: 'center',
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 24,
    lineHeight: 29,
    color: '#25262B',
    includeFontPadding: false,
  },
  card: {
    marginTop: 20,
    marginHorizontal: 16,
    backgroundColor: '#FEFEFE',
    borderRadius: 15,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  rowLast: { borderBottomWidth: 0 },
  rowLabel: {
    flex: 1,
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#25262B',
  },
  destructiveLabel: {
    flex: 1,
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#F74856',
  },
  versionValue: {
    fontFamily: HomeFonts.interRegular,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(0,0,0,0.6)',
  },
  chevron: {
    width: 14,
    height: 13,
    transform: [{ rotate: '90deg' }],
  },
  freqCard: {
    padding: 16,
    gap: 16,
  },
  sectionTitle: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#25262B',
  },
  mixTitle: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 15,
    lineHeight: 22,
    color: '#25262B',
  },
  mixNote: {
    fontFamily: HomeFonts.interRegular,
    fontWeight: 'normal',
    fontSize: 13.5,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.6)',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepperLabel: {
    flex: 1,
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#25262B',
  },
  stepper: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#5E51A4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: { opacity: 0.4 },
  stepBtnLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 20,
    lineHeight: 24,
    color: '#5E51A4',
  },
  stepValue: {
    minWidth: 52,
    textAlign: 'center',
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#25262B',
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  totalValue: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
  },
  totalValid: { color: '#38A19A' },
  totalInvalid: { color: '#F74856' },
  totalWarning: {
    fontFamily: HomeFonts.interRegular,
    fontWeight: 'normal',
    fontSize: 14,
    lineHeight: 20,
    color: '#F74856',
  },
  resetBtn: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#5E51A4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#5E51A4',
  },
  saveBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#5E51A4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: { backgroundColor: 'rgba(94,81,164,0.4)' },
  saveLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  saveLabelDisabled: { color: '#636265' },
});

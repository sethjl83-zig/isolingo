/**
 * CARD_1006 — Noun / Vocab Production
 * Direction-sensitive translation card. German uses gender tiles; FR/ES uses determiner+noun input.
 */
import React, { useState, useCallback, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Platform,
  PixelRatio,
  Dimensions,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { useSyncExternalStore } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { Colors, GenderColors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import type { Card1006Data } from '@/src/types/cards';
import type { DirectionMode } from '@/src/types/state';
import type { Gender, Language } from '@/src/types/vocab';
import { splitDisplayForm } from '@/src/engines/articleHelper';
import GenderTile from '../ui/GenderTile';
import StudyButton from '../ui/StudyButton';
import CorrectText from '../ui/CorrectText';
import FeedbackNote from '../ui/FeedbackNote';
import ConfirmSheet from '../ui/ConfirmSheet';
import StudyCardLayout, { useStudyKeyboardOpen } from './StudyCardLayout';
import SessionHeader from './SessionHeader';
import { playCorrect, playIncorrect } from '@/src/utils/soundPlayer';
import {
  sharesEnglishPromptWithAnother,
  sharesLemmaWithAnother,
} from '@/src/utils/senseLabelVisibility';
import { hiddenSenseLabelIds, type TopicSenseList } from '@/src/utils/topicSenseLabels';
import { useAppContext } from '@/src/context/AppContext';
import {
  studyChrome,
  actionLabelStyle,
  flipButtonStyle,
  submitButtonStyle,
} from './studyChrome';
import {
  getKeyboardInset,
  subscribeKeyboardInset,
  rememberedKeyboardHeight,
} from '@/src/components/ui/keyboardInsets';
import {
  PROMPT_FONT_SIZE,
  PROMPT_LINE_HEIGHT,
  SENSE_LABEL_GAP_KEYBOARD,
  SENSE_LABEL_GAP_REST,
  SENSE_LABEL_LINE_HEIGHT,
  TILE_HEIGHT,
  germanTileRowMargin,
  resolveProductionFit,
  senseLabelLineHeight,
  tileRadius,
} from './productionFit';
import {
  validateAnswer,
  validateGermanNoun,
  getGermanNounErrorHints,
  getFrenchSpanishGenderHints,
  shouldShowTypoHintForGermanNoun,
  targetToNativeFirstMiss,
} from '@/src/engines/validationEngine';
import {
  SPANISH_STRESSED_A_LINK,
  SPANISH_STRESSED_A_NOTE,
  productionFirstMiss,
  showsSpanishStressedAFirstMiss,
  showsSpanishStressedANote,
  spanishStressedABody,
  spanishStressedATitle,
} from '@/src/engines/spanishStressedANote';

const GENDERS: Gender[] = ['masculine', 'feminine', 'neuter'];

const NON_SENSE_LABELS = new Set([
  'noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'conjunction', 'article',
  'masculine', 'feminine', 'neuter',
]);

function usableSenseLabel(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  if (!trimmed || NON_SENSE_LABELS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

interface Props {
  card: Card1006Data;
  /** Session card id. Changes for every new card, including the same word. */
  cardId: string;
  language: Language;
  onNext: () => void;
  onFlip: () => void;
  onExit: () => void;
  onHome: () => void;
  /** `isFirstAttempt` is true when the user answered correctly on their very first submit. */
  onSubmit: (correct: boolean, isFirstAttempt: boolean) => void;
  direction: DirectionMode;
  onSelectDirection: (mode: DirectionMode) => void;
  showDeckOptions: boolean;
  onOpenDeckOptions: () => void;
  focusRequest?: number;
  /** The one list in this session. Null when the session has more than one list. */
  sessionList?: TopicSenseList | null;
}

type CardState =
  | 'typing'          // user is entering input
  | 'incorrect_1'     // first wrong attempt
  | 'incorrect_final' // second wrong attempt — show answer
  | 'correct'
  | 'flipped';

export default function Card1006({
  card,
  cardId,
  language,
  onNext,
  onFlip,
  onExit,
  onHome,
  onSubmit,
  direction,
  onSelectDirection,
  showDeckOptions,
  onOpenDeckOptions,
  focusRequest,
  sessionList = null,
}: Props) {
  const scheme  = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const { state } = useAppContext();
  const listItems = useMemo(
    () => (state.languagePools[language] ?? []).flatMap(pool => pool.words.map(word => word.item)),
    [state.languagePools, language],
  );
  const hiddenSenseIds = useMemo(
    () => hiddenSenseLabelIds(sessionList),
    [sessionList],
  );

  const [inputText, setInputText] = useState('');
  const [selectedGender, setSelectedGender] = useState<Gender | null>(null);
  const [cardState, setCardState] = useState<CardState>('typing');
  const [alsoCorrect, setAlsoCorrect] = useState<string[]>([]);
  const [showTypoHint, setShowTypoHint] = useState(false);
  const [stressedAOpen, setStressedAOpen] = useState(false);
  const attemptRef = useRef(0);
  const inputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);
  const viewportHeight = useRef(0);
  const essentialBottom = useRef(0);

  useLayoutEffect(() => {
    setInputText('');
    setSelectedGender(null);
    setCardState('typing');
    setAlsoCorrect([]);
    setShowTypoHint(false);
    setStressedAOpen(false);
    attemptRef.current = 0;
    essentialBottom.current = 0;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    inputRef.current?.focus();
  }, [cardId]);

  useEffect(() => {
    if (!focusRequest) return;
    const timer = setTimeout(() => inputRef.current?.focus(), Platform.OS === 'android' ? 300 : 100);
    return () => clearTimeout(timer);
  }, [focusRequest]);

  const isGerman = language === 'de';
  const isNativeToTarget = card.direction === 'native_to_target';
  const isNoun = card.item.partOfSpeech === 'noun';
  const showGenderTiles = isGerman && isNativeToTarget && isNoun;
  const keyboardOpen = useStudyKeyboardOpen(true);
  const windowHeight = useWindowDimensions().height;
  const insets = useSafeAreaInsets();
  const keyboardInset = useSyncExternalStore(subscribeKeyboardInset, getKeyboardInset, getKeyboardInset);
  const fontScale = PixelRatio.getFontScale();
  const fit = resolveProductionFit({
    screenHeight: Dimensions.get('screen').height,
    windowHeight,
    insetTop: insets.top,
    keyboardHeight: keyboardOpen
      ? (keyboardInset.height > 0 ? keyboardInset.height : rememberedKeyboardHeight())
      : 0,
    fontScale,
    hasTiles: showGenderTiles,
  });
  const promptScaleStyle =
    fit.promptScale < 1
      ? {
          fontSize: PROMPT_FONT_SIZE * fit.promptScale,
          lineHeight: PROMPT_LINE_HEIGHT * fit.promptScale,
        }
      : null;
  const answerReveal =
    (cardState === 'incorrect_final' || cardState === 'flipped') && !showGenderTiles;
  const answerRevealRef = useRef(answerReveal);
  answerRevealRef.current = answerReveal;

  const alignEssential = useCallback((animated: boolean) => {
    const viewH = viewportHeight.current;
    const bottom = essentialBottom.current;
    if (viewH <= 0 || bottom <= 0) return;
    const y = Math.max(0, bottom - viewH);
    scrollRef.current?.scrollTo({ y, animated });
  }, []);

  const rememberAnchor = useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    const bottom = y + height;
    const grew = bottom > essentialBottom.current + 1;
    essentialBottom.current = bottom;
    alignEssential(answerRevealRef.current && grew);
  }, [alignEssential]);

  const resolved = cardState !== 'typing' && cardState !== 'incorrect_1';
  const canSubmit = showGenderTiles
    ? inputText.trim().length > 0 && selectedGender !== null
    : inputText.trim().length > 0;

  const correctGender = card.item.gender as Gender | undefined;
  const revealCorrectGenderTile =
    showGenderTiles &&
    !!correctGender &&
    cardState === 'incorrect_final';

  // Colour of the typed noun in the input (German only, after tile selected).
  // Use !resolved so the colour updates in both 'typing' AND 'incorrect_1' states,
  // i.e. any time the user is still allowed to change their tile selection.
  const inputTextColor =
    showGenderTiles && selectedGender && !resolved
      ? GenderColors[selectedGender]
      : 'rgba(0,0,0,0.8)';

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return;

    let result: { correct: boolean; alsoCorrect: string[] };

    if (showGenderTiles) {
      result = validateGermanNoun(
        inputText,
        selectedGender,
        card.canonicalAnswer,
        card.item.gender ?? '',
        card.acceptedAnswers, // alternates from alternateTargetAnswers
      );
    } else {
      result = validateAnswer(
        inputText,
        card.canonicalAnswer,
        card.acceptedAnswers,
        card.direction,
      );
    }

    attemptRef.current += 1;

    if (result.correct) {
      setCardState('correct');
      setAlsoCorrect(result.alsoCorrect);
      setShowTypoHint(false);
      playCorrect();
      onSubmit(true, attemptRef.current === 1);
    } else {
      playIncorrect();
      if (attemptRef.current >= 2) {
        setCardState('incorrect_final');
        setShowTypoHint(false);
        onSubmit(false, false);
      } else {
        const typoHint =
          card.direction === 'target_to_native'
            ? targetToNativeFirstMiss(
                inputText,
                card.item,
                language,
                card.determinerType,
                card.possessivePerson,
                card.canonicalAnswer,
                card.acceptedAnswers,
              ) === 'spelling'
            : showGenderTiles
              ? shouldShowTypoHintForGermanNoun(
                  inputText,
                  selectedGender,
                  card.canonicalAnswer,
                  card.item.gender ?? '',
                  card.acceptedAnswers,
                )
              : productionFirstMiss({
                  language,
                  direction: card.direction,
                  determinerType: card.determinerType,
                  lemma: card.item.lemma,
                  typed: inputText,
                  accepted: [card.canonicalAnswer, ...card.acceptedAnswers],
                }) === 'spelling';
        setShowTypoHint(typoHint);
        setCardState('incorrect_1');
      }
    }
  }, [canSubmit, showGenderTiles, inputText, selectedGender, card, onSubmit]);

  const handleFlip = useCallback(() => {
    setCardState('flipped');
    onFlip();
  }, [onFlip]);

  const handleTryAgain = useCallback(() => {
    setCardState('typing');
  }, []);

  // ── Correct answer display form ──────────────────────────────────────────────
  const correctDisplayNoun = card.item.lemma;
  // Only apply gender colour to the answer when the answer IS a target-language
  // word (native_to_target). In target_to_native the canonical answer is English.
  const correctDisplayGender =
    card.direction === 'native_to_target'
      ? (card.item.gender as Gender | undefined)
      : undefined;

  // ── Prompt colour ─────────────────────────────────────────────────────────────
  // In target_to_native the prompt IS the target-language noun — colour it by gender.
  // In native_to_target the prompt is the English cue — no gender colour.
  const promptColor =
    card.direction === 'target_to_native' &&
    card.item.partOfSpeech === 'noun' &&
    card.item.gender
      ? GenderColors[card.item.gender as Gender]
      : '#000000';

  // ── Split article/noun for FR/ES — only the noun gets the gender colour ────────
  const isFrEs = language === 'fr' || language === 'es';

  const possessivePerson = card.possessivePerson ?? 'first';

  // Prompt split: target_to_native FR/ES noun with determiner
  const promptParts =
    isFrEs &&
    card.direction === 'target_to_native' &&
    isNoun &&
    card.item.gender &&
    card.determinerType
      ? splitDisplayForm(
          language,
          card.item.gender as Gender,
          card.item.lemma,
          card.determinerType,
          possessivePerson,
        )
      : null;

  // Answer reveal split: native_to_target FR/ES noun — canonical answer is "le chien" etc.
  const answerParts =
    isFrEs &&
    card.direction === 'native_to_target' &&
    isNoun &&
    card.item.gender &&
    card.determinerType
      ? splitDisplayForm(
          language,
          card.item.gender as Gender,
          card.item.lemma,
          card.determinerType,
          possessivePerson,
        )
      : null;

  // ── Sense label subtitle (shown beneath prompt when present) ─────────────────
  // English-to-target: the prompt text itself must be shared. Target-to-English:
  // the lemma itself must be shared. A shared English gloss is not enough.
  // The topic hide table applies to both.
  const senseClashes =
    card.direction === 'native_to_target'
      ? sharesEnglishPromptWithAnother(card.item, language, listItems)
      : sharesLemmaWithAnother(card.item, language, listItems);
  const senseLabel =
    senseClashes && !hiddenSenseIds.has(card.item.id)
      ? usableSenseLabel(card.item.senseLabel)
      : null;
  const possessiveFormLabel =
    language === 'fr' &&
    card.direction === 'native_to_target' &&
    card.determinerType === 'possessive'
      ? card.possessivePerson === 'second'
        ? 'informal'
        : card.possessivePerson === 'formal_second'
        ? 'formal'
        : null
      : null;
  const promptSubtitleText =
    senseLabel && possessiveFormLabel
      ? `${senseLabel} · ${possessiveFormLabel}`
      : possessiveFormLabel ?? senseLabel;
  const promptSubtitle = promptSubtitleText ? `(${promptSubtitleText})` : null;

  // ── Feedback text (non-German answer reveal uses plain feedback string) ─────
  let feedbackText = '';
  if (cardState === 'correct') {
    feedbackText = 'Correct!';
  } else if (cardState === 'incorrect_1') {
    feedbackText = showTypoHint
      ? 'Almost! Check your spelling'
      : 'Not quite — try again';
  } else if (cardState === 'incorrect_final' && !showGenderTiles) {
    feedbackText = `Correct Answer: ${card.canonicalAnswer}`;
  } else if (cardState === 'flipped' && !showGenderTiles) {
    feedbackText = 'Answer shown';
  }

  const germanErrorHints =
    showGenderTiles &&
    (cardState === 'incorrect_final' || cardState === 'flipped') &&
    correctGender
      ? getGermanNounErrorHints(
          inputText,
          selectedGender,
          card.canonicalAnswer,
          card.item.gender ?? '',
          card.acceptedAnswers,
        )
      : [];

  const counterpartGenderHint =
    card.direction === 'target_to_native' &&
    cardState !== 'typing' &&
    cardState !== 'correct' &&
    targetToNativeFirstMiss(
      inputText,
      card.item,
      language,
      card.determinerType,
      card.possessivePerson,
      card.canonicalAnswer,
      card.acceptedAnswers,
    ) === 'wrong_gender'
      ? '(wrong gender)'
      : null;

  const articleGenderHints =
    isFrEs &&
    isNativeToTarget &&
    isNoun &&
    (cardState === 'incorrect_final' || cardState === 'flipped') &&
    card.determinerType &&
    card.item.gender
      ? getFrenchSpanishGenderHints(
          inputText,
          language as 'fr' | 'es',
          card.determinerType,
          card.possessivePerson,
          card.item.gender,
          card.item.lemma,
          card.item.alternateTargetAnswers ?? [],
        )
      : [];

  const answerRevealed =
    cardState === 'correct' ||
    cardState === 'incorrect_final' ||
    cardState === 'flipped';
  const stressedAFirstMiss = showsSpanishStressedAFirstMiss({
    language,
    direction: card.direction,
    determinerType: card.determinerType,
    lemma: card.item.lemma,
    typed: inputText,
  });
  const stressedANote =
    (answerRevealed &&
      showsSpanishStressedANote({
        language,
        direction: card.direction,
        determinerType: card.determinerType,
        lemma: card.item.lemma,
      })) ||
    (cardState === 'incorrect_1' && stressedAFirstMiss);

  const feedbackExtra = stressedANote
    ? null
    : cardState === 'correct' && alsoCorrect.length > 0
      ? `Also accepted: ${alsoCorrect.join(', ')}`
      : germanErrorHints.length > 0
        ? germanErrorHints.join(' ')
        : articleGenderHints.length > 0
          ? articleGenderHints.join(' ')
          : counterpartGenderHint;

  const showGermanAnswer =
    (cardState === 'incorrect_final' || cardState === 'flipped') &&
    showGenderTiles &&
    !!correctDisplayGender;

  const feedbackShown = cardState !== 'typing';
  const feedbackMain = (
    <FeedbackNote
      tone={cardState === 'correct' ? 'correct' : 'info'}
      singleLine
      reserveNote
      visible={feedbackShown}
      note={stressedANote ? SPANISH_STRESSED_A_NOTE : feedbackExtra}
      noteLink={stressedANote ? SPANISH_STRESSED_A_LINK : null}
      onNoteLink={stressedANote ? () => setStressedAOpen(true) : undefined}
      style={[studyChrome.feedbackSlot, keyboardOpen && styles.feedbackKeyboard]}
    >
      {cardState === 'correct' ? (
        <CorrectText color="#38A19A" style={styles.correctLabel} />
      ) : showGermanAnswer && correctDisplayGender ? (
        <Text style={styles.noteText} numberOfLines={1}>
          {'Correct Answer: '}
          <Text style={{ color: GenderColors[correctDisplayGender] }}>
            {correctDisplayNoun}
          </Text>
        </Text>
      ) : (
        <Text style={styles.noteText} numberOfLines={1}>{feedbackText}</Text>
      )}
    </FeedbackNote>
  );

  // ── Placeholder text ─────────────────────────────────────────────────────────
  const placeholder =
    isGerman && isNativeToTarget
      ? 'Type the German noun'
      : !isNativeToTarget
      ? 'Type the English translation'
      : 'Type the full phrase';

  return (
    <>
    <StudyCardLayout
      style={{ backgroundColor: palette.background }}
      expectKeyboardOpen
      words={[{ id: card.item.id, lemma: card.item.lemma }]}
      bottomBar={
        <View style={styles.bottomColumn}>
          {feedbackMain}
          <View style={[studyChrome.bottomBar, keyboardOpen && { paddingBottom: fit.actionPad }]}>
          <StudyButton
            label="Flip"
            variant="secondary"
            onPress={handleFlip}
            disabled={resolved}
            style={flipButtonStyle}
            textStyle={actionLabelStyle}
          />

          {cardState === 'typing' && (
            <StudyButton
              label="Submit"
              variant="primary"
              onPress={handleSubmit}
              disabled={!canSubmit}
              style={submitButtonStyle}
              textStyle={actionLabelStyle}
            />
          )}

          {cardState === 'incorrect_1' && (
            <StudyButton
              label="Submit"
              variant="primary"
              onPress={handleSubmit}
              style={submitButtonStyle}
              textStyle={actionLabelStyle}
            />
          )}

          {(cardState === 'correct' ||
            cardState === 'incorrect_final' ||
            cardState === 'flipped') && (
            <StudyButton
              label="Next"
              variant="primary"
              onPress={onNext}
              style={submitButtonStyle}
              textStyle={actionLabelStyle}
            />
          )}
          </View>
        </View>
      }
    >
      <View style={styles.cardColumn}>
      <SessionHeader
        language={language}
        direction={direction}
        onSelectDirection={onSelectDirection}
        onExit={onExit}
        onHome={onHome}
        showDeckOptions={showDeckOptions}
        onOpenDeckOptions={onOpenDeckOptions}
      />
      <ScrollView
        ref={scrollRef}
        style={studyChrome.scroll}
        contentContainerStyle={studyChrome.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        showsVerticalScrollIndicator={false}
        onLayout={event => {
          viewportHeight.current = event.nativeEvent.layout.height;
          alignEssential(false);
        }}
      >
            {/* Prompt */}
            <View style={[styles.promptArea, keyboardOpen && styles.promptAreaKeyboard]}>
              {promptParts ? (
                <Text style={[styles.prompt, promptScaleStyle]}>
                  <Text style={styles.promptArticle}>
                    {promptParts.article}{promptParts.separator}
                  </Text>
                  <Text style={{ color: promptColor }}>
                    {promptParts.noun}
                  </Text>
                </Text>
              ) : (
                <Text style={[styles.prompt, promptScaleStyle, { color: promptColor }]}>{card.prompt}</Text>
              )}
              <View
                style={{
                  height: senseLabelLineHeight(fontScale),
                  marginTop: keyboardOpen ? SENSE_LABEL_GAP_KEYBOARD : SENSE_LABEL_GAP_REST,
                }}
              >
                {promptSubtitle ? (
                  <Text style={styles.senseLabel} numberOfLines={1}>
                    {promptSubtitle}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Input */}
            <TextInput
              ref={inputRef}
              onLayout={!showGenderTiles && !answerReveal ? rememberAnchor : undefined}
              style={[
                styles.input,
                keyboardOpen && styles.inputKeyboard,
                cardState === 'correct' && styles.inputCorrect,
                (cardState === 'incorrect_1' || cardState === 'incorrect_final') &&
                  styles.inputIncorrect,
                { color: inputTextColor },
              ]}
              value={inputText}
              onChangeText={text => {
                if (!resolved) setInputText(text);
              }}
              placeholder={placeholder}
              placeholderTextColor={palette.subtext}
              autoFocus
              keyboardAppearance="light"
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={handleSubmit}
              returnKeyType="done"
              blurOnSubmit={false}
            />

            {/* Gender tiles — German native_to_target only */}
            {showGenderTiles && (
              <View
                style={[
                  styles.tilesRow,
                  germanTileRowMargin(fit.tileGap) != null && {
                    marginBottom: germanTileRowMargin(fit.tileGap),
                  },
                ]}
                onLayout={rememberAnchor}
              >
                {GENDERS.map(g => (
                  <GenderTile
                    key={g}
                    gender={g}
                    selected={selectedGender === g}
                    showCorrect={revealCorrectGenderTile && correctGender === g}
                    onPress={() => {
                      if (!resolved) setSelectedGender(g);
                    }}
                    disabled={resolved}
                    style={
                      fit.tileHeight === TILE_HEIGHT
                        ? undefined
                        : {
                            height: fit.tileHeight,
                            borderRadius: tileRadius(fit.tileHeight, g === 'neuter'),
                          }
                    }
                  />
                ))}
              </View>
            )}

            {/* Correct answer reveal — FR/ES and non-gender cards only */}
            {(cardState === 'incorrect_final' || cardState === 'flipped') &&
              !showGenderTiles && (
              <View
                style={[styles.answerReveal, styles.inputCorrect]}
                onLayout={rememberAnchor}
              >
                {answerParts && correctDisplayGender ? (
                  <Text style={styles.answerText}>
                    <Text style={styles.answerArticle}>
                      {answerParts.article}{answerParts.separator}
                    </Text>
                    <Text style={{ color: GenderColors[correctDisplayGender] }}>
                      {answerParts.noun}
                    </Text>
                  </Text>
                ) : correctDisplayGender ? (
                  <Text style={[styles.answerText, { color: GenderColors[correctDisplayGender] }]}>
                    {card.canonicalAnswer}
                  </Text>
                ) : (
                  <Text style={styles.answerText}>
                    {card.canonicalAnswer}
                  </Text>
                )}
              </View>
            )}

      </ScrollView>
      </View>
    </StudyCardLayout>
    {stressedAOpen ? (
      <ConfirmSheet
        title={spanishStressedATitle(card.item.lemma)}
        message={spanishStressedABody(card.item.lemma)}
        messageAlign="left"
        bodyPaddingHorizontal={12}
        buttons={[{ label: 'Got it' }]}
        onDismiss={() => setStressedAOpen(false)}
      />
    ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  cardColumn: { flex: 1 },
  bottomColumn: { flexDirection: 'column' },
  promptArea: { alignItems: 'center', marginBottom: 12 },
  promptAreaKeyboard: { marginBottom: 4 },
  prompt: {
    fontFamily: HomeFonts.jakartaSemiBold,
    fontWeight: 'normal',
    fontSize: PROMPT_FONT_SIZE,
    lineHeight: PROMPT_LINE_HEIGHT,
    textAlign: 'center',
    color: '#000000',
    ...(Platform.OS === 'android' ? { includeFontPadding: false as const } : null),
  },
  promptArticle: { color: '#000000' },
  senseLabel: {
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 14.5,
    lineHeight: SENSE_LABEL_LINE_HEIGHT,
    textAlign: 'center',
    color: 'rgba(0,0,0,0.8)',
    ...(Platform.OS === 'android' ? { includeFontPadding: false as const } : null),
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DAECDF',
    borderRadius: 12,
    minHeight: 60,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 14.5,
    lineHeight: 24,
    marginBottom: 8,
    ...(Platform.OS === 'android' ? { includeFontPadding: false as const } : null),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  inputKeyboard: { marginBottom: 4 },
  feedbackKeyboard: { marginBottom: 6 },
  inputCorrect: {
    backgroundColor: Platform.OS === 'android' ? '#F5FAFA' : 'rgba(56,161,154,0.05)',
    borderColor: '#38A19A',
    shadowRadius: 12,
  },
  inputIncorrect: {
    backgroundColor: Platform.OS === 'android' ? '#FCEEEE' : 'rgba(217,48,37,0.08)',
    borderColor: '#D93025',
  },
  tilesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 20,
  },
  answerReveal: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DAECDF',
    borderRadius: 12,
    minHeight: 60,
    paddingHorizontal: 15,
    paddingVertical: 12,
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  answerText: {
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 14.5,
    lineHeight: 24,
    color: 'rgba(0,0,0,0.8)',
    ...(Platform.OS === 'android' ? { includeFontPadding: false as const } : null),
  },
  answerArticle: { color: 'rgba(0,0,0,0.8)' },
  correctLabel: {
    fontFamily: HomeFonts.jakartaSemiBold,
    fontWeight: 'normal',
    fontSize: 14.5,
    lineHeight: 18,
    textAlign: 'left',
    includeFontPadding: false,
  },
  noteText: {
    fontFamily: HomeFonts.jakartaMedium,
    fontWeight: 'normal',
    fontSize: 14.5,
    lineHeight: 18,
    color: '#5E51A4',
    includeFontPadding: false,
  },
});

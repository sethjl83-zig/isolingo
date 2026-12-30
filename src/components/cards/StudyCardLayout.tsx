/**
 * Shared study-card shell: KeyboardAvoidingView + action bar + word-management strip.
 *
 * Flip, Submit/Next, and WordMgmtStrip sit inside the KeyboardAvoidingView so
 * they lift together and stay visible above the keyboard. The card body scrolls
 * in the space above them. iOS uses padding. Android pads by the keyboard
 * overlap, because edge-to-edge often leaves the window full height.
 */
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import {
  View,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Dimensions,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WordMgmtStrip from '../ui/WordMgmtStrip';
import { getKeyboardInset, rememberedKeyboardHeight, subscribeKeyboardInset } from '../ui/keyboardInsets';
import { keyboardOverlapInWindow } from '../ui/overlayPlacement';

/**
 * True while the software keyboard is open. Initializes from the current
 * keyboard so a focused field is not missed. A Production card that will
 * focus its field starts open, using the remembered height on the first frame.
 */
export function useStudyKeyboardOpen(expectOpen = false) {
  const [open, setOpen] = useState(() => Keyboard.isVisible() || expectOpen);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return open;
}

export type StudyCardWord = { id: string; lemma: string };

interface Props {
  words: StudyCardWord[];
  bottomBar: React.ReactNode;
  children: React.ReactNode;
  style?: ViewStyle;
  /** Production cards focus on the first frame, before the keyboard reports. */
  expectKeyboardOpen?: boolean;
}

export default function StudyCardLayout({
  words,
  bottomBar,
  children,
  style,
  expectKeyboardOpen = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useStudyKeyboardOpen(expectKeyboardOpen);
  const windowHeight = useWindowDimensions().height;
  const keyboardInset = useSyncExternalStore(subscribeKeyboardInset, getKeyboardInset, getKeyboardInset);
  // iOS reports the keyboard from the top of the screen, while this view
  // starts below the status bar. Android stays at 0.
  const keyboardVerticalOffset = Platform.OS === 'ios' ? insets.top : 0;
  // Android uses edge-to-edge, so the window often does not shrink for the
  // keyboard. KeyboardAvoidingView "height" does not lift the bottom row there.
  // Pad by the part of the keyboard that still covers the window. A resized
  // window already lost that space, so the pad stays 0 and is not applied twice.
  const androidKeyboardPad = Platform.OS === 'android' && keyboardOpen
    ? keyboardOverlapInWindow(
        Dimensions.get('screen').height,
        windowHeight,
        keyboardInset.height > 0 ? keyboardInset.height : rememberedKeyboardHeight(),
      )
    : 0;

  return (
    <View style={[styles.container, style]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={keyboardVerticalOffset}
      >
        <View style={[styles.inner, androidKeyboardPad > 0 ? { paddingBottom: androidKeyboardPad } : null]}>
          {children}
          {bottomBar}
          <WordMgmtStrip words={words} keyboardOpen={keyboardOpen} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  inner: { flex: 1 },
});

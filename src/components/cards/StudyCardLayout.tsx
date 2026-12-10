/**
 * Shared study-card shell: KeyboardAvoidingView + action bar + word-management strip.
 *
 * Flip, Submit/Next, and WordMgmtStrip sit inside the KeyboardAvoidingView so
 * they lift together and stay visible above the keyboard. The card body scrolls
 * in the space above them.
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WordMgmtStrip from '../ui/WordMgmtStrip';

/** True while the software keyboard is open. Initializes from the current keyboard so a focused field is not missed. */
export function useStudyKeyboardOpen() {
  const [open, setOpen] = useState(() => Keyboard.isVisible());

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
}

export default function StudyCardLayout({ words, bottomBar, children, style }: Props) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useStudyKeyboardOpen();
  // iOS reports the keyboard from the top of the screen, while this view
  // starts below the status bar. Android stays at 0.
  const keyboardVerticalOffset = Platform.OS === 'ios' ? insets.top : 0;

  return (
    <View style={[styles.container, style]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={keyboardVerticalOffset}
      >
        <View style={styles.inner}>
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

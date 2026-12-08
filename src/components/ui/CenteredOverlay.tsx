import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  Keyboard,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmationBannerSlot } from './ConfirmationBanner';

const SHEET_MAX_WIDTH = 340;
const EDGE = 16;

type Props = {
  children: React.ReactNode;
  /** Backdrop tap. Omit it and the backdrop does not dismiss. */
  onBackdropPress?: () => void;
  /** Above another overlay. Discard sits on top of Deck Options. */
  zIndex?: number;
  /** A native modal covers the root banner, so the banner is drawn here too. */
  inModal?: boolean;
};

/**
 * Shared frame for every sheet and dialog. The card is centered in the safe
 * area. On iOS, an open keyboard shortens that area. Android already resizes
 * the window, so the keyboard height is not subtracted again. A plain view,
 * never a Modal.
 */
export default function CenteredOverlay({
  children,
  onBackdropPress,
  zIndex = 20,
  inModal = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const scrimRef = useRef<View>(null);
  const [frame, setFrame] = useState({ y: 0, height: windowHeight });
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, event => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const measure = () => {
    scrimRef.current?.measureInWindow((_x, y, _w, height) => {
      const next = { y: Math.round(y), height: Math.round(height) };
      setFrame(current => (current.y === next.y && current.height === next.height ? current : next));
    });
  };

  // A sheet inside a safe area is already below the status bar. A modal
  // starts at the top of the screen, so only the missing inset is added.
  const topInset = Math.max(0, insets.top - frame.y);
  const bottomGap = Math.max(0, windowHeight - frame.y - frame.height);
  const bottomInset = Math.max(0, insets.bottom - bottomGap);
  const keyboardOpen = keyboardHeight > 0;
  const paddingTop = topInset + EDGE;
  const paddingBottom = (Platform.OS === 'ios' && keyboardOpen ? keyboardHeight : bottomInset) + EDGE;
  const available = Math.max(0, frame.height - paddingTop - paddingBottom);
  const sheetWidth = Math.min(SHEET_MAX_WIDTH, windowWidth - EDGE * 2);
  const [contentHeight, setContentHeight] = useState(0);
  const sheetHeight = contentHeight > 0 ? Math.min(contentHeight, available) : undefined;

  return (
    <View
      ref={scrimRef}
      collapsable={false}
      onLayout={measure}
      style={[styles.scrim, { zIndex, elevation: zIndex }]}
      pointerEvents="box-none"
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onBackdropPress} />
      <View
        pointerEvents="box-none"
        style={[styles.center, { paddingTop, paddingBottom }]}
      >
        <ScrollView
          style={[
            styles.sheet,
            { width: sheetWidth, maxHeight: available },
            sheetHeight !== undefined ? { height: sheetHeight } : null,
          ]}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          showsVerticalScrollIndicator={contentHeight > available}
          nestedScrollEnabled
          onContentSizeChange={(_, height) => {
            const next = Math.ceil(height);
            setContentHeight(current => (current === next ? current : next));
          }}
        >
          {children}
        </ScrollView>
      </View>
      {inModal ? <ConfirmationBannerSlot /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    flexGrow: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    overflow: 'hidden',
  },
  content: {
    padding: 20,
    alignItems: 'center',
    gap: 20,
  },
});

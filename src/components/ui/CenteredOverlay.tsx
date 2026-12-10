import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  Dimensions,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmationBannerSlot } from './ConfirmationBanner';
import { getKeyboardInset, subscribeKeyboardInset, syncKeyboardInset } from './keyboardInsets';
import { OVERLAY_EDGE, overlayBand } from './overlayPlacement';

const SHEET_MAX_WIDTH = 340;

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
 * area. On iOS, an open keyboard shortens that area, including when the
 * keyboard was already up before this frame mounted. Android resize shrinks
 * the window; the keyboard is subtracted only for the part that still covers
 * that window. A plain view, never a Modal.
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
  const [contentHeight, setContentHeight] = useState(0);
  const keyboard = useSyncExternalStore(subscribeKeyboardInset, getKeyboardInset, getKeyboardInset);

  useEffect(() => {
    syncKeyboardInset();
  }, []);

  const measure = () => {
    scrimRef.current?.measureInWindow((_x, y, _w, height) => {
      const next = { y: Math.round(y), height: Math.round(height) };
      setFrame(current => (current.y === next.y && current.height === next.height ? current : next));
    });
  };

  // Band is in window coordinates. The scrim may already sit below the status
  // bar, so only the part of the band that falls inside the scrim is padding.
  const screenHeight = Dimensions.get('screen').height;
  const band = overlayBand({
    screenHeight,
    windowHeight,
    insetTop: insets.top,
    insetBottom: insets.bottom,
    keyboardHeight: keyboard.height,
  });
  const paddingTop = Math.max(0, band.top - frame.y);
  const paddingBottom = Math.max(0, frame.y + frame.height - band.bottom);
  const available = Math.max(0, frame.height - paddingTop - paddingBottom);
  const sheetWidth = Math.min(SHEET_MAX_WIDTH, windowWidth - OVERLAY_EDGE * 2);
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

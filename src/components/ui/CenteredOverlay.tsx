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
import { getKeyboardInset, getRestingWindowHeight, noteRestingWindowHeight, subscribeKeyboardInset, syncKeyboardInset } from './keyboardInsets';
import { OVERLAY_EDGE, keepKeyboardPopupTop, overlayBand, overlayFrameForPopup } from './overlayPlacement';

const SHEET_MAX_WIDTH = 340;

type Props = {
  children: React.ReactNode;
  /** Backdrop tap. Omit it and the backdrop does not dismiss. */
  onBackdropPress?: () => void;
  /** Above another overlay. Discard sits on top of Deck Options. */
  zIndex?: number;
  /** A native modal covers the root banner, so the banner is drawn here too. */
  inModal?: boolean;
  /**
   * This popup closes the keyboard. Center it on the full screen from the
   * first frame and ignore the keyboard height.
   */
  closesKeyboard?: boolean;
  /** Stays above the scrolling body. The Got it title uses this. */
  header?: React.ReactNode;
  /** Stays below the scrolling body. The Got it button uses this. */
  footer?: React.ReactNode;
  /** Body inset for one sheet. Other sheets keep the shared 20. */
  bodyPaddingHorizontal?: number;
};

/**
 * Shared frame for every sheet and dialog. The card is centered in the safe
 * area. A sheet that leaves the keyboard open centers above it once, from the
 * keyboard height when it opens, and keeps that top if the keyboard then
 * closes. If the window itself changes size, the card shifts only enough to
 * stay on screen. A sheet that closes the keyboard ignores the keyboard height
 * and centers on the full screen from the first frame. A plain view, never a Modal.
 */
export default function CenteredOverlay({
  children,
  onBackdropPress,
  zIndex = 20,
  inModal = false,
  closesKeyboard = false,
  header,
  footer,
  bodyPaddingHorizontal,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const scrimRef = useRef<View>(null);
  const [frame, setFrame] = useState({ y: 0, height: windowHeight });
  const [contentHeight, setContentHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const [bodyHeight, setBodyHeight] = useState(0);
  const keyboard = useSyncExternalStore(subscribeKeyboardInset, getKeyboardInset, getKeyboardInset);
  const screenHeight = Dimensions.get('screen').height;
  // Captured on the first render. Later keyboard events must not move the card.
  const openedAt = useRef(
    closesKeyboard
      ? null
      : {
          screenHeight,
          windowHeight,
          keyboardHeight: keyboard.height,
        },
  );

  useEffect(() => {
    syncKeyboardInset();
  }, []);

  useEffect(() => {
    if (keyboard.height === 0) noteRestingWindowHeight(windowHeight);
  }, [keyboard.height, windowHeight]);

  const measure = () => {
    scrimRef.current?.measureInWindow((_x, y, _w, height) => {
      const next = { y: Math.round(y), height: Math.round(height) };
      setFrame(current => (current.y === next.y && current.height === next.height ? current : next));
    });
  };

  // Band is in window coordinates. The scrim may already sit below the status
  // bar, so only the part of the band that falls inside the scrim is padding.
  // A popup that closes the keyboard ignores that height and uses the full
  // window, including when Android has not grown the window back yet.
  // A popup that leaves the keyboard open keeps the top from when it opened.
  const layout = overlayFrameForPopup({
    closesKeyboard,
    screenHeight,
    windowHeight,
    restingWindowHeight: getRestingWindowHeight(),
    keyboardHeight: keyboard.height,
    insetTop: insets.top,
    insetBottom: insets.bottom,
    cardHeight: 0,
  });
  const band = overlayBand({
    screenHeight: layout.screenHeight,
    windowHeight: layout.windowHeight,
    insetTop: insets.top,
    insetBottom: insets.bottom,
    keyboardHeight: layout.keyboardHeight,
  });
  const pinned = header != null || footer != null;
  const measuredCard = pinned ? headerHeight + bodyHeight + footerHeight : contentHeight;
  const opened = openedAt.current;
  const frozenTop =
    opened == null
      ? 0
      : keepKeyboardPopupTop({
          openScreenHeight: opened.screenHeight,
          openWindowHeight: opened.windowHeight,
          openKeyboardHeight: opened.keyboardHeight,
          openInsetTop: insets.top,
          openInsetBottom: insets.bottom,
          cardHeight: measuredCard,
          windowHeight,
          insetTop: insets.top,
          insetBottom: insets.bottom,
        });
  const frameY = closesKeyboard ? 0 : frame.y;
  const frameHeight = closesKeyboard ? layout.windowHeight : frame.height;
  const paddingTop = closesKeyboard ? Math.max(0, band.top - frameY) : Math.max(0, frozenTop - frameY);
  const paddingBottom = closesKeyboard ? Math.max(0, frameY + frameHeight - band.bottom) : 0;
  const openBand =
    opened == null
      ? null
      : overlayBand({
          screenHeight: opened.screenHeight,
          windowHeight: opened.windowHeight,
          insetTop: insets.top,
          insetBottom: insets.bottom,
          keyboardHeight: opened.keyboardHeight,
        });
  const openRoom = openBand == null ? 0 : Math.max(0, openBand.bottom - openBand.top);
  const liveRoom = Math.max(0, windowHeight - insets.bottom - OVERLAY_EDGE - frozenTop);
  const available = closesKeyboard
    ? Math.max(0, frameHeight - paddingTop - paddingBottom)
    : Math.max(0, Math.min(openRoom, liveRoom));
  const sheetWidth = Math.min(SHEET_MAX_WIDTH, windowWidth - OVERLAY_EDGE * 2);
  const sheetHeight = contentHeight > 0 ? Math.min(contentHeight, available) : undefined;
  const bodyMax = Math.max(0, available - headerHeight - footerHeight);
  const bodyShown = bodyHeight > 0 ? Math.min(bodyHeight, bodyMax) : undefined;
  const pinnedHeight =
    headerHeight + footerHeight > 0 && bodyShown !== undefined
      ? headerHeight + bodyShown + footerHeight
      : undefined;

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
        style={[
          styles.center,
          closesKeyboard
            ? { position: 'absolute', top: 0, left: 0, right: 0, height: layout.windowHeight }
            : { justifyContent: 'flex-start' },
          { paddingTop, paddingBottom },
        ]}
      >
        {pinned ? (
          <View
            style={[
              styles.sheet,
              { width: sheetWidth, maxHeight: available },
              pinnedHeight !== undefined ? { height: pinnedHeight } : null,
            ]}
          >
            {header ? (
              <View
                style={styles.header}
                onLayout={event => {
                  const next = Math.ceil(event.nativeEvent.layout.height);
                  setHeaderHeight(current => (current === next ? current : next));
                }}
              >
                {header}
              </View>
            ) : null}
            <ScrollView
              style={{
                maxHeight: bodyMax,
                width: '100%',
                flexGrow: 0,
                ...(bodyShown !== undefined ? { height: bodyShown } : null),
              }}
              contentContainerStyle={[
                styles.body,
                bodyPaddingHorizontal != null ? { paddingHorizontal: bodyPaddingHorizontal } : null,
              ]}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              nestedScrollEnabled
              showsVerticalScrollIndicator={bodyHeight > bodyMax}
              onContentSizeChange={(_, height) => {
                const next = Math.ceil(height);
                setBodyHeight(current => (current === next ? current : next));
              }}
            >
              {children}
            </ScrollView>
            {footer ? (
              <View
                style={styles.footer}
                onLayout={event => {
                  const next = Math.ceil(event.nativeEvent.layout.height);
                  setFooterHeight(current => (current === next ? current : next));
                }}
              >
                {footer}
              </View>
            ) : null}
          </View>
        ) : (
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
        )}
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
  header: {
    paddingTop: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  body: {
    paddingTop: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  footer: {
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 20,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
});

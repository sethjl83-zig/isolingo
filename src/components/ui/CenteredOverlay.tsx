import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Animated,
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  Dimensions,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmationBannerSlot } from './ConfirmationBanner';
import { getKeyboardInset, getRestingWindowHeight, keyboardIsUpOrOpening, noteRestingWindowHeight, subscribeKeyboardInset, syncKeyboardInset } from './keyboardInsets';
import {
  OVERLAY_EDGE,
  POPUP_FADE_MS,
  POPUP_KEYBOARD_WAIT_MS,
  clampLockedPopupTop,
  overlayBand,
  overlayFrameForPopup,
  placePopup,
  placesOnFullWindow,
  popupReady,
  type PopupSnapshot,
} from './overlayPlacement';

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

type Lock = {
  top: number;
  cardHeight: number;
  insetTop: number;
  insetBottom: number;
  frameY: number;
  windowHeight: number;
  screenHeight: number;
  keyboardHeight: number;
  fullWindow: boolean;
};

/**
 * Shared frame for every sheet and dialog. The card stays invisible until its
 * size, the safe area, and the keyboard height it needs are known. It then
 * fades in at that position and does not move. A shorter window only shifts
 * it enough to stay on screen. A sheet that leaves the keyboard open uses the
 * keyboard height from when that position was taken. If no keyboard report
 * arrives, that sheet reveals itself on the full window after a short wait.
 * A sheet that closes the keyboard centers on the full screen. While the card
 * is hidden it does not take touches. A plain view, never a Modal.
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
  const hookInsets = useSafeAreaInsets();
  const seeded = initialWindowMetrics?.insets;
  const insetTop = hookInsets.top > 0 ? hookInsets.top : seeded?.top ?? hookInsets.top;
  const insetBottom = hookInsets.bottom > 0 ? hookInsets.bottom : seeded?.bottom ?? hookInsets.bottom;
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const scrimRef = useRef<View>(null);
  const [frameY, setFrameY] = useState(0);
  const [frameKnown, setFrameKnown] = useState(false);
  const [cardHeight, setCardHeight] = useState(0);
  const [cardKnown, setCardKnown] = useState(false);
  const [insetsKnown, setInsetsKnown] = useState(initialWindowMetrics != null);
  const [windowSettled, setWindowSettled] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const pieces = useRef({ header: 0, body: 0, footer: 0, content: 0 });
  const seen = useRef({ header: false, body: false, footer: false, content: false });
  const cardFrame = useRef<number | null>(null);
  const lock = useRef<Lock | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const fadeStarted = useRef(false);
  const keyboard = useSyncExternalStore(subscribeKeyboardInset, getKeyboardInset, getKeyboardInset);
  const keyboardUpOrOpening = keyboardIsUpOrOpening();
  // A closed keyboard with no focused field will not send a report. Treat that
  // as known so the sheet does not wait for the 500 ms fallback.
  const keyboardKnown = keyboard.measured || keyboard.height > 0 || !keyboardUpOrOpening;
  const [keyboardWaitExpired, setKeyboardWaitExpired] = useState(false);
  const screenHeight = Dimensions.get('screen').height;
  const pinned = header != null || footer != null;

  useEffect(() => {
    if (closesKeyboard || keyboardKnown || !keyboardUpOrOpening) return;
    const id = setTimeout(() => setKeyboardWaitExpired(true), POPUP_KEYBOARD_WAIT_MS);
    return () => clearTimeout(id);
  }, [closesKeyboard, keyboardKnown, keyboardUpOrOpening]);

  useEffect(() => {
    syncKeyboardInset();
  }, []);

  useEffect(() => {
    if (keyboard.height === 0) noteRestingWindowHeight(windowHeight);
  }, [keyboard.height, windowHeight]);

  useEffect(() => {
    if (initialWindowMetrics != null) return;
    const id = requestAnimationFrame(() => setInsetsKnown(true));
    return () => cancelAnimationFrame(id);
  }, [hookInsets.top, hookInsets.bottom]);

  useEffect(() => {
    setWindowSettled(false);
    const id = requestAnimationFrame(() => setWindowSettled(true));
    return () => cancelAnimationFrame(id);
  }, [windowHeight]);

  useEffect(() => {
    if (!revealed || fadeStarted.current) return;
    fadeStarted.current = true;
    Animated.timing(opacity, {
      toValue: 1,
      duration: POPUP_FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [opacity, revealed]);

  const reportCard = (total: number, complete: boolean) => {
    if (lock.current || !complete) return;
    const next = Math.ceil(total);
    setCardHeight(current => (current === next ? current : next));
    setCardKnown(false);
    if (cardFrame.current != null) cancelAnimationFrame(cardFrame.current);
    cardFrame.current = requestAnimationFrame(() => {
      if (lock.current) return;
      setCardKnown(true);
    });
  };

  const reportPiece = (key: 'header' | 'body' | 'footer' | 'content', height: number) => {
    if (lock.current) return;
    pieces.current[key] = Math.ceil(height);
    seen.current[key] = true;
    const complete = pinned
      ? (header == null || seen.current.header) &&
        seen.current.body &&
        (footer == null || seen.current.footer)
      : seen.current.content;
    const total = pinned
      ? pieces.current.header + pieces.current.body + pieces.current.footer
      : pieces.current.content;
    reportCard(total, complete);
  };

  const measureFrame = () => {
    scrimRef.current?.measureInWindow((_x, y) => {
      if (lock.current) return;
      const next = Math.round(y);
      setFrameY(current => (current === next ? current : next));
      setFrameKnown(true);
    });
  };

  const snapshot: PopupSnapshot = {
    closesKeyboard,
    screenHeight,
    windowHeight,
    restingWindowHeight: getRestingWindowHeight(),
    keyboardHeight: keyboard.height,
    keyboardKnown,
    keyboardWaitExpired,
    insetTop,
    insetBottom,
    insetsKnown,
    cardHeight,
    cardKnown,
    frameY,
    frameKnown,
    windowSettled,
  };
  const fullWindowNow = placesOnFullWindow(snapshot);
  if (lock.current == null && popupReady(snapshot)) {
    const placed = placePopup(snapshot);
    lock.current = {
      top: placed.top,
      cardHeight: placed.cardHeight,
      insetTop,
      insetBottom,
      frameY: fullWindowNow ? 0 : frameY,
      windowHeight: placed.windowHeight,
      screenHeight,
      keyboardHeight: fullWindowNow ? 0 : keyboard.height,
      fullWindow: fullWindowNow,
    };
  }
  const locked = lock.current;
  const fullWindow = locked?.fullWindow ?? fullWindowNow;
  const placedNow = locked ? null : placePopup(snapshot);
  const displayTop = locked
    ? clampLockedPopupTop({
        top: locked.top,
        cardHeight: locked.cardHeight,
        windowHeight,
        insetTop: locked.insetTop,
        insetBottom: locked.insetBottom,
      })
    : placedNow?.top ?? 0;
  const displayFrameY = locked ? locked.frameY : fullWindow ? 0 : frameY;
  const paddingTop = Math.max(0, displayTop - displayFrameY);
  const layout = overlayFrameForPopup({
    closesKeyboard: fullWindow,
    screenHeight,
    windowHeight,
    restingWindowHeight: getRestingWindowHeight(),
    keyboardHeight: keyboard.height,
    insetTop,
    insetBottom,
    cardHeight: 0,
  });
  const openBand = overlayBand({
    screenHeight: locked ? locked.screenHeight : screenHeight,
    windowHeight: locked ? locked.windowHeight : fullWindow ? layout.windowHeight : windowHeight,
    insetTop: locked ? locked.insetTop : insetTop,
    insetBottom: locked ? locked.insetBottom : insetBottom,
    keyboardHeight: locked ? locked.keyboardHeight : fullWindow ? 0 : snapshot.keyboardHeight,
  });
  // The room is the band from when the position was taken. A later keyboard
  // height does not enlarge it. A shorter live window can only shrink it.
  const openRoom = Math.max(0, openBand.bottom - openBand.top);
  const liveBottom = windowHeight - (locked?.insetBottom ?? insetBottom) - OVERLAY_EDGE;
  const liveRoom = Math.max(0, liveBottom - displayTop);
  const available = Math.max(0, Math.min(openRoom, liveRoom));
  const sheetWidth = Math.min(SHEET_MAX_WIDTH, windowWidth - OVERLAY_EDGE * 2);
  const visibleCard = locked?.cardHeight ?? 0;
  const sheetHeight = locked ? Math.min(visibleCard, available) : undefined;
  const bodyMax = Math.max(0, available - pieces.current.header - pieces.current.footer);
  const targetWindow = locked?.windowHeight ?? layout.windowHeight;

  useEffect(() => {
    if (locked && !revealed) setRevealed(true);
  }, [locked, revealed]);

  return (
    <Animated.View
      ref={scrimRef}
      collapsable={false}
      onLayout={() => {
        if (!frameKnown) setFrameKnown(true);
        measureFrame();
      }}
      pointerEvents={revealed ? 'box-none' : 'none'}
      style={[styles.scrim, { zIndex, elevation: Platform.OS === 'android' ? 0 : zIndex, opacity }]}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onBackdropPress} />
      <View
        pointerEvents="box-none"
        style={[
          styles.center,
          { justifyContent: 'flex-start' },
          fullWindow
            ? { position: 'absolute', top: 0, left: 0, right: 0, height: targetWindow }
            : null,
          { paddingTop },
        ]}
      >
        {pinned ? (
          <View
            style={[
              styles.sheet,
              { width: sheetWidth },
              locked ? { height: sheetHeight, maxHeight: available } : null,
            ]}
          >
            {header ? (
              <View
                style={styles.header}
                onLayout={event => reportPiece('header', event.nativeEvent.layout.height)}
              >
                {header}
              </View>
            ) : null}
            <ScrollView
              style={{
                maxHeight: locked ? bodyMax : undefined,
                width: '100%',
                flexGrow: 0,
              }}
              contentContainerStyle={[
                styles.body,
                bodyPaddingHorizontal != null ? { paddingHorizontal: bodyPaddingHorizontal } : null,
              ]}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              nestedScrollEnabled
              showsVerticalScrollIndicator={locked ? pieces.current.body > bodyMax : false}
              onContentSizeChange={(_, height) => reportPiece('body', height)}
            >
              {children}
            </ScrollView>
            {footer ? (
              <View
                style={styles.footer}
                onLayout={event => reportPiece('footer', event.nativeEvent.layout.height)}
              >
                {footer}
              </View>
            ) : null}
          </View>
        ) : (
          <ScrollView
            style={[
              styles.sheet,
              { width: sheetWidth },
              locked ? { height: sheetHeight, maxHeight: available } : null,
            ]}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bounces={false}
            showsVerticalScrollIndicator={locked ? cardHeight > available : false}
            nestedScrollEnabled
            onContentSizeChange={(_, height) => reportPiece('content', height)}
          >
            {children}
          </ScrollView>
        )}
      </View>
      {inModal ? <ConfirmationBannerSlot /> : null}
    </Animated.View>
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

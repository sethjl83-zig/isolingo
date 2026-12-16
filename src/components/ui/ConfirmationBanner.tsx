import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  AccessibilityInfo,
  useWindowDimensions,
} from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';

export type ConfirmationTone = 'success' | 'info';

type ShowConfirmation = (message: string, tone?: ConfirmationTone) => void;

const ConfirmationContext = createContext<ShowConfirmation>(() => {});

type BannerVisual = {
  item: Item | null;
  opacity: Animated.Value;
  dismiss: () => void;
};

const BannerVisualContext = createContext<BannerVisual | null>(null);

/** Same banner, drawn inside a native modal so it stays above that modal. */
export function ConfirmationBannerSlot() {
  const visual = useContext(BannerVisualContext);
  if (!visual) return null;
  return <Banner item={visual.item} opacity={visual.opacity} onDismiss={visual.dismiss} />;
}

export function useConfirmation(): ShowConfirmation {
  return useContext(ConfirmationContext);
}

type Item = {
  id: number;
  message: string;
  tone: ConfirmationTone;
};

const FADE_MS = 180;
const HOLD_MS = 2500;
/** Below a one-row header and the study header, clear of the status bar. */
const TOP_GAP = 96;

/**
 * One floating confirmation for the whole app. A new message replaces the
 * current one. It does not take space in the screen layout.
 */
export function ConfirmationBannerProvider({ children }: { children: React.ReactNode }) {
  const showRef = useRef<ShowConfirmation>(() => {});
  const [item, setItem] = useState<Item | null>(null);
  const itemId = useRef(0);
  const reduceMotion = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active) reduceMotion.current = value;
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      reduceMotion.current = value;
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const clearTimer = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const hide = useCallback((id: number) => {
    const finish = () => {
      setItem(current => (current && current.id === id ? null : current));
    };
    if (reduceMotion.current) {
      opacity.setValue(0);
      finish();
      return;
    }
    Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) finish();
    });
  }, [opacity]);

  const arm = useCallback((id: number) => {
    clearTimer();
    timer.current = setTimeout(() => hide(id), HOLD_MS);
  }, [hide]);

  const show = useCallback((message: string, tone: ConfirmationTone = 'success') => {
    const id = itemId.current + 1;
    itemId.current = id;
    clearTimer();
    opacity.stopAnimation();
    setItem({ id, message, tone });
    AccessibilityInfo.announceForAccessibility(message);
    if (reduceMotion.current) {
      opacity.setValue(1);
      arm(id);
      return;
    }
    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: FADE_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && itemId.current === id) arm(id);
    });
  }, [arm, opacity]);

  showRef.current = show;

  const showStable = useCallback<ShowConfirmation>((message, tone) => {
    showRef.current(message, tone);
  }, []);

  const dismiss = useCallback(() => {
    clearTimer();
    opacity.stopAnimation();
    hide(itemId.current);
  }, [hide, opacity]);

  const visual = useMemo(
    () => ({ item, opacity, dismiss }),
    [item, opacity, dismiss],
  );

  return (
    <ConfirmationContext.Provider value={showStable}>
      <BannerVisualContext.Provider value={visual}>
        <View style={styles.frame}>
          {children}
          <Banner item={item} opacity={opacity} onDismiss={dismiss} />
        </View>
      </BannerVisualContext.Provider>
    </ConfirmationContext.Provider>
  );
}

function Banner({
  item,
  opacity,
  onDismiss,
}: {
  item: Item | null;
  opacity: Animated.Value;
  onDismiss: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const seededTop = initialWindowMetrics?.insets.top;
  const topInset = useRef<number | null>(seededTop ?? null);
  const [held, setHeld] = useState(topInset.current == null && insets.top === 0 && insets.bottom === 0);
  useEffect(() => {
    if (!held) return;
    if (insets.top > 0 || insets.bottom > 0) {
      topInset.current = insets.top;
      setHeld(false);
      return;
    }
    const id = requestAnimationFrame(() => {
      if (topInset.current == null) topInset.current = insets.top;
      setHeld(false);
    });
    return () => cancelAnimationFrame(id);
  }, [held, insets.top, insets.bottom]);
  if (topInset.current == null && (insets.top > 0 || insets.bottom > 0)) {
    topInset.current = insets.top;
  }
  if (!item) return null;

  const success = item.tone === 'success';
  const placed = !held && topInset.current != null;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { paddingTop: (topInset.current ?? 0) + TOP_GAP }]}
    >
      <Animated.View style={{ opacity: placed ? opacity : 0, maxWidth: width - 32 }}>
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={item.message}
          accessibilityHint="Dismiss"
          accessibilityLiveRegion="polite"
          style={styles.card}
        >
          <MaterialCommunityIcons
            name={success ? 'check-circle' : 'information-outline'}
            size={22}
            color={success ? palette.teal : palette.text}
          />
          <Text style={[styles.message, { color: palette.text }]}>{item.message}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  host: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    zIndex: 80,
    elevation: 80,
    alignItems: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 8,
  },
  message: {
    flexShrink: 1,
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 15,
    lineHeight: 20,
    includeFontPadding: false,
  },
});

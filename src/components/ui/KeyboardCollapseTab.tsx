import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { KeyboardTabKind } from './keyboardTab';

/** Visible tab height. List content adds this much padding so the last row clears the tab. */
export const KEYBOARD_COLLAPSE_TAB_HEIGHT = 28;

const TAB_WIDTH = 56;
/** Extra tap area above the visible face, kept inside this view so the press lands on the tab. */
const TAP_EXTENSION = 16;

type IconName = 'chevron-down' | 'chevron-up';

type ChromeProps = {
  visible: boolean;
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  backgroundColor: string;
  chevronColor: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * The tab hangs off the top-left of `children` (the bottom bar). Showing or
 * hiding fades. A swap of the chevron, while the tab stays visible, does not
 * fade, so the two chevrons never flash past each other.
 */
function TabChrome({
  visible,
  icon,
  accessibilityLabel,
  onPress,
  backgroundColor,
  chevronColor,
  style,
  children,
}: ChromeProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const visibleRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  const drawnIcon = useRef(icon);
  const drawnLabel = useRef(accessibilityLabel);
  const drawnPress = useRef(onPress);
  if (visible) {
    drawnIcon.current = icon;
    drawnLabel.current = accessibilityLabel;
    drawnPress.current = onPress;
  }

  useEffect(() => {
    if (visible) {
      if (visibleRef.current) return;
      visibleRef.current = true;
      setMounted(true);
      const frame = requestAnimationFrame(() => {
        if (!visibleRef.current) return;
        Animated.timing(opacity, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }).start();
      });
      return () => cancelAnimationFrame(frame);
    }
    if (!visibleRef.current) return;
    visibleRef.current = false;
    const anim = Animated.timing(opacity, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished) setMounted(false);
    });
    return () => anim.stop();
  }, [opacity, visible]);

  return (
    <View pointerEvents="box-none" style={mounted ? styles.wrapOpen : undefined}>
      {mounted ? (
        <Animated.View pointerEvents="box-none" style={[styles.slot, { opacity }]}>
          <Pressable
            onPress={() => drawnPress.current()}
            hitSlop={{ top: 0, bottom: 0, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={drawnLabel.current}
            style={styles.press}
          >
            <View style={[styles.face, { backgroundColor }]}>
              <MaterialCommunityIcons name={drawnIcon.current} size={22} color={chevronColor} />
            </View>
          </Pressable>
        </Animated.View>
      ) : null}
      <View style={style}>{children}</View>
    </View>
  );
}

type Shared = {
  backgroundColor: string;
  chevronColor: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

function LegacyCollapseTab(props: Shared) {
  const [visible, setVisible] = useState(false);
  const show = useCallback(() => setVisible(true), []);
  const hide = useCallback(() => setVisible(false), []);

  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', show),
      Keyboard.addListener('keyboardDidHide', hide),
    ];
    if (Platform.OS === 'ios') {
      subs.push(
        Keyboard.addListener('keyboardWillShow', show),
        Keyboard.addListener('keyboardWillHide', hide),
      );
    }
    return () => {
      subs.forEach(sub => sub.remove());
    };
  }, [hide, show]);

  return (
    <TabChrome
      {...props}
      visible={visible}
      icon="chevron-down"
      accessibilityLabel="Hide keyboard"
      onPress={Keyboard.dismiss}
    />
  );
}

type Props = Shared & {
  /**
   * When set, this screen also shows the up-chevron. Omit it and the tab
   * only collapses, which is the behavior on every other screen.
   */
  mode?: KeyboardTabKind;
  onShowKeyboard?: () => void;
};

/**
 * Draws the keyboard tab on the top-left edge of the bottom bar.
 * `mode` comes from the shared keyboard-height store. Without `mode`, the
 * tab still follows show and hide events and only offers the down chevron.
 */
export default function KeyboardCollapseTab({ mode, onShowKeyboard, ...props }: Props) {
  if (mode === undefined) {
    return <LegacyCollapseTab {...props} />;
  }
  const raise = mode === 'raise';
  return (
    <TabChrome
      {...props}
      visible={mode !== 'hidden'}
      icon={raise ? 'chevron-up' : 'chevron-down'}
      accessibilityLabel={raise ? 'Show keyboard' : 'Hide keyboard'}
      onPress={raise ? () => onShowKeyboard?.() : Keyboard.dismiss}
    />
  );
}

const styles = StyleSheet.create({
  wrapOpen: { marginTop: -(KEYBOARD_COLLAPSE_TAB_HEIGHT + TAP_EXTENSION) },
  slot: {
    height: KEYBOARD_COLLAPSE_TAB_HEIGHT + TAP_EXTENSION,
    width: TAB_WIDTH,
    justifyContent: 'flex-end',
  },
  press: {
    flex: 1,
    width: TAB_WIDTH,
    justifyContent: 'flex-end',
  },
  face: {
    height: KEYBOARD_COLLAPSE_TAB_HEIGHT,
    width: TAB_WIDTH,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 0,
    borderColor: '#4A4A4F',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
    shadowOpacity: 0,
  },
});

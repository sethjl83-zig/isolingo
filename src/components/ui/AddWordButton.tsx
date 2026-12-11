import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  PixelRatio,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { HomeFonts } from '@/constants/homeFonts';
import { Colors } from '@/constants/theme';
import {
  ADD_MISSING_WORD_PADDING_H,
  languageToggleRowHeight,
} from './languageToggleMetrics';

interface AddWordButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** Bar: full-width 48-point primary button. Row: same height as the language chips. */
  placement?: 'bar' | 'row';
  style?: StyleProp<ViewStyle>;
}

/**
 * The filled primary add-word button. Bottom bars use the 48-point size.
 * The toggle row uses the same fill, type, and corners, and the same height
 * as the Target/English chips, so the label stays on that row.
 */
export default function AddWordButton({
  label,
  onPress,
  disabled = false,
  accessibilityLabel,
  placement = 'bar',
  style,
}: AddWordButtonProps) {
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const row = placement === 'row';
  const rowHeight = languageToggleRowHeight(PixelRatio.getFontScale());

  return (
    <TouchableOpacity
      style={[
        styles.base,
        row ? styles.row : styles.bar,
        row && { height: rowHeight, paddingHorizontal: ADD_MISSING_WORD_PADDING_H },
        { backgroundColor: palette.buttonPrimary },
        disabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
    >
      <Text
        style={[
          styles.label,
          row ? styles.rowLabel : styles.barLabel,
          { color: palette.buttonPrimaryText },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    alignSelf: 'stretch',
    height: 48,
    minWidth: 0,
    paddingHorizontal: 22,
  },
  row: {
    flexShrink: 0,
    marginLeft: 'auto',
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  barLabel: {
    fontSize: 16,
    lineHeight: 24,
  },
  rowLabel: {
    fontSize: 13,
    lineHeight: 18,
  },
});

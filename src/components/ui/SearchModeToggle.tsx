import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, PixelRatio } from 'react-native';
import { HomeFonts } from '@/constants/homeFonts';
import type { Language } from '@/src/types/vocab';
import {
  getLanguageDisplayName,
  type VocabSearchMode,
} from '@/src/utils/vocabBank';
import {
  fitLanguageToggleChips,
  LANGUAGE_TOGGLE_BORDER_WIDTH,
  LANGUAGE_TOGGLE_CHIP_GAP,
  LANGUAGE_TOGGLE_FONT_SIZE,
  LANGUAGE_TOGGLE_LINE_HEIGHT,
  LANGUAGE_TOGGLE_PADDING_VERTICAL,
  languageToggleRowHeight,
} from './languageToggleMetrics';

interface Props {
  mode: VocabSearchMode;
  onModeChange: (mode: VocabSearchMode) => void;
  language: Language;
  /** Each segment hugs its label so the row can hold Add Missing Word. */
  compact?: boolean;
}

export default function SearchModeToggle({ mode, onModeChange, language, compact }: Props) {
  const languageLabel = getLanguageDisplayName(language);
  const fontScale = PixelRatio.getFontScale();
  const rowHeight = languageToggleRowHeight(fontScale);
  const [slotWidth, setSlotWidth] = useState(0);
  const [labelWidths, setLabelWidths] = useState<Record<string, number>>({});

  const options: { id: VocabSearchMode; label: string }[] = [
    { id: 'target', label: languageLabel },
    { id: 'english', label: 'English' },
  ];
  const fitted = compact
    ? fitLanguageToggleChips(
        slotWidth,
        labelWidths.target ?? 0,
        labelWidths.english ?? 0,
      )
    : { paddingHorizontal: 11, gap: LANGUAGE_TOGGLE_CHIP_GAP, fits: true };

  return (
    <View
      style={[styles.row, compact && styles.rowCompact, { gap: fitted.gap }]}
      onLayout={event => {
        if (!compact) return;
        const next = event.nativeEvent.layout.width;
        setSlotWidth(current => (Math.abs(current - next) < 0.5 ? current : next));
      }}
    >
      {options.map(opt => {
        const active = mode === opt.id;
        return (
          <TouchableOpacity
            key={opt.id}
            style={[
              styles.chip,
              {
                height: rowHeight,
                paddingHorizontal: compact ? fitted.paddingHorizontal : 11,
              },
              active ? styles.chipOn : styles.chipOff,
            ]}
            onPress={() => onModeChange(opt.id)}
            activeOpacity={0.75}
          >
            <Text
              style={[styles.chipText, active ? styles.chipTextOn : styles.chipTextOff]}
              numberOfLines={1}
              onTextLayout={event => {
                if (!compact) return;
                const next = event.nativeEvent.lines[0]?.width ?? 0;
                setLabelWidths(current =>
                  Math.abs((current[opt.id] ?? 0) - next) < 0.5
                    ? current
                    : { ...current, [opt.id]: next },
                );
              }}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  rowCompact: { width: '100%' },
  chip: {
    borderWidth: LANGUAGE_TOGGLE_BORDER_WIDTH,
    borderRadius: 10,
    paddingVertical: LANGUAGE_TOGGLE_PADDING_VERTICAL,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  chipOn: { borderColor: '#38A19A' },
  chipOff: { borderColor: 'rgba(94,81,164,0.2)' },
  chipText: {
    fontFamily: HomeFonts.jakartaMedium,
    fontWeight: 'normal',
    fontSize: LANGUAGE_TOGGLE_FONT_SIZE,
    lineHeight: LANGUAGE_TOGGLE_LINE_HEIGHT,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  chipTextOn: { color: '#38A19A' },
  chipTextOff: { color: 'rgba(0,0,0,0.5)' },
});

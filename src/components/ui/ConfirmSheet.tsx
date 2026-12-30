/**
 * In-app confirm sheet. Same layout as the designer's Set as Default dialog:
 * white rounded card, dimmed scrim, filled primary, outline secondary.
 * An overlay view, not a system alert and not a modal, so it does not resign
 * a focused text field. Tapping the scrim cancels. Android Back cancels.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, BackHandler, Platform } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { HomeFonts } from '@/constants/homeFonts';
import CenteredOverlay from './CenteredOverlay';
import BalancedText from './BalancedText';
import { pushOverlayBack } from './overlayBack';

const checkIcon = require('@/assets/images/lists/check-white.png');

export type ConfirmSheetButton = {
  label: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

export type ConfirmSheetRequest = {
  title: string;
  message?: string;
  buttons: ConfirmSheetButton[];
  /** Shown only when the caller has already decided the row belongs on this sheet. */
  checkboxLabel?: string;
  onCheckboxChange?: (checked: boolean) => void;
};

type Props = ConfirmSheetRequest & {
  onDismiss: () => void;
  /** Body text only. The title stays centered. Other sheets stay centered. */
  messageAlign?: 'center' | 'left';
  /** Body inset only. The title and buttons keep the shared padding. */
  bodyPaddingHorizontal?: number;
  /**
   * Center on the full window without waiting for a keyboard report.
   * Leave this off when the sheet must stay above an open keyboard.
   */
  closesKeyboard?: boolean;
};

export default function ConfirmSheet({
  title,
  message,
  buttons,
  checkboxLabel,
  onCheckboxChange,
  onDismiss,
  messageAlign = 'center',
  bodyPaddingHorizontal,
  closesKeyboard = false,
}: Props) {
  const scheme = useColorScheme() ?? 'light';
  const palette = Colors[scheme];
  const destructiveColor = palette.destructive;
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const dismiss = () => {
      onDismiss();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', dismiss);
    const release = pushOverlayBack(dismiss);
    return () => {
      sub.remove();
      release();
    };
  }, [onDismiss]);

  const ordered = [
    ...buttons.filter(button => button.style !== 'cancel'),
    ...buttons.filter(button => button.style === 'cancel'),
  ];

  return (
    <CenteredOverlay
      onBackdropPress={onDismiss}
      closesKeyboard={closesKeyboard}
      bodyPaddingHorizontal={bodyPaddingHorizontal}
      header={<BalancedText style={[styles.title, Platform.OS === 'android' ? styles.titleAndroid : null]}>{title}</BalancedText>}
      footer={
        <View style={[styles.actions, Platform.OS === 'android' ? styles.actionsAndroid : null]}>
          {ordered.map((button, index) => {
            const cancel = button.style === 'cancel';
            const destructive = button.style === 'destructive';
            return (
              <TouchableOpacity
                key={`${button.label}-${index}`}
                style={[
                  cancel ? styles.outline : styles.filled,
                  !cancel && destructive ? { backgroundColor: destructiveColor } : null,
                ]}
                onPress={() => {
                  const action = button.onPress;
                  onDismiss();
                  action?.();
                }}
                activeOpacity={0.75}
              >
                <Text style={cancel ? styles.outlineLabel : styles.filledLabel}>{button.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      }
    >
      {message ? (
        messageAlign === 'left' ? (
          <Text style={[styles.message, styles.messageLeft]}>{message}</Text>
        ) : (
          <BalancedText style={styles.message}>{message}</BalancedText>
        )
      ) : null}
      {checkboxLabel ? (
        <TouchableOpacity
          style={styles.checkRow}
          onPress={() => {
            const next = !checked;
            setChecked(next);
            onCheckboxChange?.(next);
          }}
          activeOpacity={0.75}
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          accessibilityLabel={checkboxLabel}
        >
          <View
            style={[
              styles.checkbox,
              checked
                ? { borderColor: palette.teal, backgroundColor: palette.teal }
                : { borderColor: 'rgba(0,0,0,0.4)', backgroundColor: 'transparent' },
            ]}
          >
            {checked ? (
              <Image source={checkIcon} style={styles.checkIcon} accessibilityIgnoresInvertColors />
            ) : null}
          </View>
          <BalancedText style={styles.checkLabel}>{checkboxLabel}</BalancedText>
        </TouchableOpacity>
      ) : null}
    </CenteredOverlay>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 22,
    color: '#25262B',
    textAlign: 'center',
  },
  titleAndroid: {
    alignSelf: 'stretch',
    width: '100%',
    includeFontPadding: false,
  },
  message: {
    fontFamily: HomeFonts.interRegular,
    fontWeight: 'normal',
    fontSize: 14.8,
    lineHeight: 20,
    textAlign: 'center',
    alignSelf: 'stretch',
    color: 'rgba(0,0,0,0.6)',
  },
  messageLeft: {
    textAlign: 'left',
  },
  checkRow: {
    marginTop: 14,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkIcon: { width: 13, height: 13 },
  checkLabel: {
    flex: 1,
    fontFamily: HomeFonts.jakartaMedium,
    fontWeight: 'normal',
    fontSize: 14.8,
    lineHeight: 20,
    color: '#25262B',
    textAlign: 'left',
  },
  actions: { gap: 10, alignItems: 'center', alignSelf: 'stretch' },
  actionsAndroid: { paddingBottom: 8 },
  filled: {
    width: 220,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#5E51A4',
  },
  filledLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  outline: {
    width: 220,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#5E51A4',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  outlineLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#5E51A4',
  },
});

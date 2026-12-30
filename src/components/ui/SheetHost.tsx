/**
 * Full-screen host for a sheet that used to sit in a React Native Modal.
 * The sheet itself takes no touches until it has faded in. This host does not
 * either, so a hidden sheet cannot freeze the screen. Android back closes it.
 * iOS has no hardware back; the scrim closes it once the sheet is visible.
 */
import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { pushOverlayBack } from './overlayBack';

type Props = {
  visible: boolean;
  onRequestClose: () => void;
  children: React.ReactNode;
};

export default function SheetHost({ visible, onRequestClose, children }: Props) {
  useEffect(() => {
    if (!visible) return;
    return pushOverlayBack(() => {
      onRequestClose();
      return true;
    });
  }, [visible, onRequestClose]);

  if (!visible) return null;

  return (
    <View style={styles.host} pointerEvents="box-none" collapsable={false}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 30,
    elevation: Platform.OS === 'android' ? 0 : 30,
  },
});

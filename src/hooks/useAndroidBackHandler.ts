import { useCallback } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { overlayBackHandled } from '@/src/components/ui/overlayBack';

/**
 * Intercepts the Android hardware back button while this screen is focused.
 * An open sheet handles it first. The handler should return true to prevent
 * the default stack pop.
 */
export function useAndroidBackHandler(handler: () => boolean) {
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (overlayBackHandled()) return true;
        return handler();
      });
      return () => subscription.remove();
    }, [handler]),
  );
}

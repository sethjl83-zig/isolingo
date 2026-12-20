import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Entypo from '@expo/vector-icons/Entypo';
import * as SplashScreen from 'expo-splash-screen';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Appearance, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SystemUI from 'expo-system-ui';
import { AppProvider } from '@/src/context/AppContext';
import ErrorBoundary from '@/src/components/ErrorBoundary';
import '@/src/diagnostics/installErrorLog';
import { ConfirmationBannerProvider } from '@/src/components/ui/ConfirmationBanner';
import '@/src/components/ui/keyboardInsets';

SplashScreen.preventAutoHideAsync().catch(() => {});
Appearance.setColorScheme('light');
SystemUI.setBackgroundColorAsync('#F7F5FD').catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    ...Ionicons.font,
    ...MaterialIcons.font,
    ...MaterialCommunityIcons.font,
    ...Entypo.font,
  });
  const [fontWaitExpired, setFontWaitExpired] = useState(false);
  const fontsReady = fontsLoaded || !!fontError || fontWaitExpired;

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
      return;
    }
    const timeout = setTimeout(() => {
      setFontWaitExpired(true);
      SplashScreen.hideAsync().catch(() => {});
    }, 3000);
    return () => clearTimeout(timeout);
  }, [fontsLoaded, fontError]);

  if (!fontsReady) {
    return null;
  }

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: '#F7F5FD' }}>
      <ErrorBoundary title="App error">
        <AppProvider>
          <ConfirmationBannerProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F7F5FD' } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="welcome"   options={{ animation: 'none' }} />
            <Stack.Screen name="dashboard" options={{ animation: 'none' }} />
            <Stack.Screen name="my-lists" />
            <Stack.Screen name="add-list" />
            <Stack.Screen name="curated-list" />
            <Stack.Screen name="build-your-own" />
            <Stack.Screen name="select-study-list" />
            <Stack.Screen name="start" />
            <Stack.Screen name="stats" />
            <Stack.Screen name="settings" />
            <Stack.Screen
              name="session"
              options={Platform.OS === 'ios'
                ? { animation: 'simple_push', animationDuration: 350 }
                : undefined}
            />
            <Stack.Screen name="vocab-bank" />
            <Stack.Screen name="add-word" />
            <Stack.Screen name="add-existing-word" />
          </Stack>
          </ConfirmationBannerProvider>
        </AppProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

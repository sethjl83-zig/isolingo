/**
 * One storage key for the last JavaScript error. Nothing else is read or written.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export const LAST_ERROR_KEY = '@akuity_last_error';

export type LastErrorRecord = {
  message: string;
  stack: string;
  timestamp: string;
  version: string;
};

function appVersion(): string {
  const fromConfig = Constants.expoConfig?.version;
  if (typeof fromConfig === 'string' && fromConfig.length > 0) return fromConfig;
  if (typeof Constants.nativeAppVersion === 'string' && Constants.nativeAppVersion.length > 0) {
    return Constants.nativeAppVersion;
  }
  return 'unknown';
}

export async function writeLastError(error: unknown, componentStack?: string | null): Promise<void> {
  try {
    const err = error instanceof Error
      ? error
      : new Error(typeof error === 'string' ? error : 'Unknown error');
    const stack = [err.stack, componentStack]
      .filter((part): part is string => typeof part === 'string' && part.length > 0)
      .join('\n');
    const record: LastErrorRecord = {
      message: err.message || 'Unknown error',
      stack,
      timestamp: new Date().toISOString(),
      version: appVersion(),
    };
    await AsyncStorage.setItem(LAST_ERROR_KEY, JSON.stringify(record));
  } catch {
    // The logger must not throw, and it must not touch any other key.
  }
}

export async function readLastError(): Promise<LastErrorRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_ERROR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastErrorRecord>;
    if (!parsed || typeof parsed.message !== 'string') return null;
    return {
      message: parsed.message,
      stack: typeof parsed.stack === 'string' ? parsed.stack : '',
      timestamp: typeof parsed.timestamp === 'string' ? parsed.timestamp : '',
      version: typeof parsed.version === 'string' ? parsed.version : '',
    };
  } catch {
    return null;
  }
}

export async function clearLastError(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LAST_ERROR_KEY);
  } catch {
    // Leave the key in place if removal fails. The notice stays until it succeeds.
  }
}

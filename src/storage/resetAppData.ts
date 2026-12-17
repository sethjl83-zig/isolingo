/**
 * Removes every persisted Akuity value so the next launch looks like a first run.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearPersistedState } from './persistedState';
import { clearAllListDecks } from './listDecks';
import { clearAllStats } from './statsStorage';
import { clearSoundEnabled } from './soundPref';
import { clearCardFrequency } from './cardFrequency';

const USER_NAME_KEY = '@isolingo/user_name';
const CELEBRATION_PENDING_KEY = '@isolingo/celebration_pending';
const OLD_SAVED_DECKS_KEY = '@isolingo_saved_decks';
const OLD_DECK_SIZE_PREFS_KEY = '@isolingo_deck_size_prefs';

export async function wipeAppData(): Promise<void> {
  await Promise.all([
    clearPersistedState(),
    clearAllListDecks(),
    clearAllStats(),
    clearSoundEnabled(),
    clearCardFrequency(),
    AsyncStorage.multiRemove([
      USER_NAME_KEY,
      CELEBRATION_PENDING_KEY,
      OLD_SAVED_DECKS_KEY,
      OLD_DECK_SIZE_PREFS_KEY,
    ]).catch(() => {}),
  ]);
}

import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  AppState,
  DirectionMode,
  StudyType,
} from '../types/state';
import type { Language } from '../types/vocab';
import type { Pool } from '../types/pool';
import { EMPTY_DEFAULT_POOL_IDS } from '../types/pool';
import {
  EMPTY_DIRECTION_MODES,
  EMPTY_LAST_STUDIED,
  writeDirectionMode,
  writeLastStudiedList,
} from '../utils/competencySettings';
import { defaultAfterDelete, visibleDefaultId, withLanguageDefault } from '../utils/defaultList';
import { getOrInitStats, updateStatsAfterCard } from '../engines/repetitionEngine';
import { loadPersistedState, savePersistedState } from '../storage/persistedState';
import { preloadLanguageStats } from '../storage/statsStorage';
import { wipeAppData } from '../storage/resetAppData';
import { migrateSingleListDecks } from '../storage/listDecks';
import { runIdMigration } from '../storage/idMigration';

type Action =
  | { type: 'HYDRATE'; payload: Partial<AppState> }
  | { type: 'SELECT_LANGUAGE'; language: Language }
  | { type: 'SELECT_STUDY_TYPE'; studyType: StudyType }
  | { type: 'SET_DIRECTION_MODE'; mode: DirectionMode }
  | { type: 'SET_LAST_STUDIED_LIST'; studyType: StudyType; language: Language; poolId: string }
  | { type: 'RECORD_CARD_RESULT'; vocabId: string; correct: boolean }
  | { type: 'INCREMENT_CARD_INDEX' }
  | { type: 'RESET_SESSION' }
  | { type: 'RESET_APP' }
  | { type: 'CREATE_POOL'; pool: Pool }
  | { type: 'UPDATE_POOL'; poolId: string; updates: Partial<Omit<Pool, 'id' | 'language'>> }
  | { type: 'DELETE_POOL'; poolId: string; language: Language }
  | { type: 'SET_DEFAULT_POOL'; studyType: StudyType; language: Language; poolIds: string[] }
  | { type: 'SET_LANGUAGE_DEFAULT'; language: Language; poolId: string | null };

const initialState: AppState = {
  languageSelected: null,
  studyTypeSelected: null,
  directionMode: 'mixed',
  directionModes: { ...EMPTY_DIRECTION_MODES },
  lastStudiedListIds: { ...EMPTY_LAST_STUDIED },
  wordStats: {},
  sessionCardIndex: 0,
  languagePools: {},
  defaultPoolIds: { ...EMPTY_DEFAULT_POOL_IDS },
  defaultPoolIdByLanguage: {},
};

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...action.payload };

    case 'SELECT_LANGUAGE':
      return {
        ...initialState,
        languageSelected: action.language,
        directionMode: state.directionMode,
        directionModes: state.directionModes,
        lastStudiedListIds: state.lastStudiedListIds,
        languagePools: state.languagePools,
        defaultPoolIds: state.defaultPoolIds,
        defaultPoolIdByLanguage: state.defaultPoolIdByLanguage,
      };

    case 'SELECT_STUDY_TYPE':
      return {
        ...state,
        studyTypeSelected: action.studyType,
        wordStats: {},
        sessionCardIndex: 0,
      };

    case 'SET_DIRECTION_MODE': {
      const studyType = state.studyTypeSelected;
      const language = state.languageSelected;
      return {
        ...state,
        directionMode: action.mode,
        directionModes: studyType && language
          ? writeDirectionMode(state.directionModes, studyType, language, action.mode)
          : state.directionModes,
      };
    }

    case 'SET_LAST_STUDIED_LIST':
      return {
        ...state,
        lastStudiedListIds: writeLastStudiedList(
          state.lastStudiedListIds,
          action.studyType,
          action.language,
          action.poolId,
        ),
      };

    case 'RECORD_CARD_RESULT': {
      const existing = getOrInitStats(state.wordStats, action.vocabId);
      const updated = updateStatsAfterCard(existing, action.correct, state.sessionCardIndex);
      return {
        ...state,
        wordStats: { ...state.wordStats, [action.vocabId]: updated },
      };
    }

    case 'INCREMENT_CARD_INDEX':
      return { ...state, sessionCardIndex: state.sessionCardIndex + 1 };

    case 'RESET_SESSION':
      return {
        ...state,
        studyTypeSelected: null,
        sessionCardIndex: 0,
      };

    case 'RESET_APP':
      return {
        ...initialState,
        languagePools: {},
        defaultPoolIds: { ...EMPTY_DEFAULT_POOL_IDS },
      };

    case 'CREATE_POOL': {
      const lang = action.pool.language;
      const existing = state.languagePools[lang] ?? [];
      return {
        ...state,
        languagePools: {
          ...state.languagePools,
          [lang]: [...existing, action.pool],
        },
      };
    }

    case 'UPDATE_POOL': {
      const updated: Partial<Record<Language, Pool[]>> = {};
      for (const [lang, pools] of Object.entries(state.languagePools)) {
        updated[lang as Language] = (pools ?? []).map(p =>
          p.id === action.poolId ? { ...p, ...action.updates } : p,
        );
      }
      return { ...state, languagePools: { ...state.languagePools, ...updated } };
    }

    case 'DELETE_POOL': {
      const existing = state.languagePools[action.language] ?? [];
      return {
        ...state,
        languagePools: {
          ...state.languagePools,
          [action.language]: existing.filter(p => p.id !== action.poolId),
        },
        defaultPoolIdByLanguage: defaultAfterDelete(
          state.defaultPoolIdByLanguage,
          action.language,
          action.poolId,
        ),
      };
    }

    case 'SET_LANGUAGE_DEFAULT':
      return {
        ...state,
        defaultPoolIdByLanguage: withLanguageDefault(
          state.defaultPoolIdByLanguage,
          action.language,
          action.poolId,
        ),
      };

    case 'SET_DEFAULT_POOL':
      return {
        ...state,
        defaultPoolIds: {
          ...state.defaultPoolIds,
          [action.studyType]: {
            ...(state.defaultPoolIds[action.studyType] ?? {}),
            [action.language]: action.poolIds,
          },
        },
      };

    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  isReady: boolean;
  showLanguagePicker: boolean;
  requestLanguageChange: () => void;
  selectLanguage: (language: Language) => void;
  selectStudyType: (studyType: StudyType) => void;
  setDirectionMode: (mode: DirectionMode) => void;
  setLastStudiedList: (studyType: StudyType, language: Language, poolId: string) => void;
  recordCardResult: (vocabId: string, correct: boolean) => void;
  incrementCardIndex: () => void;
  resetSession: () => void;
  /** Clears in-memory state and every persisted value, then resolves. */
  resetApp: () => Promise<void>;
  createPool: (pool: Pool) => void;
  updatePool: (poolId: string, updates: Partial<Omit<Pool, 'id' | 'language'>>) => void;
  deletePool: (poolId: string, language: Language) => void;
  setLanguageDefault: (language: Language, poolId: string | null) => void;
  getLanguagePools: (language: Language) => Pool[];
  /** The default list for this language, or null when it is unset or the list is gone. */
  getLanguageDefault: (language: Language) => Pool | null;
}

const AppContext = createContext<AppContextValue | null>(null);

function toPersistedPayload(state: AppState) {
  if (!state.languageSelected) return null;
  return {
    selectedLanguage: state.languageSelected,
    directionMode: state.directionMode,
    directionModes: state.directionModes,
    lastStudiedListIds: state.lastStudiedListIds,
    onboardingComplete: true as const,
    languagePools: state.languagePools,
    defaultPoolIds: state.defaultPoolIds,
    defaultPoolIdByLanguage: state.defaultPoolIdByLanguage,
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [isReady, setIsReady] = useState(false);
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const hasHydrated = useRef(false);
  const suppressPersist = useRef(false);

  useEffect(() => {
    loadPersistedState().then(async stored => {
      let ready = stored;
      try {
        ready = await runIdMigration(stored);
      } catch {
        ready = stored;
      }
      if (ready) {
        dispatch({
          type: 'HYDRATE',
          payload: {
            languageSelected: ready.selectedLanguage,
            directionMode: ready.directionMode,
            directionModes: ready.directionModes,
            lastStudiedListIds: ready.lastStudiedListIds,
            languagePools: ready.languagePools,
            defaultPoolIds: ready.defaultPoolIds,
            defaultPoolIdByLanguage: ready.defaultPoolIdByLanguage,
          },
        });
        preloadLanguageStats(ready.selectedLanguage);
        try {
          await migrateSingleListDecks(ready.languagePools ?? {});
        } catch {
          // A failed deck copy leaves study able to open.
        }
      }
      hasHydrated.current = true;
      setIsReady(true);
    });
  }, []);

  useEffect(() => {
    if (!isReady) return;
    preloadLanguageStats(state.languageSelected);
  }, [isReady, state.languageSelected]);

  useEffect(() => {
    if (!hasHydrated.current || !isReady || suppressPersist.current) return;
    const payload = toPersistedPayload(state);
    if (payload) savePersistedState(payload);
  }, [
    isReady,
    state.languageSelected,
    state.directionMode,
    state.directionModes,
    state.lastStudiedListIds,
    state.languagePools,
    state.defaultPoolIds,
    state.defaultPoolIdByLanguage,
  ]);

  const requestLanguageChange = useCallback(() => {
    setShowLanguagePicker(true);
  }, []);

  const selectLanguage = useCallback((language: Language) => {
    setShowLanguagePicker(false);
    dispatch({ type: 'SELECT_LANGUAGE', language });
  }, []);

  const selectStudyType = useCallback(
    (studyType: StudyType) => dispatch({ type: 'SELECT_STUDY_TYPE', studyType }),
    [],
  );

  const setDirectionMode = useCallback(
    (mode: DirectionMode) => dispatch({ type: 'SET_DIRECTION_MODE', mode }),
    [],
  );

  const setLastStudiedList = useCallback(
    (studyType: StudyType, language: Language, poolId: string) =>
      dispatch({ type: 'SET_LAST_STUDIED_LIST', studyType, language, poolId }),
    [],
  );

  const recordCardResult = useCallback(
    (vocabId: string, correct: boolean) =>
      dispatch({ type: 'RECORD_CARD_RESULT', vocabId, correct }),
    [],
  );

  const incrementCardIndex = useCallback(
    () => dispatch({ type: 'INCREMENT_CARD_INDEX' }),
    [],
  );

  const resetSession = useCallback(() => dispatch({ type: 'RESET_SESSION' }), []);

  const resetApp = useCallback(async () => {
    suppressPersist.current = true;
    dispatch({ type: 'RESET_APP' });
    try {
      await wipeAppData();
    } finally {
      suppressPersist.current = false;
    }
  }, []);

  const createPool = useCallback(
    (pool: Pool) => dispatch({ type: 'CREATE_POOL', pool }),
    [],
  );

  const updatePool = useCallback(
    (poolId: string, updates: Partial<Omit<Pool, 'id' | 'language'>>) =>
      dispatch({ type: 'UPDATE_POOL', poolId, updates }),
    [],
  );

  const deletePool = useCallback(
    (poolId: string, language: Language) =>
      dispatch({ type: 'DELETE_POOL', poolId, language }),
    [],
  );

  const setLanguageDefault = useCallback(
    (language: Language, poolId: string | null) =>
      dispatch({ type: 'SET_LANGUAGE_DEFAULT', language, poolId }),
    [],
  );

  const getLanguagePools = useCallback(
    (language: Language): Pool[] => state.languagePools[language] ?? [],
    [state.languagePools],
  );

  const getLanguageDefault = useCallback(
    (language: Language): Pool | null => {
      const pools = state.languagePools[language] ?? [];
      const id = visibleDefaultId(
        state.defaultPoolIdByLanguage,
        language,
        new Set(pools.map(pool => pool.id)),
      );
      if (!id) return null;
      return pools.find(pool => pool.id === id) ?? null;
    },
    [state.languagePools, state.defaultPoolIdByLanguage],
  );

  return (
    <AppContext.Provider
      value={{
        state,
        isReady,
        showLanguagePicker,
        requestLanguageChange,
        selectLanguage,
        selectStudyType,
        setDirectionMode,
        setLastStudiedList,
        recordCardResult,
        incrementCardIndex,
        resetSession,
        resetApp,
        createPool,
        updatePool,
        deletePool,
        setLanguageDefault,
        getLanguagePools,
        getLanguageDefault,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}

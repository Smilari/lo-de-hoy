import '../ui/styles.css';
import { render } from 'preact';
import { toLocalDate } from '../domain/date';
import { decodeGoal, type Goal } from '../domain/goal';
import { decodeReview, DEFAULT_REVIEW_DAY, isWeekday, type Review } from '../domain/review';
import { decodeRoutineStep, type RoutineStep } from '../domain/routine';
import { decodeTask, type Task } from '../domain/task';
import { isLocale, resolveLocale, SUPPORTED_LOCALES } from '../i18n';
import { createArtifactDbRepository, type ArtifactDb } from '../storage/artifact-db';
import { createIndexedDbRepository, openDatabase } from '../storage/indexeddb';
import { migrateFromLegacy } from '../storage/legacy-migration';
import { createMemoryRepository } from '../storage/memory';
import {
  createArtifactDictation,
  createWebSpeechDictation,
  webSpeechConstructor,
  type ArtifactDictation,
} from '../platform/dictation';
import { createClaudeFirstSteps, type ArtifactSample } from '../platform/first-steps';
import { createClaudeMilestones } from '../platform/milestones';
import type { Dictation, FirstStepProvider, MilestoneProvider } from '../platform/ports';
import { createSound } from '../platform/sound';
import type { KeyValueStore } from '../storage/ports';
import { App, type Repositories, type Settings, type StorageKind } from '../ui/App';
import { THEMES, type ThemeSetting } from '../ui/shell/SettingsDialog';

/**
 * Composition root: the only place that reads the clock, browser storage and the
 * Claude runtime, and picks the storage adapter for this platform.
 */

declare global {
  interface Window {
    claude?: { use(name: string): Promise<unknown> };
  }
}

interface ArtifactUser {
  id(): Promise<string>;
}

interface ArtifactDownloads {
  save(file: { filename: string; data: string }): Promise<unknown>;
}

type SaveFile = (filename: string, data: string) => Promise<void>;

/** Outside Claude, a plain browser download. */
const browserDownload: SaveFile = (filename, data) => {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
  return Promise.resolve();
};

/** Inside Claude: the artifact's dictation. On the web: the browser's speech recognition. */
async function chooseDictation(): Promise<Dictation | null> {
  if (!window.claude) {
    const Recognition = webSpeechConstructor(window);
    return Recognition ? createWebSpeechDictation(Recognition) : null;
  }
  const d = (await withTimeout(
    window.claude.use('dictation'),
    CLAUDE_TIMEOUT_MS,
  )) as ArtifactDictation | null;
  return d ? createArtifactDictation(d) : null;
}

/**
 * Claude's suggestions exist only inside Claude. Elsewhere first steps use the built-in
 * hints and milestones have no suggestions.
 */
async function chooseSuggestions(): Promise<{
  firstSteps: FirstStepProvider | null;
  milestones: MilestoneProvider | null;
}> {
  const sample = window.claude
    ? ((await withTimeout(window.claude.use('sample'), CLAUDE_TIMEOUT_MS)) as ArtifactSample | null)
    : null;
  return sample
    ? { firstSteps: createClaudeFirstSteps(sample), milestones: createClaudeMilestones(sample) }
    : { firstSteps: null, milestones: null };
}

/** Inside Claude, downloads go through the runtime (the viewer confirms each one). */
async function chooseSaveFile(): Promise<SaveFile | null> {
  if (!window.claude) return browserDownload;
  const downloads = (await withTimeout(
    window.claude.use('downloads'),
    CLAUDE_TIMEOUT_MS,
  )) as ArtifactDownloads | null;
  return downloads
    ? async (filename, data) => {
        await downloads.save({ filename, data });
      }
    : null;
}

/** The Claude runtime can take a long time to answer; past this, use device storage. */
const CLAUDE_TIMEOUT_MS = 10_000;

const SETTINGS_KEY = 'ldh.settings';

/** localStorage, which can be missing or throw in sandboxed frames: values then last for the visit. */
const memoryFallback = new Map<string, unknown>();
const local: KeyValueStore = {
  get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? memoryFallback.get(key) : (JSON.parse(raw) as unknown);
    } catch {
      return memoryFallback.get(key);
    }
  },
  set(key, value) {
    memoryFallback.set(key, value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Kept in memory for this visit.
    }
  },
};
const now = () => new Date();
const newId = () => crypto.randomUUID();
const sound = createSound(window);

function loadSettings(): Settings {
  const fallback: Settings = {
    locale: resolveLocale(navigator.languages),
    theme: 'system',
    reviewDay: DEFAULT_REVIEW_DAY,
    sound: true,
  };
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<
      Record<keyof Settings, unknown>
    > | null;
    const locale =
      typeof raw?.locale === 'string' && isLocale(raw.locale) ? raw.locale : fallback.locale;
    const theme = THEMES.includes(raw?.theme as ThemeSetting)
      ? (raw?.theme as ThemeSetting)
      : 'system';
    const reviewDay = isWeekday(raw?.reviewDay) ? raw.reviewDay : DEFAULT_REVIEW_DAY;
    return {
      locale,
      theme,
      reviewDay,
      sound: raw?.sound !== false,
    };
  } catch {
    return fallback;
  }
}

function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.lang = settings.locale;
  // Our own attribute, so the host's data-theme is left alone and "system" can follow it.
  if (settings.theme === 'system') delete root.dataset.appearance;
  else root.dataset.appearance = settings.theme;
}

function saveSettings(settings: Settings): void {
  applySettings(settings);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be unavailable (private mode, sandboxed frame): settings last for this visit.
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise.catch(() => null),
    new Promise<null>((resolve) =>
      setTimeout(() => {
        resolve(null);
      }, ms),
    ),
  ]);
}

/** Each person's data lives in their private space of the artifact database. */
async function claudeRepositories(
  claude: NonNullable<Window['claude']>,
): Promise<Repositories | null> {
  const found = await withTimeout(
    Promise.all([claude.use('db'), claude.use('user')]).then(async ([db, user]) => {
      if (!db || !user) return null;
      const id = await (user as ArtifactUser).id();
      return /^[\w-]+$/.test(id) ? { db: db as ArtifactDb, id } : null;
    }),
    CLAUDE_TIMEOUT_MS,
  );
  if (!found) return null;
  const base = `data/users/${found.id}`;
  const list = (name: string) => `${base}/lists/${name}`;
  const repos: Repositories = {
    tasks: createArtifactDbRepository(found.db, list('tasks'), decodeTask),
    goals: createArtifactDbRepository(found.db, list('goals'), decodeGoal),
    reviews: createArtifactDbRepository(found.db, list('reviews'), decodeReview),
    routine: createArtifactDbRepository(found.db, list('routine'), decodeRoutineStep),
  };
  // The first time, bring over what the previous Lo de Hoy kept in this artifact.
  await migrateFromLegacy(found.db, list('meta'), repos, toDay, now().toISOString()).catch(
    (error: unknown) => {
      console.warn('Lo de Hoy: could not bring over the previous version’s data', error);
      return null;
    },
  );
  return repos;
}

function toDay(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : toLocalDate(date);
}

/** Inside a Claude artifact: its database. Elsewhere: IndexedDB. Last resort: memory. */
async function chooseStorage(): Promise<{ repos: Repositories; kind: StorageKind }> {
  if (window.claude) {
    const repos = await claudeRepositories(window.claude);
    if (repos) return { repos, kind: 'artifact' };
  }
  try {
    const db = await openDatabase();
    const repos: Repositories = {
      tasks: createIndexedDbRepository<Task>(db, 'tasks'),
      goals: createIndexedDbRepository<Goal>(db, 'goals'),
      reviews: createIndexedDbRepository<Review>(db, 'reviews'),
      routine: createIndexedDbRepository<RoutineStep>(db, 'routine'),
    };
    // Inside Claude this is a fallback: data will not reach other devices.
    return { repos, kind: window.claude ? 'device' : 'browser' };
  } catch {
    return {
      repos: {
        tasks: createMemoryRepository<Task>(),
        goals: createMemoryRepository<Goal>(),
        reviews: createMemoryRepository<Review>(),
        routine: createMemoryRepository<RoutineStep>(),
      },
      kind: 'memory',
    };
  }
}

const root = document.getElementById('app');
if (root) {
  const settings = loadSettings();
  applySettings(settings);
  const current: {
    repos: Repositories | null;
    storage: StorageKind | null;
    saveFile: SaveFile | null;
    dictation: Dictation | null;
    dictationChecked: boolean;
    firstSteps: FirstStepProvider | null;
    milestones: MilestoneProvider | null;
  } = {
    repos: null,
    storage: null,
    saveFile: null,
    dictation: null,
    dictationChecked: false,
    firstSteps: null,
    milestones: null,
  };
  const mount = () => {
    render(
      <App
        repos={current.repos}
        storage={current.storage}
        saveFile={current.saveFile}
        local={local}
        sound={sound}
        dictation={current.dictation}
        dictationExpected={Boolean(window.claude) && current.dictationChecked}
        firstSteps={current.firstSteps}
        milestones={current.milestones}
        locales={SUPPORTED_LOCALES}
        initialSettings={settings}
        onSettingsChange={saveSettings}
        now={now}
        newId={newId}
      />,
      root,
    );
  };
  mount();
  void chooseStorage().then(({ repos, kind }) => {
    current.repos = repos;
    current.storage = kind;
    mount();
  });
  void chooseSuggestions().then(({ firstSteps, milestones }) => {
    current.firstSteps = firstSteps;
    current.milestones = milestones;
    mount();
  });
  void chooseDictation().then((dictation) => {
    current.dictation = dictation;
    current.dictationChecked = true;
    mount();
  });
  void chooseSaveFile().then((saveFile) => {
    current.saveFile = saveFile;
    mount();
  });
}

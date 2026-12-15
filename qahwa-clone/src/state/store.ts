import { useSyncExternalStore } from 'react';
import { FOCUS_REWARD, MENU_BY_ID, XP_PER_LEVEL, type AvatarLook, type MenuItemId } from '../data/catalog';

export interface Todo {
  id: string;
  text: string;
  done: boolean;
}

export interface FocusSession {
  startedAt: number;
  durationMin: number;
  pausedAt: number | null;
  pausedTotalMs: number;
}

export interface Order {
  id: string;
  item: MenuItemId;
  seatId: string | null;
  placedAt: number;
  readyAt: number;
  status: 'preparing' | 'delivering' | 'served';
}

export interface ChatMessage {
  id: string;
  name: string;
  text: string;
  at: number;
  channel: 'cafe' | 'table';
  self?: boolean;
}

export interface AppState {
  profile: { name: string; look: AvatarLook } | null;
  xp: number;
  credits: number;
  completedSessions: number;
  focusedMinutes: number;
  todos: Todo[];
  focus: FocusSession | null;
  orders: Order[];
  chat: ChatMessage[];
  /** Volumes are slider positions 0..1 (see `loudness`). */
  settings: { ambient: boolean; showHints: boolean; tourDone: boolean; showFocusStatus: boolean; musicVolume: number; shareVolume: number };
  /** `freeCam`: the camera roams on its own instead of following the player. */
  ui: { chatOpen: boolean; mapOpen: boolean; focusOpen: boolean; orderOpen: boolean; settingsOpen: boolean; peopleOpen: boolean; freeCam: boolean };
  toast: { id: number; text: string } | null;
}

const STORAGE_KEY = 'qahwa-clone:v1';

const initial: AppState = {
  profile: null,
  xp: 0,
  credits: 0,
  completedSessions: 0,
  focusedMinutes: 0,
  todos: [],
  focus: null,
  orders: [],
  chat: [],
  settings: { ambient: false, showHints: true, tourDone: false, showFocusStatus: true, musicVolume: 0.7, shareVolume: 1 },
  ui: { chatOpen: false, mapOpen: false, focusOpen: false, orderOpen: false, settingsOpen: false, peopleOpen: false, freeCam: false },
  toast: null,
};

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initial;
    const saved = JSON.parse(raw) as Partial<AppState>;
    return { ...initial, ...saved, ui: initial.ui, toast: null, settings: { ...initial.settings, ...saved.settings } };
  } catch {
    return initial;
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();

function persist() {
  const { ui: _ui, toast: _toast, ...rest } = state;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
}

export function getState(): AppState {
  return state;
}

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  persist();
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state));
}

const uid = () => Math.random().toString(36).slice(2, 10);
let toastId = 0;

export const actions = {
  setProfile(name: string, look: AvatarLook) {
    setState({ profile: { name, look } });
  },
  leave() {
    setState({ profile: null, focus: null, orders: [] });
  },
  toggleUi(key: keyof AppState['ui'], value?: boolean) {
    setState((s) => ({ ui: { ...s.ui, [key]: value ?? !s.ui[key] } }));
  },
  setSetting<K extends keyof AppState['settings']>(key: K, value: AppState['settings'][K]) {
    setState((s) => ({ settings: { ...s.settings, [key]: value } }));
  },
  toast(text: string) {
    const id = ++toastId;
    setState({ toast: { id, text } });
    setTimeout(() => {
      if (getState().toast?.id === id) setState({ toast: null });
    }, 3500);
  },

  addTodo(text: string) {
    const t = text.trim();
    if (!t) return;
    setState((s) => ({ todos: [...s.todos, { id: uid(), text: t.slice(0, 160), done: false }] }));
  },
  toggleTodo(id: string) {
    setState((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }));
  },
  removeTodo(id: string) {
    setState((s) => ({ todos: s.todos.filter((t) => t.id !== id) }));
  },

  startFocus(durationMin: number) {
    setState({ focus: { startedAt: Date.now(), durationMin, pausedAt: null, pausedTotalMs: 0 } });
  },
  pauseFocus() {
    const f = state.focus;
    if (!f || f.pausedAt) return;
    setState({ focus: { ...f, pausedAt: Date.now() } });
  },
  resumeFocus() {
    const f = state.focus;
    if (!f || !f.pausedAt) return;
    setState({ focus: { ...f, pausedAt: null, pausedTotalMs: f.pausedTotalMs + (Date.now() - f.pausedAt) } });
  },
  cancelFocus() {
    const f = state.focus;
    if (!f) return;
    // Partial credit for minutes actually focused.
    const mins = Math.floor(focusElapsedMs(f) / 60_000);
    if (mins > 0) actions.reward(mins, 0);
    setState({ focus: null });
  },
  /** Called by the ticker; finishes the session once its time is up. */
  tickFocus() {
    const f = state.focus;
    if (!f || f.pausedAt) return;
    if (focusElapsedMs(f) >= f.durationMin * 60_000) {
      const credits = Math.round((f.durationMin / 25) * FOCUS_REWARD.creditsPer25);
      actions.reward(f.durationMin, credits);
      setState((s) => ({ focus: null, completedSessions: s.completedSessions + 1 }));
      actions.toast(`Session complete! +${credits} credits`);
    }
  },
  reward(minutes: number, credits: number) {
    setState((s) => ({
      xp: s.xp + minutes * FOCUS_REWARD.xpPerMinute,
      credits: s.credits + credits,
      focusedMinutes: s.focusedMinutes + minutes,
    }));
  },

  placeOrder(item: MenuItemId, seatId: string | null): boolean {
    const m = MENU_BY_ID.get(item);
    if (!m || state.credits < m.price) return false;
    const now = Date.now();
    setState((s) => ({
      credits: s.credits - m.price,
      orders: [...s.orders.filter((o) => o.status !== 'served'), { id: uid(), item, seatId, placedAt: now, readyAt: now + m.prepMs, status: 'preparing' }],
    }));
    actions.toast(`The qahwaji is preparing your ${m.name.en.toLowerCase()}.`);
    return true;
  },
  setOrderStatus(id: string, status: Order['status']) {
    setState((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) }));
  },

  say(text: string, channel: ChatMessage['channel']) {
    const t = text.trim();
    if (!t || !state.profile) return;
    setState((s) => ({ chat: [...s.chat.slice(-199), { id: uid(), name: s.profile!.name, text: t.slice(0, 500), at: Date.now(), channel, self: true }] }));
  },
  npcSay(name: string, text: string) {
    setState((s) => ({ chat: [...s.chat.slice(-199), { id: uid(), name, text, at: Date.now(), channel: 'cafe' }] }));
  },
};

export function focusElapsedMs(f: FocusSession, now = Date.now()): number {
  const end = f.pausedAt ?? now;
  return Math.max(0, end - f.startedAt - f.pausedTotalMs);
}

export function levelFromXp(xp: number) {
  return { level: 1 + Math.floor(xp / XP_PER_LEVEL), progress: (xp % XP_PER_LEVEL) / XP_PER_LEVEL };
}

/** Slider position (0..1) to playback gain: squared, so the slider feels even to the ear. */
export const loudness = (slider: number) => Math.min(1, Math.max(0, slider)) ** 2;

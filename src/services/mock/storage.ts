import { buildCompletedWalkthroughState, buildFreshSeedState } from './seed';
import type { AppStateSnapshot } from '../contracts';

const STORAGE_KEY = 'mohalla_fund_demo_state_v2';
const SESSION_KEY = 'mohalla_fund_demo_session_v2';

let memoryFallbackState: AppStateSnapshot | null = null;
let memoryFallbackUserId: string | null = null;
let simulatedFailure = false;
let clockProvider: () => string = () => new Date().toISOString();

function hasStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function setMockClock(fn: () => string): void {
  clockProvider = fn;
}

export function resetMockClock(): void {
  clockProvider = () => new Date().toISOString();
}

export function nowIso(): string {
  return clockProvider();
}

export function setFailureSimulation(enabled: boolean): void {
  simulatedFailure = enabled;
}

export function getFailureSimulation(): boolean {
  return simulatedFailure;
}

export function loadState(): AppStateSnapshot {
  if (hasStorage()) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppStateSnapshot;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.issues)) {
          return parsed;
        }
      }
    } catch {
      // fall through to fresh seed
    }
  }
  if (memoryFallbackState) return memoryFallbackState;
  const fresh = buildFreshSeedState();
  saveState(fresh);
  return fresh;
}

export function saveState(state: AppStateSnapshot): void {
  memoryFallbackState = state;
  if (hasStorage()) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Keep memory state if quota exceeded
    }
  }
}

export function loadSessionUserId(): string | null {
  if (hasStorage()) {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return memoryFallbackUserId;
    }
  }
  return memoryFallbackUserId;
}

export function saveSessionUserId(userId: string | null): void {
  memoryFallbackUserId = userId;
  if (hasStorage()) {
    try {
      if (userId) localStorage.setItem(SESSION_KEY, userId);
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

export function resetDemoState(): AppStateSnapshot {
  const fresh = buildFreshSeedState();
  saveState(fresh);
  saveSessionUserId(null);
  simulatedFailure = false;
  return fresh;
}

export function loadWalkthroughState(): AppStateSnapshot {
  const snapshot = buildCompletedWalkthroughState();
  saveState(snapshot);
  return snapshot;
}

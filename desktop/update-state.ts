export interface FailedUpdateState {
  version: string;
  failedAt: number;
}

export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const UPDATE_FAILURE_COOLDOWN_MS = 30 * 60 * 1000;

export function shouldSkipUpdatePrompt(
  state: FailedUpdateState | null,
  version: string,
  now = Date.now(),
  cooldownMs = UPDATE_FAILURE_COOLDOWN_MS
): boolean {
  if (!state) return false;
  if (!version) return false;
  if (state.version !== version) return false;
  return now - state.failedAt < cooldownMs;
}

export function markUpdateFailed(version: string, failedAt = Date.now()): FailedUpdateState {
  return { version, failedAt };
}

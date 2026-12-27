import type { History, Location } from 'history';

export interface ReturnToLocationState {
  returnTo?: string;
}

const SAFE_INTERNAL_PATH_RE = /^\/(?![/\\])/;

/**
 * Validates that a candidate return path is a same-origin relative path
 * starting with a single slash (rejects `//evil.com` and `/\evil.com`).
 */
export function isSafeInternalPath(candidate: unknown): candidate is string {
  return typeof candidate === 'string' && SAFE_INTERNAL_PATH_RE.test(candidate);
}

/**
 * Resolves a safe internal return path from `location.state.returnTo`,
 * falling back to `fallback` when absent or invalid.
 */
export function getReturnPath(
  location: Pick<Location<ReturnToLocationState | undefined>, 'state'>,
  fallback: string,
): string {
  const returnTo = location.state?.returnTo;
  return isSafeInternalPath(returnTo) ? returnTo : fallback;
}

/**
 * Navigates after saving an edit/create form: replaces history with
 * `location.state.returnTo` when present so Back doesn't loop to the form,
 * otherwise pushes `fallback`.
 */
export function navigateAfterSave(
  history: History,
  location: Pick<Location<ReturnToLocationState | undefined>, 'state'>,
  fallback: string,
): void {
  const returnTo = location.state?.returnTo;
  if (isSafeInternalPath(returnTo)) {
    history.replace(returnTo);
    return;
  }
  history.push(fallback);
}

/**
 * Navigates back to `location.state.returnTo` via `replace` when present, or
 * calls `history.goBack()` for normal navigation.
 */
export function navigateBackOrTo(
  history: History,
  location: Pick<Location<ReturnToLocationState | undefined>, 'state'>,
): void {
  const returnTo = location.state?.returnTo;
  if (isSafeInternalPath(returnTo)) {
    history.replace(returnTo);
    return;
  }
  history.goBack();
}

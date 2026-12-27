import type { History, Location } from 'history';

export interface ReturnToLocationState {
  returnTo?: string;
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
  return typeof returnTo === 'string' && returnTo.startsWith('/')
    ? returnTo
    : fallback;
}

/**
 * Navigates back to `location.state.returnTo` when present, or calls
 * `history.goBack()` for normal navigation.
 */
export function navigateBackOrTo(
  history: History,
  location: Pick<Location<ReturnToLocationState | undefined>, 'state'>,
): void {
  const returnTo = location.state?.returnTo;
  if (typeof returnTo === 'string' && returnTo.startsWith('/')) {
    history.push(returnTo);
    return;
  }
  history.goBack();
}

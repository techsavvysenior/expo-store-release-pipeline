/**
 * Checks for an over-the-air update and applies it on request.
 *
 * The updates API is injected so the flow can be tested without a native
 * module. In the app it is expo-updates.
 */
export interface UpdatesApi {
  isEnabled: boolean;
  checkForUpdateAsync(): Promise<{ isAvailable: boolean }>;
  fetchUpdateAsync(): Promise<{ isNew: boolean }>;
  reloadAsync(): Promise<void>;
}

export type UpdateState =
  | { status: 'disabled' }
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'current' }
  | { status: 'downloading' }
  | { status: 'ready' }
  | { status: 'error'; message: string };

export function initialState(api: UpdatesApi): UpdateState {
  return api.isEnabled ? { status: 'idle' } : { status: 'disabled' };
}

/** Runs check then download, reporting each step. Resolves with the final state. */
export async function checkAndFetch(api: UpdatesApi, report: (s: UpdateState) => void): Promise<UpdateState> {
  if (!api.isEnabled) {
    const s: UpdateState = { status: 'disabled' };
    report(s);
    return s;
  }
  const finish = (s: UpdateState) => {
    report(s);
    return s;
  };
  try {
    report({ status: 'checking' });
    const check = await api.checkForUpdateAsync();
    if (!check.isAvailable) return finish({ status: 'current' });
    report({ status: 'downloading' });
    const fetched = await api.fetchUpdateAsync();
    return finish(fetched.isNew ? { status: 'ready' } : { status: 'current' });
  } catch (error) {
    return finish({
      status: 'error',
      message: error instanceof Error ? error.message : 'Could not reach the update server.',
    });
  }
}

export function statusCopy(state: UpdateState): { title: string; detail: string } {
  switch (state.status) {
    case 'disabled':
      return { title: 'Updates are off', detail: 'Development and web builds do not download updates.' };
    case 'idle':
      return {
        title: 'Over-the-air updates',
        detail: 'Fixes that need no new binary arrive here without a store review.',
      };
    case 'checking':
      return { title: 'Checking…', detail: 'Asking the update server about this channel.' };
    case 'current':
      return { title: 'You are up to date', detail: 'No newer update for this build and channel.' };
    case 'downloading':
      return { title: 'Downloading…', detail: 'The update is small and downloads in the background.' };
    case 'ready':
      return { title: 'Update ready', detail: 'Restart to run it. Nothing is lost.' };
    case 'error':
      return { title: 'Check failed', detail: state.message };
  }
}

import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BuildScreen } from '../App';
import { type BuildSource, buildRows, describeSource, supportLine } from '../buildInfo';
import { checkAndFetch, type UpdatesApi, type UpdateState } from '../updateChecker';

const embedded: BuildSource = {
  version: '1.4.0',
  build: '57',
  channel: 'production',
  runtimeVersion: '7f3c9a1e2b4d6f8091a2b3c4d5e6f708',
  updateId: null,
  isEmbeddedLaunch: true,
  createdAt: null,
  updatesEnabled: true,
};

const fromUpdate: BuildSource = {
  ...embedded,
  updateId: '0193f5c2-7d1e-7a4b-9c3d-2e1f0a9b8c7d',
  isEmbeddedLaunch: false,
  createdAt: new Date(Date.UTC(2026, 11, 16, 18, 30)),
};

function fakeUpdates(overrides: Partial<UpdatesApi> = {}): UpdatesApi {
  return {
    isEnabled: true,
    checkForUpdateAsync: jest.fn().mockResolvedValue({ isAvailable: false }),
    fetchUpdateAsync: jest.fn().mockResolvedValue({ isNew: true }),
    reloadAsync: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('build info', () => {
  it('describes where the running code came from', () => {
    expect(describeSource(embedded)).toBe('Store binary');
    expect(describeSource(fromUpdate, 'en-US', 'UTC')).toBe('Update from Dec 16, 6:30 PM');
    expect(describeSource({ ...embedded, updatesEnabled: false })).toBe('Development build, updates off');
  });

  it('shortens long ids for display', () => {
    const rows = Object.fromEntries(buildRows(fromUpdate, 'en-US', 'UTC').map((r) => [r.label, r.value]));
    expect(rows).toMatchObject({
      Version: '1.4.0',
      Build: '57',
      Channel: 'production',
      Runtime: '7f3c9a1e2b4d',
      'Update ID': '0193f5c2',
    });
  });

  it('gives support one line to paste', () => {
    expect(supportLine(embedded)).toBe('v1.4.0 (57) · production · embedded');
    expect(supportLine(fromUpdate)).toBe('v1.4.0 (57) · production · update 0193f5c2');
  });
});

describe('checkAndFetch', () => {
  async function run(api: UpdatesApi) {
    const states: UpdateState['status'][] = [];
    const final = await checkAndFetch(api, (s) => states.push(s.status));
    return { final, states };
  }

  it('reports up to date when nothing is published', async () => {
    expect(await run(fakeUpdates())).toEqual({ final: { status: 'current' }, states: ['checking', 'current'] });
  });

  it('downloads an available update and waits for a restart', async () => {
    const api = fakeUpdates({ checkForUpdateAsync: jest.fn().mockResolvedValue({ isAvailable: true }) });
    expect(await run(api)).toEqual({ final: { status: 'ready' }, states: ['checking', 'downloading', 'ready'] });
    expect(api.reloadAsync).not.toHaveBeenCalled();
  });

  it('surfaces network errors', async () => {
    const api = fakeUpdates({ checkForUpdateAsync: jest.fn().mockRejectedValue(new Error('Network request failed')) });
    expect((await run(api)).final).toEqual({ status: 'error', message: 'Network request failed' });
  });

  it('does nothing in development builds', async () => {
    const api = fakeUpdates({ isEnabled: false });
    expect((await run(api)).final).toEqual({ status: 'disabled' });
    expect(api.checkForUpdateAsync).not.toHaveBeenCalled();
  });
});

describe('BuildScreen', () => {
  async function renderScreen(source: BuildSource, updates: UpdatesApi) {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <BuildScreen source={source} updates={updates} />
      </SafeAreaProvider>,
    );
  }

  it('shows the version, build and channel', async () => {
    await renderScreen(embedded, fakeUpdates());
    expect(screen.getByRole('header')).toHaveTextContent('1.4.0');
    expect(screen.getByText('build 57')).toBeOnTheScreen();
    expect(screen.getAllByText('Store binary')).toHaveLength(2);
    expect(screen.getByTestId('row-Channel')).toHaveTextContent('production');
  });

  it('marks an OTA update clearly', async () => {
    await renderScreen(fromUpdate, fakeUpdates());
    expect(screen.getByText('OTA update')).toBeOnTheScreen();
  });

  it('checks, downloads and offers a restart', async () => {
    const updates = fakeUpdates({ checkForUpdateAsync: jest.fn().mockResolvedValue({ isAvailable: true }) });
    await renderScreen(embedded, updates);
    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: 'Check for update' }));
    await waitFor(() => expect(screen.getByTestId('update-title')).toHaveTextContent('Update ready'));
    await user.press(screen.getByRole('button', { name: 'Restart now' }));
    expect(updates.reloadAsync).toHaveBeenCalledTimes(1);
  });

  it('hides the button when updates are off', async () => {
    await renderScreen({ ...embedded, updatesEnabled: false }, fakeUpdates({ isEnabled: false }));
    expect(screen.getByTestId('update-title')).toHaveTextContent('Updates are off');
    expect(screen.queryByRole('button')).toBeNull();
  });
});

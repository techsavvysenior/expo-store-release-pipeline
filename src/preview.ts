/**
 * The web build is only a preview of the native screen (used for the README
 * screenshots), so it shows sample data. ?ota=1 previews an OTA launch.
 */
import type { BuildSource } from './buildInfo';
import type { UpdatesApi } from './updateChecker';

export function previewSource(search: string): BuildSource {
  const ota = new URLSearchParams(search).get('ota') === '1';
  return {
    version: '1.4.0',
    build: '57',
    channel: 'production',
    runtimeVersion: '7f3c9a1e2b4d6f8091a2b3c4d5e6f708',
    updateId: ota ? '0193f5c2-7d1e-7a4b-9c3d-2e1f0a9b8c7d' : null,
    isEmbeddedLaunch: !ota,
    createdAt: ota ? new Date(Date.UTC(2026, 11, 16, 18, 30)) : null,
    updatesEnabled: true,
  };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const previewUpdates: UpdatesApi = {
  isEnabled: true,
  checkForUpdateAsync: async () => (await wait(700), { isAvailable: true }),
  fetchUpdateAsync: async () => (await wait(900), { isNew: true }),
  reloadAsync: async () => {
    globalThis.location?.reload();
  },
};

import * as Application from 'expo-application';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { type BuildSource, buildRows, supportLine } from './buildInfo';
import { previewSource, previewUpdates } from './preview';
import { palette, type Palette } from './theme';
import { checkAndFetch, initialState, statusCopy, type UpdatesApi, type UpdateState } from './updateChecker';

export function liveSource(): BuildSource {
  return {
    version: Application.nativeApplicationVersion,
    build: Application.nativeBuildVersion,
    channel: Updates.channel,
    runtimeVersion: Updates.runtimeVersion,
    updateId: Updates.updateId,
    isEmbeddedLaunch: Updates.isEmbeddedLaunch,
    createdAt: Updates.createdAt,
    updatesEnabled: Updates.isEnabled,
  };
}

const liveUpdates: UpdatesApi = {
  isEnabled: Updates.isEnabled,
  checkForUpdateAsync: Updates.checkForUpdateAsync,
  fetchUpdateAsync: Updates.fetchUpdateAsync,
  reloadAsync: () => Updates.reloadAsync(),
};

export function BuildScreen({ source, updates }: { source: BuildSource; updates: UpdatesApi }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = palette[scheme];
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<UpdateState>(() => initialState(updates));
  const s = styles(c);
  const copy = statusCopy(state);
  const busy = state.status === 'checking' || state.status === 'downloading';
  const isUpdate = !source.isEmbeddedLaunch && source.updatesEnabled;

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[s.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }]}
    >
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Text style={s.eyebrow}>SHIPSHAPE</Text>
      <View style={s.versionRow}>
        <Text style={s.version} accessibilityRole="header">
          {source.version ?? 'unknown'}
        </Text>
        <Text style={s.build}>build {source.build ?? '?'}</Text>
      </View>
      <View style={s.pills}>
        <View style={[s.pill, { backgroundColor: c.accentSoft }]}>
          <View style={[s.dot, { backgroundColor: c.accent }]} />
          <Text style={[s.pillText, { color: c.accent }]}>{source.channel ?? 'no channel'}</Text>
        </View>
        <View style={[s.pill, { backgroundColor: isUpdate ? c.warnSoft : c.surfaceMuted }]}>
          <Text style={[s.pillText, { color: isUpdate ? c.warn : c.textMuted }]}>
            {isUpdate ? 'OTA update' : 'Store binary'}
          </Text>
        </View>
      </View>

      <View style={s.card}>
        {buildRows(source).map((row, i, all) => (
          <View key={row.label} style={[s.row, i < all.length - 1 && s.rowBorder]}>
            <Text style={s.rowLabel}>{row.label}</Text>
            <Text style={[s.rowValue, row.mono && s.mono]} numberOfLines={1} testID={`row-${row.label}`}>
              {row.value}
            </Text>
          </View>
        ))}
      </View>

      <View style={s.card} accessibilityLiveRegion="polite">
        <View style={s.statusHead}>
          {busy ? <ActivityIndicator color={c.accent} /> : null}
          <Text style={s.statusTitle} testID="update-title">
            {copy.title}
          </Text>
        </View>
        <Text style={s.statusDetail}>{copy.detail}</Text>
        {state.status === 'ready' ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void updates.reloadAsync()}
            style={({ pressed }) => [s.button, { backgroundColor: pressed ? c.accentPressed : c.accent }]}
          >
            <Text style={s.buttonText}>Restart now</Text>
          </Pressable>
        ) : state.status !== 'disabled' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={() => void checkAndFetch(updates, setState)}
            style={({ pressed }) => [
              s.buttonSecondary,
              pressed && { backgroundColor: c.surfaceMuted },
              busy && { opacity: 0.5 },
            ]}
          >
            <Text style={s.buttonSecondaryText}>Check for update</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={s.support} selectable>
        {supportLine(source)}
      </Text>
    </ScrollView>
  );
}

export default function App() {
  const web = Platform.OS === 'web';
  return (
    <SafeAreaProvider>
      <BuildScreen
        source={web ? previewSource(globalThis.location?.search ?? '') : liveSource()}
        updates={web ? previewUpdates : liveUpdates}
      />
    </SafeAreaProvider>
  );
}

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, SFMono-Regular, Menlo, monospace' });

const styles = (c: Palette) =>
  StyleSheet.create({
    content: { paddingHorizontal: 20, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
    eyebrow: { color: c.textMuted, fontSize: 12, fontWeight: '600', letterSpacing: 1.2 },
    versionRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: -8 },
    version: { color: c.text, fontSize: 48, fontWeight: '700', letterSpacing: -1.2 },
    build: { color: c.textMuted, fontSize: 17 },
    pills: { flexDirection: 'row', gap: 8, marginTop: -4 },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    dot: { width: 7, height: 7, borderRadius: 4 },
    pillText: { fontSize: 13, fontWeight: '600' },
    card: {
      backgroundColor: c.surface,
      borderColor: c.border,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: 16,
      padding: 16,
      gap: 8,
    },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, gap: 16 },
    rowBorder: { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth },
    rowLabel: { color: c.textMuted, fontSize: 15 },
    rowValue: { color: c.text, fontSize: 15, fontWeight: '500', flexShrink: 1, textAlign: 'right' },
    mono: { fontFamily: MONO, fontSize: 13 },
    statusHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    statusTitle: { color: c.text, fontSize: 17, fontWeight: '600' },
    statusDetail: { color: c.textMuted, fontSize: 14, lineHeight: 20 },
    button: { marginTop: 8, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    buttonText: { color: c.onAccent, fontSize: 16, fontWeight: '600' },
    buttonSecondary: {
      marginTop: 8,
      minHeight: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderColor: c.border,
      borderWidth: 1,
    },
    buttonSecondaryText: { color: c.accent, fontSize: 16, fontWeight: '600' },
    support: { color: c.textFaint, fontSize: 12, textAlign: 'center', fontFamily: MONO },
  });

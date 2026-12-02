import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from './icons';
import { colors } from './theme';
import { shared } from './ui';

// Building blocks for the wallet screens: a scrolling page with a back
// link, labelled inputs, status pills and notices.

export function Page({
  eyebrow, title, onBack, backLabel = 'Back', refreshing, onRefresh, children,
}: {
  eyebrow: string; title: string; onBack?: () => void; backLabel?: string;
  refreshing?: boolean; onRefresh?: () => void; children: ReactNode;
}) {
  return (
    <SafeAreaView style={shared.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.blue} /> : undefined}
      >
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} style={styles.back}>
            <Icon name="chevron-left" size={24} />
            <Text style={styles.backText}>{backLabel}</Text>
          </Pressable>
        ) : null}
        <Text style={shared.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={shared.sectionTitle}>{title}</Text>
        {aside}
      </View>
      {children}
    </View>
  );
}

export function Field({ label, hint, error, ...input }: TextInputProps & { label: string; hint?: string; error?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#9AA0A8"
        autoComplete="off"
        autoCorrect={false}
        {...input}
        style={[styles.input, error && styles.inputError, input.style]}
      />
      {hint ? <Text style={[styles.hint, error && styles.hintError]}>{hint}</Text> : null}
    </View>
  );
}

const TONES = {
  good: { bg: '#E8F7D9', fg: '#3F6E10' },
  bad: { bg: '#FDE8E8', fg: '#B42318' },
  wait: { bg: '#E8EFFB', fg: '#1D3F8C' },
} as const;

export function Pill({ text, tone }: { text: string; tone: keyof typeof TONES }) {
  return (
    <View style={[styles.pill, { backgroundColor: TONES[tone].bg }]}>
      <Text style={[styles.pillText, { color: TONES[tone].fg }]}>{text}</Text>
    </View>
  );
}

export function Notice({ text, tone = 'wait' }: { text: string; tone?: keyof typeof TONES }) {
  return (
    <View style={[styles.notice, { backgroundColor: TONES[tone].bg }]}>
      <Text style={[styles.noticeText, { color: TONES[tone].fg }]}>{text}</Text>
    </View>
  );
}

export function Chips<T extends number | string>({
  values, selected, format, onSelect,
}: {
  values: readonly T[]; selected: T | null; format: (v: T) => string; onSelect: (v: T) => void;
}) {
  return (
    <View style={styles.chips}>
      {values.map((v) => (
        <Pressable
          key={String(v)}
          accessibilityRole="button"
          onPress={() => onSelect(v)}
          style={[styles.chip, selected === v && styles.chipOn]}
        >
          <Text style={[styles.chipText, selected === v && styles.chipTextOn]} numberOfLines={1}>{format(v)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const layout = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowMain: { flex: 1, gap: 3 },
  rowTitle: { fontSize: 14, fontWeight: '800', color: colors.blueDark },
  rowMeta: { fontSize: 12, color: colors.muted },
  amountIn: { fontSize: 14, fontWeight: '900', color: colors.success },
  amountOut: { fontSize: 14, fontWeight: '900', color: colors.blueDark },
  empty: { fontSize: 13, color: colors.muted, paddingVertical: 16, textAlign: 'center' },
});

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 40, gap: 10 },
  back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingRight: 10, marginLeft: -6, marginBottom: 4 },
  backText: { color: colors.blue, fontWeight: '800', fontSize: 15 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1, color: colors.blueDark, marginBottom: 8 },
  section: { marginTop: 14, gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '800', color: colors.blueDark },
  input: {
    height: 52, borderRadius: 13, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
    paddingHorizontal: 15, fontSize: 17, color: colors.text,
  },
  inputError: { borderColor: colors.danger },
  hint: { fontSize: 12, lineHeight: 18, color: colors.muted },
  hintError: { color: colors.danger },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 11, fontWeight: '800' },
  notice: { borderRadius: 13, padding: 14 },
  noticeText: { fontSize: 13, lineHeight: 20, fontWeight: '600' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1, height: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  chipOn: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { fontSize: 13, fontWeight: '800', color: colors.blueDark },
  chipTextOn: { color: colors.white },
});

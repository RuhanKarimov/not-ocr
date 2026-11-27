// Ekranlar arasında ortak küçük bileşenler ve stiller (arayüz cilası 9. adımda).
import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

export function Btn(props: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  small?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={props.disabled ? undefined : props.onPress}
      style={({ pressed }) => [
        ui.btn,
        props.primary && ui.btnPrimary,
        props.small && ui.btnSmall,
        (pressed || props.disabled) && { opacity: props.disabled ? 0.4 : 0.7 },
      ]}
    >
      <Text
        style={[
          ui.btnText,
          props.primary && { color: '#fff' },
          props.danger && { color: '#c01c28' },
        ]}
      >
        {props.label}
      </Text>
    </Pressable>
  );
}

export function Chip(props: { label: string; active: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      style={[ui.chip, props.small && ui.chipSmall, props.active && ui.chipActive]}
    >
      <Text style={[ui.chipText, props.active && { color: '#fff' }]}>{props.label}</Text>
    </Pressable>
  );
}

export function Toggle(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={[ui.row, { alignItems: 'center', marginTop: 8 }]}>
      <Switch value={props.value} onValueChange={props.onChange} />
      <Text style={{ flex: 1 }}>{props.label}</Text>
    </View>
  );
}

export const ui = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f5f7' },
  container: { padding: 16, gap: 12, width: '100%', maxWidth: 900, alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '700' },
  subtitle: { color: '#666', marginTop: -8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e3e5e8',
  },
  label: { fontWeight: '600', marginTop: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hint: { color: '#777', fontSize: 12 },
  warn: { color: '#b35c00', fontSize: 12 },
  error: { color: '#c01c28', fontSize: 13 },
  link: { color: '#1a73e8', fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    padding: 8,
    backgroundColor: '#fff',
  },
  btn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#e8eaed' },
  btnPrimary: { backgroundColor: '#1a73e8' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 10 },
  btnText: { fontWeight: '600', color: '#222' },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1a73e8',
  },
  chipActive: { backgroundColor: '#1a73e8' },
  chipSmall: { paddingVertical: 3, paddingHorizontal: 8 },
  chipText: { color: '#1a73e8' },
  readBox: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 6,
    padding: 10,
    backgroundColor: '#fcfcfc',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    padding: 10,
    minHeight: 240,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
    backgroundColor: '#fcfcfc',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
});

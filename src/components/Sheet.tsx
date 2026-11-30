import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/store/store';
import { radius, useTheme } from '@/theme';
import type { IconName } from './ui';

export interface SheetAction {
  label: string;
  icon?: IconName;
  destructive?: boolean;
  onPress: () => void;
}

interface SheetRequest {
  title?: string;
  actions: SheetAction[];
}

const listeners = new Set<(r: SheetRequest) => void>();

/** Меню действий снизу экрана — одинаково на iOS и Android. */
export function showActions(req: SheetRequest): void {
  listeners.forEach((l) => l(req));
}

export function SheetHost() {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const [req, setReq] = useState<SheetRequest | null>(null);

  useEffect(() => {
    const l = (r: SheetRequest) => setReq(r);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  const close = () => setReq(null);

  return (
    <Modal visible={!!req} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={[styles.sheet, { backgroundColor: t.card, marginBottom: Math.max(insets.bottom, 10) }]}>
          <View style={[styles.handle, { backgroundColor: t.border }]} />
          {req?.title ? (
            <Text style={[styles.title, { color: t.sub }]} numberOfLines={2}>
              {req.title}
            </Text>
          ) : null}
          {req?.actions.map((a) => (
            <Pressable
              key={a.label}
              onPress={() => {
                close();
                setTimeout(a.onPress, 50);
              }}
              style={({ pressed }) => [styles.action, { backgroundColor: pressed ? t.cardAlt : 'transparent' }]}
            >
              {a.icon ? (
                <View style={[styles.icon, { backgroundColor: a.destructive ? t.dangerSoft : t.primarySoft }]}>
                  <Ionicons name={a.icon} size={18} color={a.destructive ? t.danger : t.primary} />
                </View>
              ) : null}
              <Text style={[styles.actionText, { color: a.destructive ? t.danger : t.text }]}>{a.label}</Text>
            </Pressable>
          ))}
          <Pressable onPress={close} style={[styles.cancel, { backgroundColor: t.cardAlt }]}>
            <Text style={[styles.actionText, { color: t.text, textAlign: 'center', flex: 1 }]}>{tr('btn.cancel')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(8,8,20,0.42)', justifyContent: 'flex-end' },
  sheet: { marginHorizontal: 10, borderRadius: radius.xl + 4, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10 },
  handle: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 10 },
  title: { fontSize: 14, fontWeight: '600', textAlign: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.md },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 17, fontWeight: '500' },
  cancel: { flexDirection: 'row', paddingVertical: 15, borderRadius: radius.pill, marginTop: 8 },
});

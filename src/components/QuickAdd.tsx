import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { parseQuickAdd } from '@/lib/parse';
import type { DayKey, Priority } from '@/lib/types';
import { addList, addTask } from '@/store/actions';
import { getData, useT } from '@/store/store';
import { PALETTE, radius, useTheme } from '@/theme';
import { Glass, useGlass } from './glass';
import { showToast } from './Toast';

interface Defaults {
  dueDate?: DayKey | null;
  priority?: Priority;
  listId?: string;
}

/** Поле быстрого добавления с разбором естественного языка: «завтра в 15:00 !1 #работа». */
export function QuickAdd({ defaults, placeholder }: { defaults?: Defaults; placeholder?: string }) {
  const t = useTheme();
  const tr = useT();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const glass = useGlass();
  const parsed = useMemo(() => (text.trim() ? parseQuickAdd(text) : null), [text]);

  const submit = () => {
    if (!parsed || !parsed.title) return;
    let listId = defaults?.listId ?? 'inbox';
    if (parsed.listName) {
      const name = parsed.listName.toLowerCase();
      const found = getData().lists.find((l) => l.name.toLowerCase().startsWith(name));
      if (found) listId = found.id;
      else {
        const title = parsed.listName.charAt(0).toUpperCase() + parsed.listName.slice(1);
        const color = PALETTE[getData().lists.length % PALETTE.length];
        listId = addList({ name: title, icon: 'folder', color });
        showToast(tr('toast.listCreated', { name: title }), 'folder');
      }
    }
    addTask({
      title: parsed.title,
      dueDate: parsed.dueDate ?? defaults?.dueDate ?? null,
      dueTime: parsed.dueTime,
      priority: parsed.priority ?? defaults?.priority ?? 4,
      repeat: parsed.repeat ?? 'none',
      listId,
    });
    setText('');
  };

  return (
    <Glass style={[styles.wrap, !glass && { borderColor: focused ? t.primary : t.border, borderWidth: focused ? 1.5 : StyleSheet.hairlineWidth }]}>
      <View style={styles.row}>
        <View style={[styles.plus, { backgroundColor: t.primary }]}>
          <Ionicons name="add" size={20} color="#fff" />
        </View>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder ?? tr('quick.placeholder')}
          placeholderTextColor={t.faint}
          style={[styles.input, { color: t.text }]}
          onSubmitEditing={submit}
          submitBehavior="submit"
          returnKeyType="done"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {text.trim() ? (
          <Pressable onPress={submit} hitSlop={8} accessibilityLabel={tr('quick.add')}>
            <Ionicons name="arrow-up-circle" size={32} color={t.primary} />
          </Pressable>
        ) : null}
      </View>
      {parsed && parsed.chips.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="always">
          {parsed.chips.map((c) => (
            <View key={c.icon} style={[styles.chip, { backgroundColor: t.primarySoft }]}>
              <MaterialCommunityIcons name={c.icon} size={14} color={t.primary} />
              <Text style={[styles.chipText, { color: t.primary }]}>{c.label}</Text>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </Glass>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, paddingLeft: 8, paddingRight: 10, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  plus: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontSize: 16, fontWeight: '500', paddingVertical: 10 },
  chips: { gap: 6, paddingBottom: 6, paddingLeft: 44 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '600' },
});

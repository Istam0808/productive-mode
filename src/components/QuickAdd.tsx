import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { parseQuickAdd } from '@/lib/parse';
import type { DayKey, Priority } from '@/lib/types';
import { addList, addTask } from '@/store/actions';
import { getData } from '@/store/store';
import { PALETTE, useTheme } from '@/theme';
import { showToast } from './Toast';

interface Defaults {
  dueDate?: DayKey | null;
  priority?: Priority;
  listId?: string;
}

/** Поле быстрого добавления с разбором естественного языка: «завтра в 15:00 !1 #работа». */
export function QuickAdd({ defaults, placeholder = 'Новая задача… «завтра в 10 !1»' }: { defaults?: Defaults; placeholder?: string }) {
  const t = useTheme();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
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
        listId = addList({ name: title, emoji: '📁', color: PALETTE[getData().lists.length % PALETTE.length] });
        showToast(`Создан список «${title}»`, '📁');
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
    <View style={[styles.wrap, { backgroundColor: t.card, borderColor: focused ? t.primary : t.border }]}>
      <View style={styles.row}>
        <Ionicons name="add-circle" size={26} color={t.primary} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={t.faint}
          style={[styles.input, { color: t.text }]}
          onSubmitEditing={submit}
          submitBehavior="submit"
          returnKeyType="done"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {text.trim() ? (
          <Pressable onPress={submit} hitSlop={8} accessibilityLabel="Добавить задачу">
            <Ionicons name="arrow-up-circle" size={30} color={t.primary} />
          </Pressable>
        ) : null}
      </View>
      {parsed && parsed.chips.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="always">
          {parsed.chips.map((c) => (
            <View key={c} style={[styles.chip, { backgroundColor: t.primarySoft }]}>
              <Text style={[styles.chipText, { color: t.primary }]}>{c}</Text>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chips: { gap: 6, paddingBottom: 6, paddingLeft: 34 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '600' },
});

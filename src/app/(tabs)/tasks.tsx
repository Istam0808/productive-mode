import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuickAdd } from '@/components/QuickAdd';
import { showActions } from '@/components/Sheet';
import { Checkbox, TaskRow } from '@/components/TaskRow';
import { Button, Chip, EmptyState, IconButton, SectionHeader } from '@/components/ui';
import { addDays, dayKey, formatDayLabel } from '@/lib/dates';
import { sortTasks } from '@/lib/logic';
import type { Task, TaskList } from '@/lib/types';
import { addList, deleteList, deleteTask, toggleTask, updateList, updateTask } from '@/store/actions';
import { useData } from '@/store/store';
import { PALETTE, priorityColor, QUADRANTS, useTheme } from '@/theme';

type Filter = 'all' | 'upcoming' | 'nodate' | 'done' | string;

export default function TasksScreen() {
  const t = useTheme();
  const d = useData();
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<'list' | 'matrix'>('list');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [editingList, setEditingList] = useState<TaskList | 'new' | null>(null);
  const today = dayKey();

  const lists = useMemo(() => Object.fromEntries(d.lists.map((l) => [l.id, l])), [d.lists]);
  const listFilter = filter.startsWith('list:') ? filter.slice(5) : null;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let arr = d.tasks.filter((x) => !q || x.title.toLowerCase().includes(q) || x.notes.toLowerCase().includes(q));
    if (filter === 'done') return arr.filter((x) => x.done).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
    arr = arr.filter((x) => !x.done);
    if (filter === 'upcoming') arr = arr.filter((x) => x.dueDate);
    if (filter === 'nodate') arr = arr.filter((x) => !x.dueDate);
    if (listFilter) arr = arr.filter((x) => x.listId === listFilter);
    return arr.sort(sortTasks);
  }, [d.tasks, filter, query, listFilter]);

  const groups = useMemo(() => {
    if (filter === 'done') return [{ key: 'done', title: `Выполнено · ${visible.length}`, items: visible }];
    const out: { key: string; title: string; items: Task[]; color?: string }[] = [];
    const push = (key: string, title: string, item: Task, color?: string) => {
      let g = out.find((x) => x.key === key);
      if (!g) {
        g = { key, title, items: [], color };
        out.push(g);
      }
      g.items.push(item);
    };
    const weekEnd = addDays(today, 7);
    for (const task of visible) {
      if (!task.dueDate) push('nodate', 'Без даты', task);
      else if (task.dueDate < today) push('overdue', 'Просрочено', task, t.danger);
      else if (filter === 'upcoming' || task.dueDate <= weekEnd) push(task.dueDate, formatDayLabel(task.dueDate, today), task, task.dueDate === today ? t.success : undefined);
      else push('later', 'Позже', task);
    }
    return out.map((g) => ({ ...g, title: `${g.title} · ${g.items.length}` }));
  }, [visible, filter, today, t]);

  const clearDone = () => {
    const n = d.tasks.filter((x) => x.done).length;
    if (!n) return;
    Alert.alert('Очистить выполненные?', `Будет удалено задач: ${n}. Это нельзя отменить.`, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: () => d.tasks.filter((x) => x.done).forEach((x) => deleteTask(x.id)) },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 110 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: t.text }]}>Задачи</Text>
          <View style={[styles.segment, { backgroundColor: t.cardAlt }]}>
            {(['list', 'matrix'] as const).map((v) => (
              <Pressable key={v} onPress={() => setView(v)} style={[styles.segBtn, view === v && { backgroundColor: t.card }]}>
                <Ionicons name={v === 'list' ? 'list' : 'grid'} size={16} color={view === v ? t.primary : t.sub} />
                <Text style={[styles.segText, { color: view === v ? t.text : t.sub }]}>{v === 'list' ? 'Список' : 'Матрица'}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {view === 'matrix' ? (
          <Matrix tasks={d.tasks.filter((x) => !x.done)} />
        ) : (
          <>
            <View style={[styles.search, { backgroundColor: t.cardAlt }]}>
              <Ionicons name="search" size={17} color={t.faint} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Поиск задач"
                placeholderTextColor={t.faint}
                style={[styles.searchInput, { color: t.text }]}
                clearButtonMode="while-editing"
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              <Chip label="Все" selected={filter === 'all'} onPress={() => setFilter('all')} />
              <Chip label="Предстоящие" icon="calendar-outline" selected={filter === 'upcoming'} onPress={() => setFilter('upcoming')} />
              <Chip label="Без даты" icon="file-tray-outline" selected={filter === 'nodate'} onPress={() => setFilter('nodate')} />
              <Chip label="Выполнено" icon="checkmark-done" selected={filter === 'done'} onPress={() => setFilter('done')} />
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              {d.lists.map((l) => {
                const count = d.tasks.filter((x) => !x.done && x.listId === l.id).length;
                const key = `list:${l.id}`;
                return (
                  <Pressable
                    key={l.id}
                    onPress={() => setFilter(filter === key ? 'all' : key)}
                    onLongPress={() => setEditingList(l)}
                    style={[styles.listChip, { backgroundColor: filter === key ? l.color : t.card, borderColor: filter === key ? l.color : t.border }]}
                  >
                    <Text style={{ fontSize: 15 }}>{l.emoji}</Text>
                    <Text style={[styles.listChipText, { color: filter === key ? '#fff' : t.text }]}>{l.name}</Text>
                    <Text style={[styles.listChipCount, { color: filter === key ? '#ffffffcc' : t.faint }]}>{count}</Text>
                  </Pressable>
                );
              })}
              <Pressable onPress={() => setEditingList('new')} style={[styles.listChip, { borderColor: t.border, borderStyle: 'dashed' }]}>
                <Ionicons name="add" size={16} color={t.primary} />
                <Text style={[styles.listChipText, { color: t.primary }]}>Список</Text>
              </Pressable>
            </ScrollView>

            {filter !== 'done' ? (
              <View style={{ marginTop: 4 }}>
                <QuickAdd defaults={{ listId: listFilter ?? undefined, dueDate: filter === 'upcoming' ? today : null }} />
              </View>
            ) : null}

            {groups.length === 0 ? (
              <EmptyState
                emoji={filter === 'done' ? '🗂️' : '✨'}
                title={query ? 'Ничего не найдено' : filter === 'done' ? 'Пока ничего не выполнено' : 'Здесь пусто'}
                text={query ? 'Попробуй другой запрос' : 'Добавь задачу — используй «завтра», «в 15:00», «!1», «#список»'}
              />
            ) : (
              groups.map((g) => (
                <View key={g.key}>
                  <SectionHeader
                    title={g.title}
                    color={g.color}
                    right={
                      g.key === 'done' ? (
                        <Pressable onPress={clearDone} hitSlop={8}>
                          <Text style={{ color: t.danger, fontWeight: '600' }}>Очистить</Text>
                        </Pressable>
                      ) : undefined
                    }
                  />
                  {g.items.map((task) => (
                    <TaskRow key={task.id} task={task} list={listFilter ? undefined : lists[task.listId]} showDate={g.key === 'overdue' || g.key === 'later' || g.key === 'done'} />
                  ))}
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      <Pressable
        onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', list: listFilter ?? '' } })}
        style={({ pressed }) => [styles.fab, { backgroundColor: t.primary, opacity: pressed ? 0.85 : 1 }]}
        accessibilityLabel="Новая задача"
      >
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>

      {editingList ? (
        <ListEditor
          list={editingList === 'new' ? null : editingList}
          onClose={() => setEditingList(null)}
          onDeleted={() => setFilter('all')}
        />
      ) : null}
    </View>
  );
}

/* ───────────── Матрица Эйзенхауэра ───────────── */

function Matrix({ tasks }: { tasks: Task[] }) {
  const t = useTheme();
  const moveTo = (task: Task) =>
    showActions({
      title: `Переместить «${task.title}»`,
      actions: QUADRANTS.filter((q) => q.priority !== task.priority).map((q) => ({
        label: `${q.emoji} ${q.title}`,
        onPress: () => updateTask(task.id, { priority: q.priority }),
      })),
    });

  return (
    <View>
      <Text style={[styles.matrixHint, { color: t.sub }]}>
        Матрица Эйзенхауэра: решай, что делать сейчас, что запланировать, а что отложить. Удерживай задачу, чтобы переместить её.
      </Text>
      <View style={styles.grid}>
        {QUADRANTS.map((q) => {
          const items = tasks.filter((x) => x.priority === q.priority).sort(sortTasks);
          const c = priorityColor(t, q.priority);
          return (
            <View key={q.priority} style={[styles.quad, { backgroundColor: t.card, borderColor: t.border }]}>
              <View style={[styles.quadHeader, { backgroundColor: `${c}1f` }]}>
                <View style={styles.quadTop}>
                  <Text style={{ fontSize: 18 }}>{q.emoji}</Text>
                  <View style={[styles.quadCount, { backgroundColor: c }]}>
                    <Text style={styles.quadCountText}>{items.length}</Text>
                  </View>
                  <View style={{ flex: 1 }} />
                  <IconButton
                    icon="add-circle"
                    size={24}
                    color={c}
                    onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', priority: String(q.priority) } })}
                    label={`Добавить в «${q.title}»`}
                  />
                </View>
                <Text style={[styles.quadTitle, { color: c }]} numberOfLines={2}>
                  {q.title}
                </Text>
                <Text style={[styles.quadHint, { color: t.sub }]} numberOfLines={1}>
                  {q.hint}
                </Text>
              </View>
              <View style={{ padding: 8, gap: 2 }}>
                {items.length === 0 ? <Text style={[styles.quadEmpty, { color: t.faint }]}>Пусто</Text> : null}
                {items.slice(0, 8).map((task) => (
                  <Pressable
                    key={task.id}
                    onPress={() => router.push(`/task/${task.id}`)}
                    onLongPress={() => moveTo(task)}
                    style={({ pressed }) => [styles.quadItem, pressed && { backgroundColor: t.cardAlt }]}
                  >
                    <Checkbox done={task.done} color={c} size={18} onPress={() => toggleTask(task.id)} />
                    <Text style={[styles.quadItemText, { color: t.text }]} numberOfLines={2}>
                      {task.title}
                    </Text>
                  </Pressable>
                ))}
                {items.length > 8 ? <Text style={[styles.quadEmpty, { color: t.sub }]}>ещё {items.length - 8}…</Text> : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ───────────── Редактор списка ───────────── */

const LIST_EMOJI = ['📥', '💼', '🏠', '📚', '🛒', '💪', '💡', '🎯', '✈️', '💰', '🎨', '❤️', '🧠', '📁', '🎮', '🌱'];

function ListEditor({ list, onClose, onDeleted }: { list: TaskList | null; onClose: () => void; onDeleted: () => void }) {
  const t = useTheme();
  const [name, setName] = useState(list?.name ?? '');
  const [emoji, setEmoji] = useState(list?.emoji ?? '📁');
  const [color, setColor] = useState(list?.color ?? PALETTE[1]);

  const save = () => {
    if (!name.trim()) return;
    if (list) updateList(list.id, { name: name.trim(), emoji, color });
    else addList({ name: name.trim(), emoji, color });
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.dialog, { backgroundColor: t.card }]}>
          <Text style={[styles.dialogTitle, { color: t.text }]}>{list ? 'Список' : 'Новый список'}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Название"
            placeholderTextColor={t.faint}
            autoFocus
            style={[styles.dialogInput, { color: t.text, backgroundColor: t.cardAlt }]}
            onSubmitEditing={save}
          />
          <View style={styles.emojiGrid}>
            {LIST_EMOJI.map((e) => (
              <Pressable key={e} onPress={() => setEmoji(e)} style={[styles.emojiCell, emoji === e && { backgroundColor: t.primarySoft }]}>
                <Text style={{ fontSize: 22 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.colors}>
            {PALETTE.map((c) => (
              <Pressable key={c} onPress={() => setColor(c)} style={[styles.color, { backgroundColor: c }, color === c && styles.colorOn]} />
            ))}
          </View>
          <Button title="Сохранить" onPress={save} disabled={!name.trim()} />
          {list && list.id !== 'inbox' ? (
            <Button
              title="Удалить список"
              variant="danger"
              style={{ marginTop: 8 }}
              onPress={() =>
                Alert.alert('Удалить список?', 'Задачи из него переместятся во «Входящие».', [
                  { text: 'Отмена', style: 'cancel' },
                  {
                    text: 'Удалить',
                    style: 'destructive',
                    onPress: () => {
                      deleteList(list.id);
                      onDeleted();
                      onClose();
                    },
                  },
                ])
              }
            />
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  segment: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  segText: { fontSize: 13, fontWeight: '700' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 12 },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chips: { gap: 8, paddingVertical: 6 },
  listChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 1 },
  listChipText: { fontSize: 14, fontWeight: '600' },
  listChipCount: { fontSize: 13, fontWeight: '600' },
  matrixHint: { fontSize: 13, lineHeight: 18, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  quad: { width: '48.5%', minHeight: 200, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  quadHeader: { paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8, gap: 1 },
  quadTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  quadCount: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  quadCountText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  quadTitle: { fontSize: 14, fontWeight: '800' },
  quadHint: { fontSize: 11, fontWeight: '500' },
  quadEmpty: { fontSize: 13, padding: 6 },
  quadItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 8 },
  quadItemText: { flex: 1, fontSize: 13.5, fontWeight: '500' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6C5CE7',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 },
  dialog: { borderRadius: 24, padding: 20, gap: 14 },
  dialogTitle: { fontSize: 20, fontWeight: '800' },
  dialogInput: { fontSize: 17, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  emojiCell: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  colors: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  color: { width: 30, height: 30, borderRadius: 15 },
  colorOn: { borderWidth: 3, borderColor: '#fff', transform: [{ scale: 1.15 }] },
});


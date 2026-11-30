import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { GlassButton, Segmented } from '@/components/glass';
import { Icon3D } from '@/components/Icon3D';
import { QuickAdd } from '@/components/QuickAdd';
import { Screen, ScreenHeader } from '@/components/Screen';
import { showActions } from '@/components/Sheet';
import { Checkbox, TaskRow } from '@/components/TaskRow';
import { Button, Chip, EmptyState, IconButton, SectionHeader } from '@/components/ui';
import { addDays, dayKey, formatDayLabel } from '@/lib/dates';
import { tr as trNow } from '@/lib/i18n';
import { LIST_ICONS, type Glyph } from '@/lib/icons';
import { sortTasks } from '@/lib/logic';
import type { Task, TaskList } from '@/lib/types';
import { addList, deleteList, deleteTask, toggleTask, updateList, updateTask } from '@/store/actions';
import { useData, useT } from '@/store/store';
import { elevation, font, PALETTE, priorityColor, QUADRANTS, radius, useTheme } from '@/theme';

type Filter = 'all' | 'upcoming' | 'nodate' | 'done' | string;

export default function TasksScreen() {
  const t = useTheme();
  const tr = useT();
  const d = useData();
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
    if (filter === 'done') return [{ key: 'done', title: tr('today.done'), items: visible, color: t.success }];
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
      if (!task.dueDate) push('nodate', tr('date.noDate'), task);
      else if (task.dueDate < today) push('overdue', tr('today.overdue'), task, t.danger);
      else if (filter === 'upcoming' || task.dueDate <= weekEnd) push(task.dueDate, formatDayLabel(task.dueDate, today), task, task.dueDate === today ? t.success : undefined);
      else push('later', tr('tasks.later'), task);
    }
    return out;
  }, [visible, filter, today, t, tr]);

  const clearDone = () => {
    const n = d.tasks.filter((x) => x.done).length;
    if (!n) return;
    Alert.alert(tr('tasks.clear.title'), tr('tasks.clear.text', { n }), [
      { text: tr('btn.cancel'), style: 'cancel' },
      { text: tr('btn.delete'), style: 'destructive', onPress: () => d.tasks.filter((x) => x.done).forEach((x) => deleteTask(x.id)) },
    ]);
  };

  const openCount = d.tasks.filter((x) => !x.done).length;

  return (
    <>
      <Screen aurora="tasks">
        <ScreenHeader
          eyebrow={tr('tasks.open', { count: openCount })}
          title={tr('tab.tasks')}
          actions={
            <GlassButton
              icon="add"
              tint={t.primary}
              onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', list: listFilter ?? '' } })}
              label={tr('btn.newTask')}
            />
          }
        >
          <Segmented
            style={styles.segment}
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: tr('tasks.view.list'), icon: 'list' },
              { value: 'matrix', label: tr('tasks.view.matrix'), icon: 'grid' },
            ]}
          />
        </ScreenHeader>

        {view === 'matrix' ? (
          <Matrix tasks={d.tasks.filter((x) => !x.done)} />
        ) : (
          <>
            <View style={[styles.search, { backgroundColor: t.card, borderColor: t.border }]}>
              <Ionicons name="search" size={18} color={t.faint} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={tr('tasks.search')}
                placeholderTextColor={t.faint}
                style={[styles.searchInput, { color: t.text }]}
                clearButtonMode="while-editing"
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              <Chip label={tr('btn.all')} selected={filter === 'all'} onPress={() => setFilter('all')} />
              <Chip label={tr('tasks.f.upcoming')} icon="calendar-outline" selected={filter === 'upcoming'} onPress={() => setFilter('upcoming')} />
              <Chip label={tr('date.noDate')} icon="file-tray-outline" selected={filter === 'nodate'} onPress={() => setFilter('nodate')} />
              <Chip label={tr('today.done')} icon="checkmark-done" selected={filter === 'done'} onPress={() => setFilter('done')} />
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              {d.lists.map((l) => {
                const count = d.tasks.filter((x) => !x.done && x.listId === l.id).length;
                const key = `list:${l.id}`;
                const on = filter === key;
                return (
                  <Pressable
                    key={l.id}
                    onPress={() => setFilter(on ? 'all' : key)}
                    onLongPress={() => setEditingList(l)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={({ pressed }) => [
                      styles.listChip,
                      { backgroundColor: on ? l.color : t.card, borderColor: on ? l.color : t.border },
                      pressed && { transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <MaterialCommunityIcons name={l.icon} size={17} color={on ? '#fff' : l.color} />
                    <Text style={[styles.listChipText, { color: on ? '#fff' : t.text }]}>{l.name}</Text>
                    <View style={[styles.listChipCount, { backgroundColor: on ? '#ffffff33' : `${l.color}1F` }]}>
                      <Text style={[styles.listChipCountText, { color: on ? '#fff' : l.color }]}>{count}</Text>
                    </View>
                  </Pressable>
                );
              })}
              <Pressable onPress={() => setEditingList('new')} style={[styles.listChip, { borderColor: t.primary, borderStyle: 'dashed' }]}>
                <Ionicons name="add" size={16} color={t.primary} />
                <Text style={[styles.listChipText, { color: t.primary }]}>{tr('tasks.view.list')}</Text>
              </Pressable>
            </ScrollView>

            {filter !== 'done' ? (
              <View style={{ marginTop: 8 }}>
                <QuickAdd defaults={{ listId: listFilter ?? undefined, dueDate: filter === 'upcoming' ? today : null }} />
              </View>
            ) : null}

            {groups.length === 0 ? (
              <EmptyState
                icon={query ? 'magnify' : filter === 'done' ? 'archive-check' : 'star-four-points'}
                color={query ? '#64748B' : filter === 'done' ? '#12A15A' : '#8B5CF6'}
                title={query ? tr('tasks.empty.search') : filter === 'done' ? tr('tasks.empty.done') : tr('tasks.empty.title')}
                text={query ? tr('tasks.empty.searchText') : tr('tasks.empty.text')}
              />
            ) : (
              groups.map((g) => (
                <View key={g.key}>
                  <SectionHeader
                    title={g.title}
                    count={g.items.length}
                    color={g.color}
                    right={
                      g.key === 'done' ? (
                        <Pressable onPress={clearDone} hitSlop={8}>
                          <Text style={{ color: t.danger, fontWeight: '600', fontSize: 15 }}>{tr('tasks.clear')}</Text>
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
      </Screen>

      {editingList ? (
        <ListEditor
          list={editingList === 'new' ? null : editingList}
          onClose={() => setEditingList(null)}
          onDeleted={() => setFilter('all')}
        />
      ) : null}
    </>
  );
}

/* ───────────── Матрица Эйзенхауэра ───────────── */

function Matrix({ tasks }: { tasks: Task[] }) {
  const t = useTheme();
  const tr = useT();
  const moveTo = (task: Task) =>
    showActions({
      title: tr('matrix.move', { title: task.title }),
      actions: QUADRANTS.filter((q) => q.priority !== task.priority).map((q) => ({
        label: tr(`quad.${q.priority}.title`),
        icon: q.priority === 1 ? 'flame-outline' : q.priority === 2 ? 'locate-outline' : q.priority === 3 ? 'flash-outline' : 'file-tray-outline',
        onPress: () => updateTask(task.id, { priority: q.priority }),
      })),
    });

  return (
    <View>
      <Text style={[styles.matrixHint, { color: t.sub }]}>
        {tr('matrix.hint')}
      </Text>
      <View style={styles.grid}>
        {QUADRANTS.map((q) => {
          const items = tasks.filter((x) => x.priority === q.priority).sort(sortTasks);
          const c = priorityColor(t, q.priority);
          const title = tr(`quad.${q.priority}.title`);
          return (
            <View
              key={q.priority}
              style={[styles.quad, { backgroundColor: t.card }, elevation(t), t.dark && { borderColor: t.border, borderWidth: StyleSheet.hairlineWidth }]}
            >
              <View style={[styles.quadHeader, { backgroundColor: `${c}1f` }]}>
                <View style={styles.quadTop}>
                  <Icon3D name={q.icon} color={c} size={28} />
                  <View style={[styles.quadCount, { backgroundColor: c }]}>
                    <Text style={styles.quadCountText}>{items.length}</Text>
                  </View>
                  <View style={{ flex: 1 }} />
                  <IconButton
                    icon="add-circle"
                    size={24}
                    color={c}
                    onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', priority: String(q.priority) } })}
                    label={tr('matrix.addTo', { title })}
                  />
                </View>
                <Text style={[styles.quadTitle, { color: c }]} numberOfLines={2}>
                  {title}
                </Text>
                <Text style={[styles.quadHint, { color: t.sub }]} numberOfLines={1}>
                  {tr(`quad.${q.priority}.hint`)}
                </Text>
              </View>
              <View style={{ padding: 8, gap: 2 }}>
                {items.length === 0 ? <Text style={[styles.quadEmpty, { color: t.faint }]}>{tr('matrix.empty')}</Text> : null}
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
                {items.length > 8 ? <Text style={[styles.quadEmpty, { color: t.sub }]}>{tr('matrix.more', { n: items.length - 8 })}</Text> : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ───────────── Редактор списка ───────────── */

function ListEditor({ list, onClose, onDeleted }: { list: TaskList | null; onClose: () => void; onDeleted: () => void }) {
  const t = useTheme();
  const tr = useT();
  const [name, setName] = useState(list?.name ?? '');
  const [icon, setIcon] = useState<Glyph>(list?.icon ?? 'folder');
  const [color, setColor] = useState(list?.color ?? PALETTE[1]);

  const save = () => {
    if (!name.trim()) return;
    if (list) updateList(list.id, { name: name.trim(), icon, color });
    else addList({ name: name.trim(), icon, color });
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.dialog, { backgroundColor: t.card }]}>
          <Text style={[styles.dialogTitle, { color: t.text }]}>{list ? tr('tasks.view.list') : tr('list.new')}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={tr('list.namePh')}
            placeholderTextColor={t.faint}
            autoFocus
            style={[styles.dialogInput, { color: t.text, backgroundColor: t.cardAlt }]}
            onSubmitEditing={save}
          />
          <View style={styles.emojiGrid}>
            {LIST_ICONS.map((e) => (
              <Pressable key={e} onPress={() => setIcon(e)} style={styles.emojiCell} accessibilityRole="button" accessibilityState={{ selected: icon === e }}>
                <Icon3D name={e} color={color} size={40} variant={icon === e ? 'solid' : 'soft'} muted={icon !== e} />
              </Pressable>
            ))}
          </View>
          <View style={styles.colors}>
            {PALETTE.map((c) => (
              <Pressable key={c} onPress={() => setColor(c)} style={[styles.color, { backgroundColor: c }, color === c && styles.colorOn]} />
            ))}
          </View>
          <Button title={tr('btn.save')} onPress={save} disabled={!name.trim()} />
          {list && list.id !== 'inbox' ? (
            <Button
              title={tr('list.delete')}
              variant="danger"
              style={{ marginTop: 8 }}
              onPress={() =>
                Alert.alert(tr('list.delete.title'), tr('list.delete.text', { inbox: trNow('list.inbox') }), [
                  { text: tr('btn.cancel'), style: 'cancel' },
                  {
                    text: tr('btn.delete'),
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
  segment: { alignSelf: 'flex-start', marginTop: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, height: 46 },
  searchInput: { flex: 1, fontSize: 16, fontWeight: '500', paddingVertical: 0 },
  chipScroll: { marginHorizontal: -20 },
  chips: { gap: 8, paddingVertical: 6, paddingHorizontal: 20 },
  listChip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 12, paddingRight: 8, height: 40, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
  listChipText: { fontSize: 14, fontWeight: '600' },
  listChipCount: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  listChipCountText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  matrixHint: { fontSize: 14, lineHeight: 20, marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  quad: { width: '48%', minHeight: 210, borderRadius: radius.lg },
  quadHeader: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 10, gap: 2, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  quadTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  quadCount: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  quadCountText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  quadTitle: { fontFamily: font.displaySemi, fontSize: 13.5, lineHeight: 18 },
  quadHint: { fontSize: 12, fontWeight: '500' },
  quadEmpty: { fontSize: 13, padding: 6 },
  quadItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingHorizontal: 4, borderRadius: 10 },
  quadItemText: { flex: 1, fontSize: 13.5, fontWeight: '500' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 },
  dialog: { borderRadius: radius.xl, padding: 22, gap: 14 },
  dialogTitle: { fontFamily: font.display, fontSize: 22, letterSpacing: -0.5 },
  dialogInput: { fontSize: 17, paddingHorizontal: 16, paddingVertical: 13, borderRadius: radius.md },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiCell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  colors: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  color: { width: 32, height: 32, borderRadius: 16 },
  colorOn: { borderWidth: 3, borderColor: '#fff', transform: [{ scale: 1.15 }] },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useDateTimePicker } from '@/components/DateTimePicker';
import { showToast } from '@/components/Toast';
import { Button, Card, Chip, Divider, Row, SectionHeader } from '@/components/ui';
import { combine, dayKey, timeOf } from '@/lib/dates';
import {
  getExactAlarmGranted,
  getPermission,
  requestExactAlarm,
  requestPermission,
  requestSync,
  scheduledCount,
  sendTestNotification,
} from '@/lib/notifications';
import type { Settings } from '@/lib/types';
import { exportData, resetAllData, updateSettings } from '@/store/actions';
import { getData, useData } from '@/store/store';
import { useTheme } from '@/theme';

export default function SettingsScreen() {
  const t = useTheme();
  const d = useData();
  const s = d.settings;
  const picker = useDateTimePicker();
  const [perm, setPerm] = useState<{ granted: boolean; canAskAgain: boolean } | null>(null);
  const [exact, setExact] = useState(true);
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    setPerm(await getPermission());
    setExact(await getExactAlarmGranted());
    setCount(await scheduledCount());
  }, []);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && void refresh());
    const iv = setInterval(() => void refresh(), 3000);
    return () => {
      sub.remove();
      clearInterval(iv);
    };
  }, [refresh]);

  const enableNotifications = async () => {
    const ok = await requestPermission();
    if (!ok) {
      Alert.alert('Уведомления выключены', 'Разреши уведомления для Productive в системных настройках.', [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Открыть настройки', onPress: () => void Linking.openSettings() },
      ]);
    } else {
      requestSync(getData(), true);
    }
    void refresh();
  };

  const timeRow = (label: string, enabledKey: keyof Settings, timeKey: keyof Settings, hint: string) => (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={[styles.label, { color: t.text }]}>{label}</Text>
        <Row gap={10}>
          {s[enabledKey] ? (
            <Pressable
              onPress={() => picker.open('time', combine(dayKey(), s[timeKey] as string), (dt) => updateSettings({ [timeKey]: timeOf(dt) }))}
              style={[styles.timeBtn, { backgroundColor: t.primarySoft }]}
            >
              <Text style={{ color: t.primary, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{s[timeKey] as string}</Text>
            </Pressable>
          ) : null}
          <Switch value={!!s[enabledKey]} onValueChange={(v) => updateSettings({ [enabledKey]: v })} trackColor={{ true: t.primary, false: t.cardAlt }} thumbColor="#FFFFFF" />
        </Row>
      </Row>
      <Text style={[styles.hint, { color: t.sub }]}>{hint}</Text>
    </View>
  );

  const stepper = (label: string, key: 'focusMin' | 'shortMin' | 'longMin' | 'longEvery', min: number, max: number, step: number, unit: string) => (
    <Row style={{ justifyContent: 'space-between' }}>
      <Text style={[styles.label, { color: t.text, flex: 1 }]}>{label}</Text>
      <Row gap={6}>
        <Pressable onPress={() => updateSettings({ [key]: Math.max(min, s[key] - step) })} style={[styles.step, { backgroundColor: t.cardAlt }]}>
          <Ionicons name="remove" size={18} color={t.text} />
        </Pressable>
        <Text style={[styles.stepValue, { color: t.text }]}>
          {s[key]} {unit}
        </Text>
        <Pressable onPress={() => updateSettings({ [key]: Math.min(max, s[key] + step) })} style={[styles.step, { backgroundColor: t.cardAlt }]}>
          <Ionicons name="add" size={18} color={t.text} />
        </Pressable>
      </Row>
    </Row>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <SectionHeader title="Профиль" />
      <Card>
        <Text style={[styles.hint, { color: t.sub, marginBottom: 6 }]}>Как к тебе обращаться?</Text>
        <TextInput
          value={s.name}
          onChangeText={(name) => updateSettings({ name })}
          placeholder="Имя"
          placeholderTextColor={t.faint}
          style={[styles.input, { color: t.text, backgroundColor: t.cardAlt }]}
        />
      </Card>

      <SectionHeader title="Уведомления" />
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={8}>
            <Ionicons name={perm?.granted ? 'notifications' : 'notifications-off'} size={20} color={perm?.granted ? t.success : t.danger} />
            <Text style={[styles.label, { color: t.text }]}>{perm?.granted ? 'Разрешены' : 'Выключены'}</Text>
          </Row>
          {!perm?.granted ? <Button title="Включить" onPress={enableNotifications} style={{ paddingVertical: 8 }} /> : null}
        </Row>
        {Platform.OS === 'android' && !exact ? (
          <Pressable onPress={async () => setExact(await requestExactAlarm())} style={[styles.warn, { backgroundColor: t.warningSoft }]}>
            <Text style={{ color: t.warning, fontWeight: '600' }}>⚠️ Разреши «Будильники и напоминания», чтобы уведомления приходили минута в минуту</Text>
          </Pressable>
        ) : null}
        <Button
          title="Тестовое уведомление (через 5 сек)"
          icon="paper-plane-outline"
          variant="secondary"
          onPress={async () => {
            const ok = await sendTestNotification();
            if (ok) showToast('Сверни приложение — уведомление придёт через 5 секунд', '🔔');
            else void enableNotifications();
          }}
        />
        <Text style={[styles.hint, { color: t.faint }]}>Запланировано уведомлений: {count}. Всё работает локально, без интернета.</Text>
        <Divider />
        {timeRow('☀️ Утренний план', 'morningEnabled', 'morningTime', 'Ежедневное напоминание выбрать главные задачи на день')}
        <Divider />
        {timeRow('🌙 Вечерние итоги', 'eveningEnabled', 'eveningTime', 'Отметить сделанное и перенести оставшееся')}
        <Divider />
        <Text style={[styles.label, { color: t.text }]}>Напоминание о задаче по умолчанию</Text>
        <Row style={{ flexWrap: 'wrap' }}>
          {[0, 5, 10, 15, 30, 60].map((m) => (
            <Chip key={m} small label={m === 0 ? 'В момент' : `За ${m} мин`} selected={s.defaultReminder === m} onPress={() => updateSettings({ defaultReminder: m })} />
          ))}
        </Row>
      </Card>

      <SectionHeader title="Фокус-таймер (Помодоро)" />
      <Card style={{ gap: 14 }}>
        {stepper('🍅 Фокус', 'focusMin', 5, 120, 5, 'мин')}
        {stepper('☕️ Перерыв', 'shortMin', 1, 30, 1, 'мин')}
        {stepper('🛋 Длинный перерыв', 'longMin', 5, 60, 5, 'мин')}
        {stepper('🔁 Длинный каждые', 'longEvery', 2, 8, 1, 'сесс.')}
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={[styles.label, { color: t.text }]}>Автостарт перерыва</Text>
          <Switch value={s.autoStartBreak} onValueChange={(v) => updateSettings({ autoStartBreak: v })} trackColor={{ true: t.primary, false: t.cardAlt }} thumbColor="#FFFFFF" />
        </Row>
      </Card>

      <SectionHeader title="Прочее" />
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={[styles.label, { color: t.text }]}>Вибрация</Text>
          <Switch value={s.haptics} onValueChange={(v) => updateSettings({ haptics: v })} trackColor={{ true: t.primary, false: t.cardAlt }} thumbColor="#FFFFFF" />
        </Row>
        <Button title="Экспорт данных (JSON)" icon="share-outline" variant="secondary" onPress={() => void exportData()} />
        <Button
          title="Сбросить все данные"
          icon="trash-outline"
          variant="danger"
          onPress={() =>
            Alert.alert('Сбросить все данные?', 'Задачи, привычки, статистика и уровень будут удалены без возможности восстановления.', [
              { text: 'Отмена', style: 'cancel' },
              {
                text: 'Сбросить',
                style: 'destructive',
                onPress: () => {
                  void resetAllData().then(() => showToast('Данные сброшены', '🧹'));
                },
              },
            ])
          }
        />
      </Card>

      <Text style={[styles.footer, { color: t.faint }]}>
        Productive 1.0 · все данные хранятся только на этом устройстве{'\n'}
        Задачи · Помодоро · Привычки · Матрица Эйзенхауэра · Уровни
      </Text>
      {picker.element}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 13, lineHeight: 18 },
  input: { fontSize: 17, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12 },
  warn: { padding: 10, borderRadius: 12 },
  timeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  step: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 15, fontWeight: '700', minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
  footer: { fontSize: 12, textAlign: 'center', marginTop: 24, lineHeight: 18 },
});

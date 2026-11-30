import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useDateTimePicker } from '@/components/DateTimePicker';
import { Icon3D } from '@/components/Icon3D';
import { showToast } from '@/components/Toast';
import { Button, Card, Chip, Divider, Row, SectionHeader } from '@/components/ui';
import { combine, dayKey, timeOf } from '@/lib/dates';
import { LANGS, type LangSetting } from '@/lib/i18n';
import type { Glyph } from '@/lib/icons';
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
import { getData, resolveLang, useData, useT } from '@/store/store';
import { useTheme } from '@/theme';

export default function SettingsScreen() {
  const t = useTheme();
  const tr = useT();
  const d = useData();
  const s = d.settings;
  const picker = useDateTimePicker();
  const [perm, setPerm] = useState<{ granted: boolean; canAskAgain: boolean } | null>(null);
  const [exact, setExact] = useState(true);
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    void getPermission().then(setPerm);
    void getExactAlarmGranted().then(setExact);
    void scheduledCount().then(setCount);
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && refresh());
    const iv = setInterval(refresh, 3000);
    return () => {
      sub.remove();
      clearInterval(iv);
    };
  }, [refresh]);

  const enableNotifications = async () => {
    const ok = await requestPermission();
    if (!ok) {
      Alert.alert(tr('set.notif.off.title'), tr('set.notif.off.text'), [
        { text: tr('btn.cancel'), style: 'cancel' },
        { text: tr('set.openSettings'), onPress: () => void Linking.openSettings() },
      ]);
    } else {
      requestSync(getData(), true);
    }
    refresh();
  };

  const timeRow = (icon: Glyph, color: string, label: string, enabledKey: keyof Settings, timeKey: keyof Settings, hint: string) => (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={10} style={{ flex: 1 }}>
          <Icon3D name={icon} color={color} size={30} />
          <Text style={[styles.label, { color: t.text, flexShrink: 1 }]}>{label}</Text>
        </Row>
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

  const stepper = (
    icon: Glyph,
    color: string,
    label: string,
    key: 'focusMin' | 'shortMin' | 'longMin' | 'longEvery',
    min: number,
    max: number,
    step: number,
    unit: string,
  ) => (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row gap={10} style={{ flex: 1 }}>
        <Icon3D name={icon} color={color} size={30} />
        <Text style={[styles.label, { color: t.text, flexShrink: 1 }]}>{label}</Text>
      </Row>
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
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <SectionHeader title={tr('set.language')} />
      <Card style={{ gap: 12 }}>
        <Row style={{ flexWrap: 'wrap' }}>
          {(['system', ...LANGS] as LangSetting[]).map((l) => (
            <Chip
              key={l}
              label={l === 'system' ? `${tr('lang.system')} · ${tr(`lang.${resolveLang('system')}`)}` : tr(`lang.${l}`)}
              icon={l === 'system' ? 'phone-portrait-outline' : undefined}
              selected={s.language === l}
              onPress={() => updateSettings({ language: l })}
            />
          ))}
        </Row>
        <Text style={[styles.hint, { color: t.sub }]}>{tr('set.langHint')}</Text>
      </Card>

      <SectionHeader title={tr('set.profile')} />
      <Card>
        <Text style={[styles.hint, { color: t.sub, marginBottom: 6 }]}>{tr('set.nameQ')}</Text>
        <TextInput
          value={s.name}
          onChangeText={(name) => updateSettings({ name })}
          placeholder={tr('set.namePh')}
          placeholderTextColor={t.faint}
          style={[styles.input, { color: t.text, backgroundColor: t.cardAlt }]}
        />
      </Card>

      <SectionHeader title={tr('set.notifications')} />
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={8}>
            <Ionicons name={perm?.granted ? 'notifications' : 'notifications-off'} size={20} color={perm?.granted ? t.success : t.danger} />
            <Text style={[styles.label, { color: t.text }]}>{perm?.granted ? tr('set.notif.on') : tr('set.notif.offShort')}</Text>
          </Row>
          {!perm?.granted ? <Button title={tr('set.enable')} onPress={enableNotifications} style={{ paddingVertical: 8 }} /> : null}
        </Row>
        {Platform.OS === 'android' && !exact ? (
          <Pressable onPress={async () => setExact(await requestExactAlarm())} style={[styles.warn, { backgroundColor: t.warningSoft }]}>
            <MaterialCommunityIcons name="alert-circle" size={18} color={t.warning} />
            <Text style={{ color: t.warning, fontWeight: '600', flex: 1 }}>{tr('set.exactAlarm')}</Text>
          </Pressable>
        ) : null}
        <Button
          title={tr('set.test')}
          icon="paper-plane-outline"
          variant="secondary"
          onPress={async () => {
            const ok = await sendTestNotification();
            if (ok) showToast(tr('set.testToast'), 'bell-ring', '#5B4CF0');
            else void enableNotifications();
          }}
        />
        <Text style={[styles.hint, { color: t.faint }]}>{tr('set.scheduled', { n: count })}</Text>
        <Divider />
        {timeRow('weather-sunny', '#F59E0B', tr('set.morning'), 'morningEnabled', 'morningTime', tr('set.morningHint'))}
        <Divider />
        {timeRow('moon-waning-crescent', '#6366F1', tr('set.evening'), 'eveningEnabled', 'eveningTime', tr('set.eveningHint'))}
        <Divider />
        <Text style={[styles.label, { color: t.text }]}>{tr('set.defaultReminder')}</Text>
        <Row style={{ flexWrap: 'wrap' }}>
          {[0, 5, 10, 15, 30, 60].map((m) => (
            <Chip key={m} small label={m === 0 ? tr('set.atTime') : tr('set.before', { n: m })} selected={s.defaultReminder === m} onPress={() => updateSettings({ defaultReminder: m })} />
          ))}
        </Row>
      </Card>

      <SectionHeader title={tr('set.focus')} />
      <Card style={{ gap: 14 }}>
        {stepper('timer-sand', '#EF4444', tr('tab.focus'), 'focusMin', 5, 120, 5, tr('set.unit.min'))}
        {stepper('coffee', '#F59E0B', tr('today.timer.break'), 'shortMin', 1, 30, 1, tr('set.unit.min'))}
        {stepper('sofa', '#14B8A6', tr('set.longBreak'), 'longMin', 5, 60, 5, tr('set.unit.min'))}
        {stepper('repeat', '#8B5CF6', tr('set.longEvery'), 'longEvery', 2, 8, 1, tr('set.unit.sessions'))}
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={[styles.label, { color: t.text }]}>{tr('set.autoBreak')}</Text>
          <Switch value={s.autoStartBreak} onValueChange={(v) => updateSettings({ autoStartBreak: v })} trackColor={{ true: t.primary, false: t.cardAlt }} thumbColor="#FFFFFF" />
        </Row>
      </Card>

      <SectionHeader title={tr('set.other')} />
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={[styles.label, { color: t.text }]}>{tr('set.haptics')}</Text>
          <Switch value={s.haptics} onValueChange={(v) => updateSettings({ haptics: v })} trackColor={{ true: t.primary, false: t.cardAlt }} thumbColor="#FFFFFF" />
        </Row>
        <Button title={tr('set.export')} icon="share-outline" variant="secondary" onPress={() => void exportData()} />
        <Button
          title={tr('set.reset')}
          icon="trash-outline"
          variant="danger"
          onPress={() =>
            Alert.alert(tr('set.reset.title'), tr('set.reset.text'), [
              { text: tr('btn.cancel'), style: 'cancel' },
              {
                text: tr('set.reset.btn'),
                style: 'destructive',
                onPress: () => {
                  void resetAllData().then(() => showToast(tr('set.reset.done'), 'broom', '#64748B'));
                },
              },
            ])
          }
        />
      </Card>

      <Text style={[styles.footer, { color: t.faint }]}>
        {tr('set.footer')}
      </Text>
      {picker.element}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 13, lineHeight: 18 },
  input: { fontSize: 17, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14 },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 14 },
  timeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  step: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 15, fontWeight: '700', minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
  footer: { fontSize: 12, textAlign: 'center', marginTop: 24, lineHeight: 18 },
});

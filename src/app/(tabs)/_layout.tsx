import { NativeTabs } from 'expo-router/native-tabs';
import { useT } from '@/store/store';
import { useTheme } from '@/theme';

/**
 * Нижняя панель — системная: на iOS 26 это настоящий Liquid Glass (UITabBar) — стекло преломляет
 * контент под собой и сжимается в «капсулу» при прокрутке вниз. На Android — Material 3 навигация.
 */
export default function TabsLayout() {
  const t = useTheme();
  const tr = useT();
  return (
    <NativeTabs
      tintColor={t.primary}
      minimizeBehavior="onScrollDown"
      iconColor={{ default: t.sub, selected: t.primary }}
      labelStyle={{ default: { color: t.sub }, selected: { color: t.primary } }}
      backgroundColor={t.card}
      indicatorColor={t.primarySoft}
      rippleColor={t.primarySoft}
      labelVisibilityMode="labeled"
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} md="wb_sunny" />
        <NativeTabs.Trigger.Label>{tr('tab.today')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="week">
        <NativeTabs.Trigger.Icon sf={{ default: 'calendar', selected: 'calendar' }} md="calendar_month" />
        <NativeTabs.Trigger.Label>{tr('tab.week')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tasks">
        <NativeTabs.Trigger.Icon sf={{ default: 'checklist', selected: 'checklist.checked' }} md="task_alt" />
        <NativeTabs.Trigger.Label>{tr('tab.tasks')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="focus">
        <NativeTabs.Trigger.Icon sf={{ default: 'timer', selected: 'timer' }} md="timer" />
        <NativeTabs.Trigger.Label>{tr('tab.focus')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="habits">
        <NativeTabs.Trigger.Icon sf={{ default: 'flame', selected: 'flame.fill' }} md="local_fire_department" />
        <NativeTabs.Trigger.Label>{tr('tab.habits')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import type { IconName } from '@/components/ui';
import { useTheme } from '@/theme';

const icon =
  (on: IconName, off: IconName) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => <Ionicons name={focused ? on : off} size={24} color={color as string} />;

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.faint,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: t.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Сегодня', tabBarIcon: icon('sunny', 'sunny-outline') }} />
      <Tabs.Screen name="tasks" options={{ title: 'Задачи', tabBarIcon: icon('checkbox', 'checkbox-outline') }} />
      <Tabs.Screen name="focus" options={{ title: 'Фокус', tabBarIcon: icon('timer', 'timer-outline') }} />
      <Tabs.Screen name="habits" options={{ title: 'Привычки', tabBarIcon: icon('flame', 'flame-outline') }} />
      <Tabs.Screen name="progress" options={{ title: 'Прогресс', tabBarIcon: icon('stats-chart', 'stats-chart-outline') }} />
    </Tabs>
  );
}

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SheetHost } from '@/components/Sheet';
import { ToastHost } from '@/components/Toast';
import { useAppEngine } from '@/store/engine';
import { hydrate, useHydrated } from '@/store/store';
import { useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();
void hydrate();

export default function RootLayout() {
  const t = useTheme();
  const hydrated = useHydrated();
  useAppEngine(hydrated);

  useEffect(() => {
    if (hydrated) void SplashScreen.hideAsync();
  }, [hydrated]);

  const navTheme = useMemo(() => {
    const base = t.dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: t.primary, background: t.bg, card: t.card, text: t.text, border: t.border },
    };
  }, [t]);

  if (!hydrated) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navTheme}>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: t.bg },
            headerTintColor: t.primary,
            headerTitleStyle: { color: t.text, fontWeight: '700' },
            contentStyle: { backgroundColor: t.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="task/[id]" options={{ presentation: 'modal', title: 'Задача' }} />
          <Stack.Screen name="habit/[id]" options={{ presentation: 'modal', title: 'Привычка' }} />
          <Stack.Screen name="settings" options={{ presentation: 'modal', title: 'Настройки' }} />
        </Stack>
        <ToastHost />
        <SheetHost />
        <StatusBar style={t.dark ? 'light' : 'dark'} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

import { Unbounded_600SemiBold } from '@expo-google-fonts/unbounded/600SemiBold';
import { Unbounded_700Bold } from '@expo-google-fonts/unbounded/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SheetHost } from '@/components/Sheet';
import { ToastHost } from '@/components/Toast';
import { tr as trNow } from '@/lib/i18n';
import { useAppEngine } from '@/store/engine';
import { hydrate, useHydrated, useStorageIssue, useT } from '@/store/store';
import { font, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();
void hydrate();

export default function RootLayout() {
  const t = useTheme();
  const tr = useT();
  const hydrated = useHydrated();
  // если шрифт не загрузился — показываем приложение с системным шрифтом, а не вечную заставку
  const [fontsLoaded, fontError] = useFonts({ [font.display]: Unbounded_700Bold, [font.displaySemi]: Unbounded_600SemiBold });
  const ready = hydrated && (fontsLoaded || !!fontError);
  useAppEngine(hydrated);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // сбой хранилища не должен проходить молча — иначе человек решит, что всё сохранилось
  const storageIssue = useStorageIssue();
  useEffect(() => {
    if (ready && storageIssue) Alert.alert(trNow('storage.title'), trNow(`storage.${storageIssue}`));
  }, [ready, storageIssue]);

  const navTheme = useMemo(() => {
    const base = t.dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: t.primary, background: t.bg, card: t.card, text: t.text, border: t.border },
    };
  }, [t]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navTheme}>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: t.bg },
            headerTintColor: t.primary,
            headerTitleStyle: { color: t.text, fontFamily: font.displaySemi, fontSize: 17 },
            contentStyle: { backgroundColor: t.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="task/[id]" options={{ presentation: 'modal', title: tr('screen.task') }} />
          <Stack.Screen name="habit/[id]" options={{ presentation: 'modal', title: tr('screen.habit') }} />
          <Stack.Screen name="settings" options={{ presentation: 'modal', title: tr('screen.settings'), headerBackTitle: tr('btn.back') }} />
          <Stack.Screen name="progress" options={{ presentation: 'modal', headerShown: false }} />
        </Stack>
        <ToastHost />
        <SheetHost />
        <StatusBar style={t.dark ? 'light' : 'dark'} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

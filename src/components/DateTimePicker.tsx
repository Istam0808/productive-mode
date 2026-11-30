import RNDateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLang, useT } from '@/store/store';
import { useTheme } from '@/theme';

const LOCALE = { ru: 'ru-RU', uz: 'uz-UZ', en: 'en-US' } as const;

type Mode = 'date' | 'time';
interface Request {
  mode: Mode;
  value: Date;
  onPick: (d: Date) => void;
}

/** Выбор даты/времени: системный диалог на Android, нижняя шторка на iOS. */
export function useDateTimePicker() {
  const [req, setReq] = useState<Request | null>(null);

  const open = (mode: Mode, value: Date, onPick: (d: Date) => void) => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode,
        is24Hour: true,
        onValueChange: (_e, date) => onPick(date),
      });
      return;
    }
    setReq({ mode, value, onPick });
  };

  const element = req ? <IOSPicker req={req} onClose={() => setReq(null)} /> : null;
  return { open, element };
}

function IOSPicker({ req, onClose }: { req: Request; onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(req.value);
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: t.card, paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.header}>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={[styles.btn, { color: t.sub }]}>{tr('btn.cancel')}</Text>
            </Pressable>
            <Text style={[styles.title, { color: t.text }]}>{req.mode === 'date' ? tr('picker.date') : tr('picker.time')}</Text>
            <Pressable
              onPress={() => {
                req.onPick(value);
                onClose();
              }}
              hitSlop={10}
            >
              <Text style={[styles.btn, { color: t.primary, fontWeight: '700' }]}>{tr('btn.done')}</Text>
            </Pressable>
          </View>
          <RNDateTimePicker
            value={value}
            mode={req.mode}
            display={req.mode === 'date' ? 'inline' : 'spinner'}
            locale={LOCALE[lang]}
            is24Hour
            minuteInterval={5}
            accentColor={t.primary}
            themeVariant={t.dark ? 'dark' : 'light'}
            onValueChange={(_e, d) => setValue(d)}
            style={{ alignSelf: 'stretch' }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 12, paddingTop: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6 },
  title: { fontSize: 17, fontWeight: '700' },
  btn: { fontSize: 17 },
});

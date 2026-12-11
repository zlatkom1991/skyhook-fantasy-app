import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { Grabber } from '@/components/sheet';
import { AppText, Button } from '@/components/ui';
import { colors, radius } from '@/lib/theme';

// Set once the guide has been seen, so it opens on its own only the first time.
const SEEN_KEY = 'transfer_plans_guide_seen';

/**
 * "How do plans work?" (the site's TransferGuideButton): opens the guide
 * any time, and on its own the first time, until it's been seen.
 */
export function GuideLink() {
  const t = useTranslations('Transfers.guide');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let current = true;
    SecureStore.getItemAsync(SEEN_KEY)
      .then((seen) => {
        if (current && seen !== '1') setOpen(true);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);

  const close = () => {
    setOpen(false);
    SecureStore.setItemAsync(SEEN_KEY, '1').catch(() => {});
  };

  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} hitSlop={8}>
        <AppText weight="semibold" size={13} style={{ color: '#7dd3fc' }}>
          {`ⓘ ${t('open')}`}
        </AppText>
      </Pressable>
      <GuideSheet open={open} onClose={close} />
    </>
  );
}

/**
 * What transfer plans are and why: one processing a round, weakest team
 * first, plans tried by priority, mandatory against optional moves, with
 * a worked example of how two plans play out.
 */
function GuideSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('Transfers.guide');
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: insets.bottom }}>
        <ScrollView contentContainerStyle={styles.content}>
          <Grabber />
          <AppText weight="bold" size={20}>
            {t('title')}
          </AppText>
          <AppText size={14} style={styles.text}>
            {t('intro')}
          </AppText>
          <Section title={t('order.title')} text={t('order.text')} />
          <Section title={t('plans.title')} text={t('plans.text')} />
          <Section title={t('mandatory.title')} text={t('mandatory.text')} />

          <View style={styles.example}>
            <AppText weight="bold" size={14}>
              {t('example.title')}
            </AppText>
            <View style={{ gap: 4 }}>
              <AppText weight="bold" size={11} tone="muted" style={styles.upper}>
                {t('example.plan1')}
              </AppText>
              <ExampleMove out="Wilbekin" inn="Larkin" mandatory />
              <ExampleMove out="Mirotić" inn="Vezenkov" mandatory />
              <ExampleMove out="Lessort" inn="Poirier" mandatory={false} />
            </View>
            <View style={{ gap: 4 }}>
              <AppText weight="bold" size={11} tone="muted" style={styles.upper}>
                {t('example.plan2')}
              </AppText>
              <ExampleMove out="Wilbekin" inn="James" mandatory />
            </View>
            {(['case1', 'case2', 'case3'] as const).map((key, index) => (
              <View key={key} style={{ flexDirection: 'row', gap: 8 }}>
                <View style={[styles.step, { backgroundColor: STEP[index].background }]}>
                  <AppText weight="bold" size={11} style={{ color: STEP[index].text }}>
                    {index + 1}
                  </AppText>
                </View>
                <AppText size={14} style={[styles.text, { flex: 1 }]}>
                  {t(`example.${key}`)}
                </AppText>
              </View>
            ))}
          </View>

          <Section title={t('check.title')} text={t('check.text')} />
          <Section title={t('after.title')} text={t('after.text')} />
          <View style={styles.tip}>
            <AppText size={14} style={{ color: '#fde68a' }}>
              {t('tip')}
            </AppText>
          </View>
          <Button label={t('close')} onPress={onClose} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const STEP = [
  { background: 'rgba(34,197,94,0.2)', text: '#86efac' },
  { background: 'rgba(251,191,36,0.2)', text: '#fcd34d' },
  { background: 'rgba(255,255,255,0.1)', text: 'rgba(255,255,255,0.7)' },
];

function Section({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ gap: 4 }}>
      <AppText weight="bold" size={15}>
        {title}
      </AppText>
      <AppText size={14} style={styles.text}>
        {text}
      </AppText>
    </View>
  );
}

function ExampleMove({ out, inn, mandatory }: { out: string; inn: string; mandatory: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <AppText size={12} style={{ width: 12, color: '#fbbf24' }}>
        {mandatory ? '★' : ''}
      </AppText>
      <AppText size={14} style={{ color: 'rgba(255,255,255,0.45)' }}>
        {out}
      </AppText>
      <AppText size={14} style={{ color: 'rgba(255,255,255,0.4)' }}>
        →
      </AppText>
      <AppText weight="semibold" size={14}>
        {inn}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingTop: 0, gap: 16, paddingBottom: 32 },
  text: { color: 'rgba(255,255,255,0.78)', lineHeight: 21 },
  upper: { textTransform: 'uppercase', letterSpacing: 0.6 },
  example: {
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  step: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tip: { borderRadius: radius.sm, backgroundColor: 'rgba(251,191,36,0.1)', paddingHorizontal: 12, paddingVertical: 10 },
});

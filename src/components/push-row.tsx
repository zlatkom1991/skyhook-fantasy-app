import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { AppText, Button, Section } from '@/components/ui';
import { pushAvailable, pushState, type PushState } from '@/features/push/push';
import { useEnablePush } from '@/features/push/use-push';

/**
 * Push in More: on, off in the phone's settings (a way there), or not
 * asked yet (a way to turn it on). Read again each time More shows.
 */
export function PushRow() {
  const t = useTranslations('App.push');
  const enable = useEnablePush();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const available = pushAvailable();

  useFocusEffect(
    useCallback(() => {
      pushState().then(setState);
    }, []),
  );

  return (
    <Section title={t('row')}>
      <View style={{ gap: 10 }}>
        <AppText tone="muted" size={14}>
          {!available ? t('unavailable') : state === 'granted' ? t('on') : state === 'denied' ? t('off') : t('offNow')}
        </AppText>
        {available && state === 'denied' ? (
          <Button label={t('openSettings')} variant="secondary" onPress={() => Linking.openSettings()} />
        ) : null}
        {available && state === 'undetermined' ? (
          <Button
            label={t('enable')}
            loading={busy}
            onPress={async () => {
              setBusy(true);
              await enable(true);
              setState(await pushState());
              setBusy(false);
            }}
          />
        ) : null}
      </View>
    </Section>
  );
}

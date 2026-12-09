import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslations } from 'use-intl';

import { colors } from '@/lib/theme';

export default function TabsLayout() {
  const t = useTranslations('App.tabs');
  return (
    <NativeTabs tintColor={colors.foreground} backgroundColor={colors.background}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Label>{t('more')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="ellipsis.circle.fill" md="more_horiz" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

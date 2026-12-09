import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { AppText, Button } from '@/components/ui';
import { useCompleteOnboardingMutation, useGetCountriesQuery } from '@/features/auth/authApi';
import { useSignOut } from '@/features/auth/use-session';
import { fold } from '@/lib/text';
import { colors, fonts, radius } from '@/lib/theme';

const USERNAME = /^[A-Za-z0-9_-]+$/;

type FieldErrors = { username?: string; country_id?: string };

export default function OnboardingScreen() {
  const t = useTranslations('Onboarding');
  const tApp = useTranslations('App.more');
  const countries = useGetCountriesQuery();
  const [complete, { isLoading }] = useCompleteOnboardingMutation();
  const { signOut } = useSignOut();

  const [username, setUsername] = useState('');
  const [search, setSearch] = useState('');
  const [countryId, setCountryId] = useState<number | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);

  const list = useMemo(() => {
    const query = fold(search.trim());
    const all = countries.data ?? [];
    return query === '' ? all : all.filter((country) => fold(country.name).includes(query));
  }, [countries.data, search]);

  function validate(): FieldErrors {
    const name = username.trim();
    const next: FieldErrors = {};
    if (name.length < 3) next.username = t('validation.minLength');
    else if (name.length > 20) next.username = t('validation.maxLength');
    else if (!USERNAME.test(name)) next.username = t('validation.invalidChars');
    if (countryId === null) next.country_id = t('validation.countryRequired');
    return next;
  }

  async function submit() {
    setFailed(false);
    const next = validate();
    setErrors(next);
    if (next.username || next.country_id || countryId === null) return;
    try {
      await complete({ username: username.trim(), country_id: countryId }).unwrap();
    } catch (error) {
      const fields = (error as { data?: { errors?: Record<string, string[]> } }).data?.errors;
      if (fields) setErrors({ username: fields.username?.[0], country_id: fields.country_id?.[0] });
      else setFailed(true);
    }
  }

  const picked = countries.data?.find((country) => country.id === countryId);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.head}>
        <AppText weight="bold" size={26}>
          {t('title')}
        </AppText>
        <AppText tone="muted" style={{ lineHeight: 21 }}>
          {t('subtitle')}
        </AppText>
      </View>

      <View style={styles.field}>
        <AppText weight="medium" size={14}>
          {t('usernameLabel')}
        </AppText>
        <TextInput
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
          style={styles.input}
          placeholderTextColor={colors.faint}
        />
        {errors.username ? <AppText style={styles.error}>{errors.username}</AppText> : null}
      </View>

      <View style={[styles.field, { flex: 1 }]}>
        <AppText weight="medium" size={14}>
          {t('countryLabel')}
          {picked ? <AppText tone="muted" size={14}>{`  ${picked.name}`}</AppText> : null}
        </AppText>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('countryPlaceholder')}
          placeholderTextColor={colors.faint}
          autoCorrect={false}
          style={styles.input}
        />
        <FlatList
          data={list}
          keyExtractor={(country) => String(country.id)}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          ListEmptyComponent={
            countries.isSuccess ? (
              <AppText tone="muted" style={{ padding: 14 }}>
                {t('countryNotFound')}
              </AppText>
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <Pressable
              onPress={() => setCountryId(item.id)}
              style={[
                styles.country,
                { backgroundColor: index % 2 ? colors.rowAlt : colors.row },
                item.id === countryId && styles.countryPicked,
              ]}>
              <AppText weight={item.id === countryId ? 'semibold' : 'regular'}>{item.name}</AppText>
            </Pressable>
          )}
        />
        {errors.country_id ? <AppText style={styles.error}>{errors.country_id}</AppText> : null}
      </View>

      {failed ? <AppText style={styles.error}>{t('genericError')}</AppText> : null}
      <Button label={t('submit')} onPress={submit} loading={isLoading} />
      <Button label={tApp('signOut')} onPress={signOut} variant="secondary" style={{ backgroundColor: 'transparent', borderWidth: 0 }} textStyle={{ color: colors.muted }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20, gap: 16 },
  head: { gap: 6, marginTop: 16 },
  field: { gap: 8 },
  input: {
    backgroundColor: colors.field,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.foreground,
    fontFamily: fonts.regular,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  list: { borderRadius: radius.md, flex: 1 },
  country: { paddingHorizontal: 14, paddingVertical: 12 },
  countryPicked: { backgroundColor: colors.highlight },
  error: { color: colors.destructive, fontSize: 13 },
});

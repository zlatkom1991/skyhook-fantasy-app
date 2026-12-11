import Ionicons from '@expo/vector-icons/Ionicons';
import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { DIFFICULTY, Swish, useChallengeText, useTimeLeft } from '@/components/challenges/challenge-card';
import { BottomSheet } from '@/components/sheet';
import { AppText, Button } from '@/components/ui';
import { useGetCurrentChallengeQuery } from '@/features/challenges/challengesApi';
import {
  useGetRoundPromptQuery,
  useMarkRoundPromptSeenMutation,
  useSnoozeRoundPromptMutation,
} from '@/features/round-prompt/roundPromptApi';
import { challengeViews } from '@/shared/features/challenges/views';
import type { RoundPrompt } from '@/shared/features/round-prompt/types';
import { useOpenSite } from '@/lib/site';
import { colors, radius } from '@/lib/theme';

// A moment after the screen is in, so it doesn't land on a loading one.
const DELAY_MS = 1200;
const GOLD = '#E9CC7A';

/**
 * Before a round, once (the site's popup): its challenges and the
 * manager's duels in it, on the home screen or a team's. Marked as seen
 * as it opens, so the site and the app don't show it again; "Not this
 * round" stops the duel reminders until the next one.
 */
export function RoundPromptSheet() {
  const pathname = usePathname();
  const where = pathname === '/' || /^\/team\/\d+$/.test(pathname);
  const { data } = useGetRoundPromptQuery();
  const [seen] = useMarkRoundPromptSeenMutation();
  // Kept as it was when it opened (marking it seen changes the query's).
  const [shown, setShown] = useState<RoundPrompt | null>(null);
  const [open, setOpen] = useState(false);

  const due = data?.show === 'modal' && where && shown === null;
  useEffect(() => {
    if (!due || !data) return;
    const timer = setTimeout(() => {
      setShown(data);
      setOpen(true);
      seen('modal');
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [due, data, seen]);

  if (!shown) return null;
  return (
    <BottomSheet visible={open} onClose={() => setOpen(false)}>
      <PromptBody prompt={shown} onClose={() => setOpen(false)} />
    </BottomSheet>
  );
}

function PromptBody({ prompt, onClose }: { prompt: RoundPrompt; onClose: () => void }) {
  const t = useTranslations('RoundPrompt');
  const tChallenges = useTranslations('Challenges');
  const left = useTimeLeft(prompt.round.locks_at);
  const text = useChallengeText();
  const { data: round } = useGetCurrentChallengeQuery();
  const [snooze, { isLoading: snoozing }] = useSnoozeRoundPromptMutation();
  const openSite = useOpenSite();
  const { used, limit, remind } = prompt.duels;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <AppText weight="bold" size={20}>
            {t('title', { round: prompt.round.number })}
          </AppText>
          {left ? (
            <AppText weight="semibold" size={12} style={{ color: '#fca5a5', fontVariant: ['tabular-nums'] }}>
              {t('locksIn', { left })}
            </AppText>
          ) : null}
        </View>
        {prompt.intro ? (
          <AppText tone="muted" size={13}>
            {t('intro')}
          </AppText>
        ) : null}
      </View>

      {round ? (
        <View style={styles.block}>
          <AppText weight="bold" size={11} tone="muted" style={styles.upper}>
            {t('challenges.title')}
          </AppText>
          {challengeViews(round).map((view) => (
            <View key={view.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.pill, { backgroundColor: DIFFICULTY[view.difficulty].background }]}>
                <AppText weight="bold" size={10} style={[styles.upper, { color: DIFFICULTY[view.difficulty].text }]}>
                  {tChallenges(`difficulty.${view.difficulty}`)}
                </AppText>
              </View>
              <AppText weight="semibold" size={13} numberOfLines={1} style={{ flex: 1 }}>
                {text(view.type, view.threshold).title}
              </AppText>
              {view.me?.completed === true ? (
                <AppText weight="bold" style={{ color: '#4ade80' }}>
                  ✓
                </AppText>
              ) : (
                <Swish amount={view.reward} plus />
              )}
            </View>
          ))}
          <AppText size={12} tone="muted" style={{ lineHeight: 17 }}>
            {t('challenges.text', { every: round.streak_every })}
          </AppText>
        </View>
      ) : null}

      <View style={styles.block}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="flash-outline" size={13} color={colors.swish} />
          <AppText weight="bold" size={11} tone="muted" style={styles.upper}>
            {t('duels.title', { used, limit })}
          </AppText>
        </View>
        <AppText size={12} tone="muted" style={{ lineHeight: 17 }}>
          {used > 0 ? t('duels.some', { used, limit }) : t('duels.rival')}
        </AppText>
        {used < limit ? (
          <Button
            label={t('duels.go')}
            onPress={() => {
              onClose();
              openSite('/duels');
            }}
            style={{ backgroundColor: GOLD }}
            textStyle={{ color: '#17130a' }}
          />
        ) : null}
      </View>

      {remind ? (
        <Pressable
          accessibilityRole="button"
          disabled={snoozing}
          onPress={async () => {
            await snooze();
            onClose();
          }}
          hitSlop={8}
          style={{ alignSelf: 'center' }}>
          <AppText size={13} tone="muted" style={{ textDecorationLine: 'underline', textDecorationStyle: 'dotted' }}>
            {t('notNow')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The quieter reminder on a later day (the site's strip): over the team's
 * lineup, while the manager has no duels of their own in the round. Once
 * a round, gone when closed.
 */
export function RoundPromptStrip() {
  const t = useTranslations('RoundPrompt.strip');
  const { data } = useGetRoundPromptQuery();
  const [seen] = useMarkRoundPromptSeenMutation();
  const openSite = useOpenSite();
  const [shown, setShown] = useState<RoundPrompt | null>(null);
  const [closed, setClosed] = useState(false);
  const left = useTimeLeft(shown?.round.locks_at ?? null);

  // Taken as it first comes, and marked as seen once shown.
  if (data?.show === 'strip' && shown === null) setShown(data);
  useEffect(() => {
    if (shown) seen('strip');
  }, [shown, seen]);

  if (!shown || closed) return null;
  return (
    <View style={styles.strip}>
      <View style={[styles.stripDot]} />
      <AppText size={13} style={{ flex: 1 }}>
        {t('text', { used: shown.duels.used, limit: shown.duels.limit, round: shown.round.number, left: left ?? '' })}
      </AppText>
      <Pressable accessibilityRole="link" onPress={() => openSite('/duels')} hitSlop={8}>
        <AppText weight="bold" size={13} style={{ textDecorationLine: 'underline' }}>
          {t('go')}
        </AppText>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t('close')} onPress={() => setClosed(true)} hitSlop={10}>
        <Ionicons name="close" size={18} color="rgba(255,255,255,0.55)" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  upper: { textTransform: 'uppercase', letterSpacing: 0.8 },
  block: {
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  pill: { width: 64, alignItems: 'center', borderRadius: 4, paddingVertical: 2 },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(91,116,230,0.4)',
    backgroundColor: 'rgba(91,116,230,0.12)',
  },
  stripDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.swish },
});

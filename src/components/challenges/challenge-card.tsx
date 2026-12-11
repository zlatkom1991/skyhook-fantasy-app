import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNow, useTranslations } from 'use-intl';

import { AppText, Button } from '@/components/ui';
import type { ChallengeDifficulty, CurrentChallenge, RoundChallenges } from '@/shared/features/challenges/types';
import { challengeViews, focusIndex, roundDone } from '@/shared/features/challenges/views';
import { colors, radius } from '@/lib/theme';

const GOLD = '#E9CC7A';

// Each difficulty's color, on its tab, its dot and its pill.
export const DIFFICULTY: Record<ChallengeDifficulty, { color: string; background: string; text: string }> = {
  easy: { color: '#4ade80', background: 'rgba(74,222,128,0.15)', text: '#86efac' },
  medium: { color: '#fbbf24', background: 'rgba(251,191,36,0.15)', text: '#fcd34d' },
  hard: { color: '#f87171', background: 'rgba(248,113,113,0.15)', text: '#fca5a5' },
};

/** A challenge's words: its title and what it asks, by kind and bar (the site's useChallengeText). */
export function useChallengeText() {
  const t = useTranslations('Challenges.types');
  return (type: string, threshold: number) => ({
    title: t.has(`${type}.title`) ? t(`${type}.title`, { n: threshold }) : type,
    description: t.has(`${type}.description`) ? t(`${type}.description`, { n: threshold }) : '',
  });
}

/** How long until a time, short: "2 d 4 h", "3 h 10 min", "8 min". */
export function useTimeLeft(iso: string | null): string | null {
  const t = useTranslations('Challenges');
  const now = useNow({ updateInterval: 60_000 });
  if (!iso) return null;
  const minutes = Math.max(0, Math.round((new Date(iso).getTime() - now.getTime()) / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return t('left.days', { days, hours });
  if (hours > 0) return t('left.hours', { hours, minutes: minutes % 60 });
  return t('left.minutes', { minutes });
}

/** An amount of Swish: "+50" with the Swish dot. */
export function Swish({ amount, plus = false, size = 13 }: { amount: number; plus?: boolean; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <AppText weight="bold" size={size} style={{ fontVariant: ['tabular-nums'] }}>
        {`${plus ? '+' : ''}${amount}`}
      </AppText>
      <View style={[styles.swishDot, { width: size * 0.6, height: size * 0.6, borderRadius: size * 0.3 }]} />
    </View>
  );
}

/** The round's challenges as dots in their colors, filled once done. */
export function ChallengeDots({ views }: { views: CurrentChallenge[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {views.map((view) => {
        const color = DIFFICULTY[view.difficulty].color;
        const done = view.me?.completed === true;
        return (
          <View
            key={view.id}
            style={[
              styles.dot,
              done ? { backgroundColor: color } : { borderWidth: 1.5, borderColor: color },
              view.me?.completed === false && { opacity: 0.4 },
            ]}
          />
        );
      })}
    </View>
  );
}

/** The three as tabs: easy, medium, hard, a check once done. */
export function ChallengeTabs({
  views,
  picked,
  onPick,
}: {
  views: CurrentChallenge[];
  picked: number;
  onPick: (index: number) => void;
}) {
  const t = useTranslations('Challenges');
  return (
    <View accessibilityRole="tablist" accessibilityLabel={t('tabsLabel')} style={styles.tabs}>
      {views.map((view, index) => {
        const on = index === picked;
        return (
          <Pressable
            key={view.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onPick(index)}
            style={[styles.tab, on && styles.tabOn]}>
            <View style={[styles.dot, { backgroundColor: DIFFICULTY[view.difficulty].color }]} />
            <AppText weight="semibold" size={12} tone={on ? 'default' : 'muted'} style={{ textTransform: 'capitalize' }}>
              {t(`difficulty.${view.difficulty}`)}
            </AppText>
            {view.me?.completed === true ? (
              <AppText weight="bold" size={12} style={{ color: '#4ade80' }}>
                ✓
              </AppText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The round's challenges in full, as the site's card: a tab each, the
 * picked one's ask, its reward, the time left (or how far along while the
 * round is played), how many did it, the streak with its bonuses, and the
 * way to the lineup.
 */
export function ChallengeCard({ round, onNavigate }: { round: RoundChallenges; onNavigate?: () => void }) {
  const t = useTranslations('Challenges');
  const views = challengeViews(round);
  const [picked, setPicked] = useState(() => focusIndex(views));
  const challenge = views[Math.min(picked, views.length - 1)];
  const text = useChallengeText()(challenge.type, challenge.threshold);
  const left = useTimeLeft(round.locks_at);
  const me = challenge.me;
  const live = round.status === 'locked';
  const progress = me?.progress ?? null;
  const yesNo = challenge.threshold === 1 && challenge.type !== 'top_percent';
  const recent = [...(me?.recent ?? [])].slice(0, 5).reverse();

  return (
    <View style={{ gap: 12 }}>
      {views.length > 1 ? <ChallengeTabs views={views} picked={picked} onPick={setPicked} /> : null}
      <View style={{ gap: 4 }}>
        <AppText weight="bold" size={18}>
          {text.title}
        </AppText>
        <AppText size={13} style={{ color: 'rgba(255,255,255,0.72)', lineHeight: 19 }}>
          {text.description}
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Tile label={t('reward')}>
          <Swish amount={challenge.reward} size={14} />
        </Tile>
        <Tile label={live ? t('status.live') : t('until')}>
          <AppText weight="bold" size={14} style={live ? { color: '#f87171', textTransform: 'uppercase' } : undefined}>
            {live ? t('status.liveShort') : (left ?? '—')}
          </AppText>
        </Tile>
        <Tile label={t('completion')}>
          <AppText weight="bold" size={14}>
            {challenge.completion === null ? '—' : `${challenge.completion}%`}
          </AppText>
        </Tile>
      </View>

      {live && challenge.live && progress !== null && !yesNo ? (
        <View style={{ gap: 6 }}>
          <View style={styles.between}>
            <AppText size={12} tone="muted">
              {t('progress')}
            </AppText>
            <AppText weight="bold" size={12} style={{ fontVariant: ['tabular-nums'] }}>
              {`${progress} / ${challenge.threshold}`}
            </AppText>
          </View>
          <View style={styles.bar}>
            <View style={[styles.fill, { width: `${Math.min(100, (progress / challenge.threshold) * 100)}%` }]} />
          </View>
        </View>
      ) : null}

      {me ? (
        <View style={{ gap: 6 }}>
          <View style={styles.between}>
            <AppText size={12} tone="muted">
              {t('streak', { count: me.streak })}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Swish amount={round.streak_bonus} plus size={12} />
              <AppText size={12} tone="muted">
                {t('streakEvery', { every: round.streak_every })}
              </AppText>
            </View>
          </View>
          {views.length > 1 ? (
            <View style={styles.between}>
              <AppText size={12} tone="muted">
                {t('sweepShort')}
              </AppText>
              <Swish amount={round.sweep_bonus} plus size={12} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {recent.map((row) => (
              <View
                key={row.round}
                accessibilityLabel={t(roundDone(row) ? 'recentDoneOf' : 'recentMissed', {
                  round: row.round,
                  done: row.completed,
                  of: row.challenges,
                })}
                style={[styles.recent, { backgroundColor: roundDone(row) ? GOLD : 'rgba(255,255,255,0.15)' }]}
              />
            ))}
            {Array.from({ length: 5 - recent.length }, (_, index) => (
              <View key={`empty-${index}`} style={[styles.recent, { backgroundColor: 'rgba(255,255,255,0.05)' }]} />
            ))}
            <View style={[styles.recent, styles.recentNow]} />
          </View>
        </View>
      ) : null}

      {me?.has_team && me.team_id !== null ? (
        <Button
          label={t('toLineup')}
          variant="secondary"
          onPress={() => {
            onNavigate?.();
            router.push({ pathname: '/team/[id]', params: { id: me.team_id ?? 0 } });
          }}
        />
      ) : (
        <AppText tone="muted" size={12}>
          {t('noTeam')}
        </AppText>
      )}
    </View>
  );
}

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.tile}>
      <AppText size={11} tone="muted" numberOfLines={1}>
        {label}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  swishDot: { backgroundColor: colors.swish },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.05)' },
  tab: { flex: 1, height: 32, borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tabOn: { backgroundColor: 'rgba(255,255,255,0.1)' },
  tile: { flex: 1, minWidth: 0, gap: 2, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.05)' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bar: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: GOLD },
  recent: { flex: 1, height: 6, borderRadius: 3 },
  recentNow: { borderWidth: 1, borderStyle: 'dashed', borderColor: GOLD, backgroundColor: 'rgba(233,204,122,0.2)' },
});

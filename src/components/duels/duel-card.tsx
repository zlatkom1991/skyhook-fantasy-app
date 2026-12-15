import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useTimeLeft } from '@/components/challenges/challenge-card';
import { AppText } from '@/components/ui';
import type { DuelManager, DuelsOverview, DuelTeam, MyDuel } from '@/shared/features/duels/types';
import { colors, radius } from '@/lib/theme';
import { GOLD, ManagerLine, Stake } from './duel-parts';

/** A score as the site shows it: one decimal, or a dash before it counts. */
const fmtScore = (score: number | null) => (score === null ? '—' : score.toFixed(1));

/**
 * One of your duels this round, as the site's card: a line saying what
 * kind it is (the rival of the round in gold) with its state on the
 * right (the stake and the lock before it, Live while played, the result
 * once over), over two rows, you and them. One still waiting for an
 * opponent is a single quiet line, with a way to withdraw it.
 */
export function DuelCard({
  duel,
  me,
  round,
  onWithdraw,
  busy,
}: {
  duel: MyDuel;
  me: DuelManager;
  round: NonNullable<DuelsOverview['round']>;
  onWithdraw: (duel: MyDuel) => void;
  busy: boolean;
}) {
  const t = useTranslations('Duels');
  const left = useTimeLeft(round.status === 'upcoming' ? round.locks_at : null);
  const rival = duel.kind === 'rival';
  const waiting = duel.status === 'queued' || duel.status === 'open';
  const settled = duel.status === 'settled';
  const live = duel.status === 'matched' && round.status === 'locked';
  const played = live || settled;
  const mine = played ? (duel.mine.score ?? 0) : null;
  const theirs = played ? (duel.opponent?.score ?? 0) : null;

  if (waiting && !duel.opponent) {
    return (
      <View style={[styles.strip, styles.waiting]}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={styles.inline}>
            <AppText weight="semibold" size={13}>
              {t(`kinds.${duel.kind}`)}
            </AppText>
            <Stake stake={duel.stake} />
          </View>
          <AppText size={12} tone="muted">
            {duel.status === 'queued' ? t('list.waitingQuick') : t('list.waitingOpen')}
          </AppText>
        </View>
        {duel.cancellable ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => onWithdraw(duel)}
            style={({ pressed }) => [styles.withdraw, (pressed || busy) && { opacity: 0.6 }]}>
            <AppText weight="semibold" size={12}>
              {t('card.withdraw')}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const result = duel.result;
  const tone = result === 'win' ? colors.scoreHigh : result === 'loss' ? colors.scoreLow : 'rgba(255,255,255,0.8)';
  const points = duel.points ?? 0;

  let state: React.ReactNode;
  if (settled) {
    const outcome = t(`card.${result === 'win' ? 'won' : result === 'loss' ? 'lost' : 'drawn'}`);
    const swish =
      duel.stake > 0
        ? ` · ${
            result === 'win'
              ? t('card.pot', { swish: duel.stake * 2 })
              : result === 'loss'
                ? t('card.lostStake', { swish: duel.stake })
                : t('card.stakeBackShort')
          }`
        : '';
    state = (
      <AppText weight="bold" size={12} style={{ color: tone }}>
        {`${outcome} · ${t('card.pts', { points: `${points > 0 ? '+' : ''}${points}` })}${swish}`}
      </AppText>
    );
  } else if (duel.status === 'refunded') {
    state = (
      <AppText size={12} tone="faint">
        {t('card.refunded')}
        {duel.stake > 0 ? ` · ${t('card.stakeBack', { stake: duel.stake })}` : ''}
      </AppText>
    );
  } else if (live) {
    state = (
      <View style={styles.inline}>
        <View style={styles.liveDot} />
        <AppText weight="bold" size={12} style={{ color: '#f87171' }}>
          {t('card.live')}
        </AppText>
        {duel.stake > 0 ? <Stake stake={duel.stake} size={12} /> : null}
      </View>
    );
  } else if (rival && !duel.opponent) {
    state = (
      <AppText size={12} tone="faint">
        {t('list.drawn')}
      </AppText>
    );
  } else {
    state = (
      <View style={styles.inline}>
        {duel.stake > 0 ? <Stake stake={duel.stake} size={12} /> : null}
        {left ? (
          <AppText size={12} tone="faint">
            {t('card.locksIn')}{' '}
            <AppText weight="bold" size={12} style={{ fontVariant: ['tabular-nums'] }}>
              {left}
            </AppText>
          </AppText>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ gap: 4 }}>
      <View style={[styles.inline, { paddingHorizontal: 2, paddingBottom: 2 }]}>
        {rival ? <Ionicons name="flash" size={13} color={GOLD} /> : null}
        <AppText weight="bold" size={12} style={{ color: rival ? GOLD : colors.muted }}>
          {t(`kinds.${duel.kind}`)}
        </AppText>
        <View style={{ marginLeft: 'auto' }}>{state}</View>
      </View>
      <Side manager={me} team={duel.mine.team} score={mine} behind={played && (mine ?? 0) < (theirs ?? 0)} mine />
      {duel.opponent ? (
        <Side
          manager={duel.opponent.manager}
          team={duel.opponent.team}
          score={theirs}
          behind={played && (theirs ?? 0) < (mine ?? 0)}
          mine={false}
        />
      ) : (
        <View style={styles.strip}>
          <View style={styles.unknown}>
            <AppText weight="bold" size={12} tone="muted">
              ?
            </AppText>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText weight="bold" size={14} tone="muted">
              {t('list.rival')}
            </AppText>
            <AppText size={12} tone="faint">
              {t('list.nearLevel')}
            </AppText>
          </View>
          <AppText weight="bold" size={16} tone="faint">
            —
          </AppText>
        </View>
      )}
    </View>
  );
}

/** One side of a duel: the manager and their team (your own opens it), the points. */
function Side({
  manager,
  team,
  score,
  behind,
  mine,
}: {
  manager: DuelManager;
  team: DuelTeam | null;
  score: number | null;
  behind: boolean;
  mine: boolean;
}) {
  const body = (
    <>
      <ManagerLine manager={manager} team={team} faded={behind} />
      <AppText
        weight="bold"
        size={16}
        style={{ fontVariant: ['tabular-nums'], color: behind ? 'rgba(255,255,255,0.55)' : colors.foreground }}>
        {fmtScore(score)}
      </AppText>
    </>
  );
  if (!mine || !team) return <View style={styles.strip}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/team/[id]', params: { id: team.id } })}
      style={({ pressed }) => [styles.strip, pressed && { opacity: 0.7 }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.row,
  },
  waiting: { paddingVertical: 10 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  withdraw: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' },
  unknown: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { Swish } from '@/components/challenges/challenge-card';
import { AppText, Section } from '@/components/ui';
import { DIVISIONS, DUEL_POINTS, STAKES, divisionRange } from '@/shared/features/duels/divisions';
import type { DuelsOverview, DuelStake } from '@/shared/features/duels/types';
import { colors, radius } from '@/lib/theme';
import { Chips, Fact, StakeChip } from './duel-new';
import { DivisionBadge, GOLD, ManagerLine, Stake } from './duel-parts';

/**
 * Your duels season: your division and its points, the way to the next
 * one, your record and streak, the Swish duels brought, how duels work
 * behind the (i).
 */
export function DuelSeason({ me, onHelp }: { me: NonNullable<DuelsOverview['me']>; onHelp: () => void }) {
  const t = useTranslations('Duels');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const next = me.next;
  const toNext = next ? next.points - me.points : null;

  return (
    <Section>
      <View style={styles.head}>
        <AppText weight="semibold" size={17}>
          {t('season.title')}
        </AppText>
        <AppText tone="muted" size={13} style={{ flex: 1 }}>
          {`${t(`divisions.${me.division}`)} · ${t('season.rank', { rank: number(me.rank) })}`}
        </AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t('season.info')} onPress={onHelp} hitSlop={8}>
          <Ionicons name="information-circle-outline" size={20} color={colors.muted} />
        </Pressable>
      </View>

      <View style={styles.facts}>
        <Fact label={t('cards.division')}>
          <View style={styles.inline}>
            <DivisionBadge division={me.division} size={18} />
            <AppText weight="bold" size={14}>
              {t(`divisions.${me.division}`)}
            </AppText>
            <AppText size={12} tone="muted">
              {t('cards.pointsValue', { points: number(me.points) })}
            </AppText>
          </View>
        </Fact>
        <Fact label={next ? t('cards.toNext', { division: t(`divisions.${next.division}`) }) : t('cards.top')}>
          {next && toNext != null ? (
            <View style={{ gap: 5 }}>
              <AppText weight="bold" size={14}>
                {`${number(toNext)} `}
                <AppText size={12} tone="muted">
                  {t('cards.pts')}
                </AppText>
              </AppText>
              <View style={styles.bar}>
                <View style={[styles.fill, { width: `${Math.min(100, Math.round((me.points / next.points) * 100))}%` }]} />
              </View>
              <AppText size={11} tone="faint">
                {t('cards.toNextHint', {
                  points: number(me.points),
                  next: number(next.points),
                  wins: Math.ceil(toNext / DUEL_POINTS.win),
                })}
              </AppText>
            </View>
          ) : (
            number(me.points)
          )}
        </Fact>
        <Fact label={t('cards.record')}>
          <View style={{ gap: 2 }}>
            <AppText weight="bold" size={14}>{`${me.wins}–${me.losses}–${me.draws}`}</AppText>
            <AppText size={11} tone="faint">
              {t('cards.streak', { streak: me.streak, best: me.best_streak })}
            </AppText>
          </View>
        </Fact>
        <Fact label={t('cards.swish')}>
          <AppText
            weight="bold"
            size={14}
            style={{ color: me.swish_net > 0 ? colors.scoreHigh : me.swish_net < 0 ? colors.scoreLow : colors.foreground }}>
            {`${me.swish_net > 0 ? '+' : ''}${number(me.swish_net)}`}
          </AppText>
        </Fact>
      </View>
    </Section>
  );
}

/** The board: duels put up by others, by stake: the manager with their team, the stake, taking it. */
export function DuelBoard({
  data,
  onTake,
}: {
  data: DuelsOverview;
  onTake: (duel: DuelsOverview['board'][number]) => void;
}) {
  const t = useTranslations('Duels.board');
  const tDivisions = useTranslations('Duels.divisions');
  const [filter, setFilter] = useState<'all' | DuelStake>('all');
  const rows = data.board.filter((row) => filter === 'all' || row.stake === filter);
  const open = data.round?.open ?? false;

  return (
    <Section title={t('title')} meta={t('hint')}>
      <Chips<'all' | DuelStake>
        label={t('title')}
        options={['all', ...STAKES]}
        picked={filter}
        onPick={setFilter}
        render={(value) =>
          value === 'all' ? (
            <AppText weight="semibold" size={12}>
              {t('allStakes')}
            </AppText>
          ) : (
            <StakeChip stake={value} />
          )
        }
      />
      {rows.length === 0 ? (
        <AppText size={14} tone="faint" style={{ textAlign: 'center', paddingVertical: 12 }}>
          {t('empty')}
        </AppText>
      ) : (
        <View style={{ gap: 4 }}>
          {rows.map((row) => (
            <View key={row.id} style={styles.boardRow}>
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <ManagerLine manager={row.manager} team={row.team} />
                <View style={[styles.inline, { paddingLeft: 38 }]}>
                  <DivisionBadge division={row.manager.division} size={13} />
                  <AppText size={11} tone="faint">
                    {`${tDivisions(row.manager.division)} · ${row.manager.points}`}
                  </AppText>
                </View>
              </View>
              <Stake stake={row.stake} />
              {open ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onTake(row)}
                  style={({ pressed }) => [styles.take, pressed && { opacity: 0.8 }]}>
                  <AppText weight="bold" size={12} style={{ color: colors.background }}>
                    {t('take')}
                  </AppText>
                </Pressable>
              ) : (
                <AppText size={12} tone="faint">
                  {t('locked')}
                </AppText>
              )}
            </View>
          ))}
        </View>
      )}
    </Section>
  );
}

/** The divisions, three by two: each badge, its points and season reward; yours lit, the ones below it faded. */
export function DuelDivisions({ data }: { data: DuelsOverview }) {
  const t = useTranslations('Duels');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const mine = DIVISIONS.findIndex((row) => row.key === data.me?.division);

  return (
    <Section title={t('ladder.title')}>
      <AppText size={12} tone="muted" style={{ marginTop: -6 }}>
        {t('ladder.hint')}
      </AppText>
      <View style={styles.ladder}>
        {DIVISIONS.map((division, index) => {
          const here = index === mine;
          const range = divisionRange(index);
          return (
            <View
              key={division.key}
              accessibilityLabel={here ? t('ladder.here') : undefined}
              style={[styles.rung, here && styles.rungHere, mine > -1 && index < mine && { opacity: 0.55 }]}>
              <DivisionBadge division={division.key} size={36} />
              <AppText weight="bold" size={13} style={here ? { color: GOLD } : undefined}>
                {t(`divisions.${division.key}`)}
              </AppText>
              <AppText size={11} tone="faint" style={{ textAlign: 'center' }}>
                {division.key === 'legend'
                  ? t('ladder.legend')
                  : range.to != null
                    ? t('ladder.range', { from: number(range.from), to: number(range.to) })
                    : t('ladder.from', { from: number(range.from) })}
              </AppText>
              {division.reward > 0 ? (
                <Swish amount={division.reward} size={11} />
              ) : (
                <AppText size={11} tone="faint">
                  {t('ladder.noReward')}
                </AppText>
              )}
            </View>
          );
        })}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  bar: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: GOLD },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: 10,
    backgroundColor: colors.row,
  },
  take: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.foreground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ladder: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rung: { width: '31.5%', alignItems: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 4, borderRadius: radius.md },
  rungHere: { borderWidth: 1, borderColor: 'rgba(233,204,122,0.35)', backgroundColor: 'rgba(233,204,122,0.07)' },
});

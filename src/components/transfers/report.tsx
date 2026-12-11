import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { AppText } from '@/components/ui';
import { useGetLeagueTransfersQuery, useGetTransferPlansQuery } from '@/features/transfers/transfersApi';
import { formatCredits } from '@/shared/features/players/credits';
import { listPlayerName } from '@/shared/features/players/player-name';
import type {
  LeagueTransfers,
  TransferMove,
  TransferPlan,
  TransferPlayer,
} from '@/shared/features/transfers/types';
import { colors, radius } from '@/lib/theme';

// How a plan went, as a small dot beside its name.
const PLAN_DOT: Record<TransferPlan['status'], string> = {
  executed: '#4ade80',
  failed: '#f87171',
  not_tried: 'rgba(255,255,255,0.3)',
  pending: 'rgba(255,255,255,0.3)',
};

/**
 * A processed round, as the site's team page shows it: how the team's
 * own plans went (which went through, which move didn't and why, its
 * place in line), then the league's transfers team by team, in the
 * order they went.
 */
export function ProcessedRound({
  teamId,
  leagueId,
  roundId,
}: {
  teamId: number;
  leagueId: number | null;
  roundId: number;
}) {
  const t = useTranslations('Transfers');
  const { data: overview } = useGetTransferPlansQuery({ teamId, roundId });
  const { data: league } = useGetLeagueTransfersQuery(
    { leagueId: leagueId ?? 0, roundId },
    { skip: leagueId === null },
  );

  if (!overview) return <ActivityIndicator color={colors.muted} style={{ marginTop: 24 }} />;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 10 }}>
        {overview.run?.place != null ? (
          <AppText size={14} style={{ color: 'rgba(255,255,255,0.8)' }}>
            {t('report.place', { place: overview.run.place, teams: overview.run.teams })}
          </AppText>
        ) : null}
        {overview.plans.length === 0 ? (
          <AppText tone="muted" size={14}>
            {t('report.none')}
          </AppText>
        ) : null}
        {overview.plans.map((plan) => (
          <View key={plan.id} style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.dot, { backgroundColor: PLAN_DOT[plan.status] }]} />
              <AppText weight="bold" size={14}>
                {t(`report.plan.${plan.status}`, { number: plan.priority })}
              </AppText>
            </View>
            {plan.moves.map((move) => (
              <MoveLine key={move.position} move={move} />
            ))}
          </View>
        ))}
      </View>

      {league && league.round ? (
        <View style={{ gap: 8 }}>
          <View style={{ gap: 2 }}>
            <AppText weight="bold" size={14} style={styles.upper}>
              {t('league.title')}
            </AppText>
            <AppText tone="muted" size={12}>
              {t('league.hint')}
            </AppText>
          </View>
          {league.teams.length === 0 ? (
            <AppText tone="muted" size={14}>
              {t('league.nobodyMoved')}
            </AppText>
          ) : (
            league.teams.map((row) => <TeamRow key={row.team.id} row={row} />)
          )}
        </View>
      ) : null}
    </View>
  );
}

/** "★ G Wilbekin → Larkin": one move of a plan, what became of it under it. */
function MoveLine({ move }: { move: TransferMove }) {
  const t = useTranslations('Transfers');
  const done = move.status === 'done';
  const reason =
    move.reason === 'taken'
      ? move.reason_team
        ? t('report.reason.taken', { team: move.reason_team.name })
        : t('report.reason.takenUnknown')
      : move.reason
        ? t(`report.reason.${move.reason}`)
        : null;
  return (
    <View style={{ gap: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <AppText size={11} style={{ width: 12, color: '#fbbf24' }}>
          {move.is_mandatory ? '★' : ''}
        </AppText>
        <Prefix side={move.sell} />
        <AppText size={13} numberOfLines={1} style={{ color: 'rgba(255,255,255,0.45)', flexShrink: 1 }}>
          {listPlayerName(move.sell.name)}
        </AppText>
        <AppText size={13} style={{ color: 'rgba(255,255,255,0.4)' }}>
          →
        </AppText>
        <AppText
          weight="semibold"
          size={13}
          numberOfLines={1}
          style={{ flexShrink: 1, color: done ? '#ffffff' : 'rgba(255,255,255,0.5)' }}>
          {listPlayerName(move.buy.name)}
        </AppText>
      </View>
      {move.status !== 'pending' ? (
        <AppText size={12} style={{ marginLeft: 18, color: move.status === 'failed' ? '#fca5a5' : 'rgba(255,255,255,0.55)' }}>
          {t(`report.move.${move.status}`) + (reason ? `: ${reason}` : '')}
        </AppText>
      ) : null}
    </View>
  );
}

function Prefix({ side }: { side: TransferPlayer }) {
  const t = useTranslations('Transfers');
  return (
    <AppText weight="bold" size={12} style={{ width: 20, color: 'rgba(255,255,255,0.55)' }}>
      {side.kind === 'coach' ? t('short.coach') : side.position ? t(`short.${side.position}`) : ''}
    </AppText>
  );
}

/** A team's transfers that round: its place in line, its credits before and after, each move. */
function TeamRow({ row }: { row: LeagueTransfers['teams'][number] }) {
  const t = useTranslations('Transfers.league');
  return (
    <View style={[styles.team, row.team.mine && styles.mine]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={styles.order}>
          <AppText weight="bold" size={12} tone="muted">
            {row.order}
          </AppText>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText weight="bold" size={14} numberOfLines={1}>
            {row.team.name}
          </AppText>
          {row.team.manager ? (
            <AppText tone="muted" size={12} numberOfLines={1}>
              {row.team.manager}
            </AppText>
          ) : null}
        </View>
        {row.budget_before != null && row.budget_after != null ? (
          <View style={{ alignItems: 'flex-end' }}>
            <AppText weight="semibold" size={9} tone="muted" style={styles.upper}>
              {t('credits')}
            </AppText>
            <AppText weight="bold" size={13} style={{ fontVariant: ['tabular-nums'] }}>
              <AppText size={13} tone="muted">{`${formatCredits(row.budget_before)} → `}</AppText>
              {formatCredits(row.budget_after)}
            </AppText>
          </View>
        ) : null}
      </View>
      {row.moves.length === 0 ? (
        <AppText tone="muted" size={13} style={{ marginLeft: 34 }}>
          {t('none')}
        </AppText>
      ) : (
        row.moves.map((move) => (
          <View key={`${move.sell.id}-${move.buy.id}`} style={styles.move}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Prefix side={move.sell} />
              <AppText size={13} numberOfLines={1} style={{ flex: 1, color: 'rgba(255,255,255,0.45)' }}>
                {listPlayerName(move.sell.name)}
              </AppText>
              {move.sell_price != null ? (
                <AppText size={12} style={{ color: 'rgba(255,255,255,0.45)', fontVariant: ['tabular-nums'] }}>
                  {`+${formatCredits(move.sell_price)}`}
                </AppText>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Prefix side={move.buy} />
              <AppText weight="bold" size={14} numberOfLines={1} style={{ flex: 1 }}>
                {listPlayerName(move.buy.name)}
              </AppText>
              {move.buy_price != null ? (
                <AppText weight="semibold" size={12} style={{ fontVariant: ['tabular-nums'] }}>
                  {`−${formatCredits(move.buy_price)}`}
                </AppText>
              ) : null}
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  upper: { textTransform: 'uppercase', letterSpacing: 0.5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: {
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  team: {
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  mine: { borderWidth: 1, borderColor: 'rgba(56,189,248,0.6)', backgroundColor: 'rgba(56,189,248,0.05)' },
  order: { width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' },
  move: { gap: 2, padding: 8, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.04)' },
});

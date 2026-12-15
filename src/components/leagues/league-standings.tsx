import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { Chips } from '@/components/duels/duel-new';
import { AppText, Section } from '@/components/ui';
import type { LeagueStandings, LeagueStandingsRow } from '@/shared/features/leagues/types';
import { colors, radius } from '@/lib/theme';
import { Cell, Heads, RoundPills, TableRow, useOpenTeam } from './league-parts';

export type TableView = {
  roundId: number | null;
  setRoundId: (roundId: number | null) => void;
  search: string;
  setSearch: (search: string) => void;
  setPage: (page: number) => void;
};

/**
 * The league's standings (the site's): the season total or one round,
 * searchable by team or manager, a page at a time, with your own teams
 * below wherever they stand. While a round is on the places are
 * provisional.
 */
export function LeagueStandingsSection({ data, table }: { data: LeagueStandings; table: TableView }) {
  const t = useTranslations('League');
  const totalView = table.roundId === null;
  const live = data.live_round ?? null;
  // Only your teams not in the rows shown already.
  const mine = data.my_standings.filter((row) => !data.standings.some((shown) => shown.team.id === row.team.id));

  return (
    <Section title={t('standings')} meta={t('teamsCount', { count: data.league.teams_count })}>
      {live ? (
        <AppText size={12} tone="muted" style={{ marginTop: -4 }}>
          {t('standingsLiveHint', { number: live.round_number })}
        </AppText>
      ) : null}

      <Chips<'total' | 'round'>
        label={t('view')}
        options={['total', 'round']}
        picked={totalView ? 'total' : 'round'}
        onPick={(option) => table.setRoundId(option === 'total' ? null : (data.rounds[0]?.id ?? null))}
        render={(option) => (
          <AppText weight="semibold" size={12} style={{ textTransform: 'uppercase' }}>
            {t(`views.${option}`)}
          </AppText>
        )}
      />
      {!totalView ? (
        <RoundPills
          rounds={data.rounds.map((round) => ({
            id: round.id,
            label: t('roundLabel', { number: round.round_number }),
            live: round.live,
          }))}
          picked={table.roundId}
          onPick={table.setRoundId}
        />
      ) : null}
      <View style={styles.search}>
        <Ionicons name="search" size={15} color={colors.faint} />
        <TextInput
          value={table.search}
          onChangeText={table.setSearch}
          placeholder={t('searchPlaceholder')}
          placeholderTextColor={colors.faint}
          accessibilityLabel={t('searchPlaceholder')}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          style={styles.input}
        />
      </View>

      {data.standings.length === 0 ? (
        <AppText tone="muted" size={14}>
          {t('empty')}
        </AppText>
      ) : (
        <Rows rows={data.standings} data={data} totalView={totalView} />
      )}

      {data.last_page > 1 ? (
        <View style={styles.pager}>
          <PageButton icon="chevron-back" disabled={data.page <= 1} onPress={() => table.setPage(data.page - 1)} />
          <AppText size={12} tone="muted" style={{ flex: 1, textAlign: 'center' }}>
            {t('pageSummary', {
              from: (data.page - 1) * data.per_page + 1,
              to: (data.page - 1) * data.per_page + data.standings.length,
              total: data.matches,
            })}
          </AppText>
          <PageButton
            icon="chevron-forward"
            disabled={data.page >= data.last_page}
            onPress={() => table.setPage(data.page + 1)}
          />
        </View>
      ) : null}

      {mine.length > 0 ? (
        <View style={{ gap: 6 }}>
          <AppText weight="bold" size={12} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
            {t('myPosition')}
          </AppText>
          <Rows rows={mine} data={data} totalView={totalView} heads={false} />
        </View>
      ) : null}
    </Section>
  );
}

/** The table's rows: place, team and manager, the round's points (season view), the total. */
function Rows({
  rows,
  data,
  totalView,
  heads = true,
}: {
  rows: LeagueStandingsRow[];
  data: LeagueStandings;
  totalView: boolean;
  heads?: boolean;
}) {
  const t = useTranslations('League');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const openTeam = useOpenTeam();
  const liveNumber = data.live_round?.round_number ?? null;
  const roundNumber = liveNumber ?? data.last_round_number;

  return (
    <View style={{ gap: 6 }}>
      {heads ? (
        <Heads
          first={t('columns.team')}
          columns={[
            ...(totalView
              ? [
                  {
                    label: roundNumber ? t('columns.round', { number: roundNumber }) : t('columns.lastRound'),
                    live: liveNumber !== null,
                  },
                ]
              : []),
            {
              label: totalView ? t('columns.total') : t('columns.round', { number: data.round?.round_number ?? '' }),
              width: 52,
            },
          ]}
        />
      ) : null}
      {rows.map((row, index) => {
        const round = row.live_points ?? row.round_points;
        return (
          <TableRow
            key={row.team.id}
            rank={row.rank}
            team={row.team}
            manager={row.team.manager}
            mine={row.mine}
            striped={index % 2 === 0}
            onPress={() => openTeam(row.team.id, row.mine)}>
            {totalView ? <Cell>{round === null ? '—' : number(round)}</Cell> : null}
            <Cell strong width={52}>
              {number(row.points)}
            </Cell>
          </TableRow>
        );
      })}
    </View>
  );
}

function PageButton({
  icon,
  disabled,
  onPress,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.page, (disabled || pressed) && { opacity: 0.4 }]}>
      <Ionicons name={icon} size={16} color={colors.foreground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.field,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  input: { flex: 1, color: colors.foreground, fontFamily: 'Geist_400Regular', fontSize: 14 },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  page: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.row,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

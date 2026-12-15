import { Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { TeamJersey } from '@/components/duels/duel-parts';
import { AppText, Section } from '@/components/ui';
import type { H2hLeague, H2hSide } from '@/shared/features/leagues/types';
import { colors, radius } from '@/lib/theme';
import { Cell, Heads, RoundPills, TableRow, useOpenTeam } from './league-parts';

/**
 * A Head-to-Head league (the site's section): one round's pairings with a
 * round picker (the current one first), then the table by wins.
 */
export function H2hSections({ data, onRound }: { data: H2hLeague; onRound: (roundId: number) => void }) {
  const t = useTranslations('League.h2h');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const openTeam = useOpenTeam();
  const round = data.round;
  const live = round?.status === 'locked';

  return (
    <>
      <Section
        title={round ? (live ? t('matchupsLive') : t('roundLabel', { number: round.round_number })) : t('matchups')}>
        <AppText size={12} tone="muted" style={{ marginTop: -4 }}>
          {round?.status === 'upcoming' ? t('matchupsUpcomingHint') : t('matchupsHint')}
        </AppText>
        <RoundPills
          rounds={data.rounds.map((option) => ({
            id: option.id,
            label: t('roundLabel', { number: option.round_number }),
            live: option.status === 'locked',
          }))}
          picked={round?.id}
          onPick={onRound}
        />
        {data.matchups.length === 0 ? (
          <AppText size={14} tone="muted">
            {t('noMatchups')}
          </AppText>
        ) : (
          <View style={{ gap: 6 }}>
            {data.matchups.map(({ home, away }, index) => {
              const mine = home.team.mine || Boolean(away?.team.mine);
              const scored = away !== null && home.points !== null && away.points !== null;
              return (
                <View
                  key={home.team.id}
                  style={[
                    styles.pair,
                    { backgroundColor: mine ? colors.highlight : index % 2 === 0 ? colors.row : colors.rowAlt },
                  ]}>
                  <Side side={home} align="left" winner={scored && home.points! > away.points!} />
                  <AppText weight="bold" size={14} style={styles.score}>
                    {away === null ? t('bye') : scored ? `${home.points} : ${away.points}` : t('vs')}
                  </AppText>
                  {away ? (
                    <Side side={away} align="right" winner={scored && away.points! > home.points!} />
                  ) : (
                    <View style={{ flex: 1 }} />
                  )}
                </View>
              );
            })}
          </View>
        )}
      </Section>

      <Section title={t('standings')}>
        <AppText size={12} tone="muted" style={{ marginTop: -4 }}>
          {t('standingsHint')}
        </AppText>
        {data.standings.length === 0 ? (
          <AppText size={14} tone="muted">
            {t('empty')}
          </AppText>
        ) : (
          <View style={{ gap: 6 }}>
            <Heads
              first={t('columns.team')}
              columns={[{ label: t('columns.fpt'), width: 48 }, { label: t('columns.points'), width: 34 }]}
            />
            {data.standings.map((row, index) => (
              <TableRow
                key={row.team.id}
                rank={row.rank}
                team={row.team}
                manager={row.team.manager}
                under={t('record', { wins: row.wins, draws: row.draws, losses: row.losses })}
                mine={row.team.mine}
                striped={index % 2 === 0}
                onPress={() => openTeam(row.team.id, row.team.mine)}>
                <Cell width={48}>{number(row.fpt)}</Cell>
                <Cell strong width={34}>
                  {String(row.points)}
                </Cell>
              </TableRow>
            ))}
          </View>
        )}
      </Section>
    </>
  );
}

/** One side of a pairing: the team's colors and name, toward the score. */
function Side({ side, align, winner }: { side: H2hSide; align: 'left' | 'right'; winner: boolean }) {
  const openTeam = useOpenTeam();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openTeam(side.team.id, side.team.mine)}
      style={[styles.side, align === 'right' && { flexDirection: 'row-reverse' }]}>
      <TeamJersey jersey={side.team.jersey} size={20} />
      <AppText
        weight={winner ? 'bold' : 'semibold'}
        size={13}
        numberOfLines={1}
        style={{ flex: 1, textAlign: align === 'right' ? 'right' : 'left' }}>
        {side.team.name}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 10,
    borderRadius: radius.md,
  },
  side: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  score: { minWidth: 56, textAlign: 'center', fontVariant: ['tabular-nums'] },
});

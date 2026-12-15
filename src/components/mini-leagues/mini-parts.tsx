import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { TeamJersey } from '@/components/duels/duel-parts';
import { useOpenTeam } from '@/components/leagues/league-parts';
import { AppText } from '@/components/ui';
import type { MiniLeague, MiniMatch, MiniMember, MiniResult } from '@/shared/features/mini-leagues/types';
import { colors, radius } from '@/lib/theme';

export const PRIMARY = '#60a5fa';
const TROPHY = require('@/assets/trophies/mini-league-champion.svg');

/** The mini league trophy (the site's art). */
export function MiniTrophy({ size = 32 }: { size?: number }) {
  return <Image source={TROPHY} style={{ width: size, height: size }} contentFit="contain" />;
}

/** "1st", "2nd": a place in the table. */
export function usePlace() {
  const t = useTranslations('MiniLeagues');
  return (place: number) => t('place', { place });
}

/** "Round 4 of 6 · return legs": where a mini league stands. */
export function useLegLine() {
  const t = useTranslations('MiniLeagues');
  return (league: MiniLeague) =>
    league.status === 'finished' || league.leg === null
      ? t('over')
      : t('legLine', { leg: league.leg, legs: league.legs, half: league.leg > league.legs / 2 ? 'return' : 'first' });
}

/**
 * A seat's team: its colors and name (a tap opens it: yours here, a
 * rival's on the site), its manager under it.
 */
export function MiniTeamCell({
  member,
  compact = false,
  align = 'left',
}: {
  member: MiniMember | undefined;
  // Without the manager line.
  compact?: boolean;
  align?: 'left' | 'right';
}) {
  const openTeam = useOpenTeam();
  if (!member) return <View style={{ flex: 1 }} />;
  const team = member.team;
  return (
    <Pressable
      accessibilityRole={team ? 'button' : undefined}
      disabled={!team}
      onPress={() => team && openTeam(team.id, member.me)}
      style={[styles.cell, align === 'right' && { flexDirection: 'row-reverse' }]}>
      {team ? <TeamJersey jersey={team.jersey} size={compact ? 18 : 20} /> : null}
      <View style={{ flex: 1, minWidth: 0, alignItems: align === 'right' ? 'flex-end' : 'flex-start' }}>
        <AppText weight="semibold" size={14} numberOfLines={1}>
          {team?.name ?? member.manager?.username ?? '?'}
        </AppText>
        {!compact && member.manager?.username ? (
          <AppText size={12} tone="muted" numberOfLines={1}>
            {member.manager.username}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const FORM: Record<MiniResult, { backgroundColor: string; color: string }> = {
  W: { backgroundColor: 'rgba(16,185,129,0.2)', color: '#6ee7b7' },
  D: { backgroundColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)' },
  L: { backgroundColor: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.4)' },
};

/** The meetings so far, oldest first, as small W, D, L chips. */
export function MiniForm({ form }: { form: MiniResult[] }) {
  const t = useTranslations('MiniLeagues.form');
  if (form.length === 0) {
    return (
      <AppText size={12} tone="faint">
        –
      </AppText>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {form.map((result, index) => (
        <View
          key={index}
          accessibilityLabel={t(result)}
          style={[styles.form, { backgroundColor: FORM[result].backgroundColor }]}>
          <AppText weight="bold" size={10} style={{ color: FORM[result].color }}>
            {t(`short.${result}`)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** A meeting's score ("87 : 71"), or "vs" before it's played. */
export function MiniScore({ match, mySeat, size = 14 }: { match: MiniMatch; mySeat?: number | null; size?: number }) {
  const t = useTranslations('MiniLeagues');
  if (match.home_score === null || match.away_score === null) {
    return (
      <AppText weight="semibold" size={12} tone="faint">
        {t('vs')}
      </AppText>
    );
  }
  const homeWins = match.home_score > match.away_score;
  const awayWins = match.away_score > match.home_score;
  const strong = (side: 'home' | 'away') =>
    (side === 'home' ? homeWins : awayWins) ||
    (mySeat != null && (side === 'home' ? match.home_seat : match.away_seat) === mySeat && !homeWins && !awayWins);
  const tone = (side: 'home' | 'away') => ({ color: strong(side) ? colors.foreground : 'rgba(255,255,255,0.45)' });

  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
      <AppText weight="bold" size={size} style={[styles.num, tone('home')]}>
        {String(match.home_score)}
      </AppText>
      <AppText weight="bold" size={size} tone="faint">
        :
      </AppText>
      <AppText weight="bold" size={size} style={[styles.num, tone('away')]}>
        {String(match.away_score)}
      </AppText>
    </View>
  );
}

/** A round being played: the red dot and "Live". */
export function LiveTag() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={styles.liveDot} />
      <AppText weight="bold" size={10} style={{ color: '#f87171', letterSpacing: 1 }}>
        LIVE
      </AppText>
    </View>
  );
}

/**
 * The viewer's meeting this round: their team, the score (live while
 * the round is played), the rival, each with their place now.
 */
export function MiniMyMatch({ league }: { league: MiniLeague }) {
  const t = useTranslations('MiniLeagues');
  const place = usePlace();
  const match = league.my_match;
  if (!match) return null;
  const seats = new Map(league.members.map((member) => [member.seat, member]));
  const ranks = new Map(league.table.map((row) => [row.seat, row.rank]));
  const side = (seat: number, align: 'left' | 'right') => {
    const rank = ranks.get(seat);
    return (
      <View style={{ flex: 1, minWidth: 0, gap: 3, alignItems: align === 'right' ? 'flex-end' : 'flex-start' }}>
        <MiniTeamCell member={seats.get(seat)} compact align={align} />
        <AppText size={12} tone="muted" numberOfLines={1}>
          {[seats.get(seat)?.manager?.username, rank ? place(rank) : null].filter(Boolean).join(' · ')}
        </AppText>
      </View>
    );
  };

  return (
    <View style={styles.match}>
      {side(match.home_seat, 'left')}
      <View style={{ alignItems: 'center', gap: 4, minWidth: 64 }}>
        <MiniScore match={match} mySeat={league.my_seat} size={20} />
        {match.live ? (
          <LiveTag />
        ) : (
          <AppText size={11} tone="faint">
            {t('roundShort', { round: match.round ?? 0 })}
          </AppText>
        )}
      </View>
      {side(match.away_seat, 'right')}
    </View>
  );
}

/**
 * A mini league's table: place, team, the record under it, the form,
 * the points. Yours on blue; on its own page once it's over, the Swish
 * paid too.
 */
export function MiniTable({ league, full = false }: { league: MiniLeague; full?: boolean }) {
  const t = useTranslations('MiniLeagues.table');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const openTeam = useOpenTeam();
  const seats = new Map(league.members.map((member) => [member.seat, member]));
  const paid = full && league.status === 'finished';
  // The form column as wide as the longest form (chips of 16, 2 apart).
  const games = Math.max(0, ...league.table.map((row) => row.form.length));
  const formWidth = Math.max(32, games * 18 - 2);

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.heads}>
        <AppText size={10} tone="faint" style={styles.rank}>
          #
        </AppText>
        <AppText size={10} tone="faint" style={[styles.head, { flex: 1, marginLeft: 28 }]}>
          {t('team')}
        </AppText>
        <AppText size={10} tone="faint" style={[styles.head, { width: formWidth, textAlign: 'right' }]}>
          {t('form')}
        </AppText>
        <AppText size={10} tone="faint" style={[styles.head, styles.points]}>
          {t('points')}
        </AppText>
        {paid ? (
          <AppText size={10} tone="faint" style={[styles.head, styles.swish]}>
            {t('swish')}
          </AppText>
        ) : null}
      </View>
      {league.table.map((row, index) => {
        const member = seats.get(row.seat);
        const me = row.seat === league.my_seat;
        const team = member?.team ?? null;
        return (
          <Pressable
            key={row.seat}
            accessibilityRole={team ? 'button' : undefined}
            disabled={!team}
            onPress={() => team && openTeam(team.id, Boolean(member?.me))}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: me ? colors.highlight : index % 2 === 0 ? colors.row : colors.rowAlt },
              me && styles.rowMine,
              pressed && { opacity: 0.75 },
            ]}>
            <AppText
              weight="bold"
              size={14}
              style={[styles.rank, { color: row.rank === 1 ? PRIMARY : 'rgba(255,255,255,0.6)' }]}>
              {String(row.rank)}
            </AppText>
            {team ? <TeamJersey jersey={team.jersey} size={20} /> : <View style={{ width: 20 }} />}
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText weight="semibold" size={14} numberOfLines={1}>
                {team?.name ?? member?.manager?.username ?? '?'}
              </AppText>
              <AppText size={12} tone="muted" numberOfLines={1}>
                {[
                  `${row.wins}-${row.draws}-${row.losses}`,
                  `${number(row.fpt)} ${t('fpt')}`,
                  member?.manager?.username,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
            <View style={{ width: formWidth, alignItems: 'flex-end' }}>
              <MiniForm form={row.form} />
            </View>
            <AppText weight="bold" size={16} style={[styles.num, styles.points]}>
              {String(row.points)}
            </AppText>
            {paid ? (
              <AppText weight="bold" size={13} style={[styles.num, styles.swish, { color: PRIMARY }]}>
                {row.reward > 0 ? `+${number(row.reward)}` : '–'}
              </AppText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0, maxWidth: '100%' },
  form: { width: 16, height: 16, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  num: { fontVariant: ['tabular-nums'] },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  heads: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  head: { textTransform: 'uppercase' },
  rank: { width: 20, textAlign: 'center', fontVariant: ['tabular-nums'] },
  points: { width: 30, textAlign: 'right' },
  swish: { width: 44, textAlign: 'right' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 54,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  rowMine: { borderColor: 'rgba(96,165,250,0.5)' },
});

import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { CoachJacket } from '@/components/coach-jacket';
import { JerseyBack } from '@/components/jersey';
import { AppText } from '@/components/ui';
import { jerseyTuck } from '@/features/lineup/court-layout';
import type { CoachSuit, Jersey } from '@/features/teams/types';
import { formatCredits } from '@/shared/features/players/credits';
import { shortClubName, shortPlayerName } from '@/shared/features/players/player-name';
import type { Coach, RosterPlayer, RoundGame } from '@/shared/features/roster/types';
import { colors, radius } from '@/lib/theme';

/**
 * How a card looks: its actions open (selected), or while a player is
 * dragged: his own spot (lifted), one he may go to (target), the one
 * under the finger (hovered), one he may not (dimmed).
 */
export type CardState = 'idle' | 'selected' | 'lifted' | 'target' | 'hovered' | 'dimmed';

type Size = { width: number; jersey: number; nameRow: number; strip: number };

/**
 * A player on the court or the bench: his jersey, his name, and under it
 * his points once he has played, else his price and his game.
 */
export const PlayerCard = memo(function PlayerCard({
  player,
  jersey,
  size,
  captain,
  state,
}: {
  player: RosterPlayer;
  jersey: Jersey;
  size: Size;
  captain: boolean;
  state: CardState;
}) {
  const compact = size.width < 90;
  return (
    <View
      accessibilityLabel={player.player.name}
      style={[{ width: size.width, alignItems: 'center' }, fade(state)]}>
      <View style={{ marginBottom: -jerseyTuck(size.jersey), opacity: player.locked ? 0.75 : 1 }}>
        <JerseyBack
          jersey={jersey}
          size={size.jersey}
          code={player.player.euroleague_team.code}
          number={player.player.jersey_number}
        />
        {captain ? (
          <View style={styles.captain}>
            <AppText weight="bold" size={11} style={{ color: colors.background }}>
              C
            </AppText>
          </View>
        ) : null}
      </View>
      <View
        style={[
          styles.box,
          { width: size.width },
          state === 'selected' && styles.selected,
          state === 'target' && styles.target,
          state === 'hovered' && styles.hovered,
        ]}>
        <View style={[styles.name, { height: size.nameRow }]}>
          <AppText weight="semibold" size={compact ? 10 : 12} numberOfLines={1}>
            {shortPlayerName(player.player.name)}
          </AppText>
        </View>
        <View style={{ height: size.strip, justifyContent: 'center' }}>
          <Status
            points={player.round_points}
            credits={player.credits ?? player.purchase_price}
            game={player.round_game ?? null}
            compact={compact}
          />
        </View>
      </View>
    </View>
  );
});

// The lifted player's own spot shows faintly; one he can't go to dims.
function fade(state: CardState) {
  if (state === 'lifted') return { opacity: 0.25 };
  if (state === 'dimmed') return { opacity: 0.4 };
  return undefined;
}

/** Under a card: the points once the game is on, else the price and the game. */
function Status({
  points,
  credits,
  game,
  compact,
}: {
  points: number | null | undefined;
  credits: number | null | undefined;
  game: RoundGame | null;
  compact: boolean;
}) {
  const t = useTranslations('TeamLineup.cardStatus');
  if (points != null) {
    return (
      <View style={styles.row}>
        <AppText weight="bold" size={compact ? 12 : 14}>
          {points}
        </AppText>
        <AppText tone="muted" size={9}>
          {t('points')}
        </AppText>
      </View>
    );
  }
  const opponent = game
    ? game.is_home
      ? t('home', { code: game.opponent.code })
      : t('away', { code: game.opponent.code })
    : t('noGame');
  return (
    <View style={[styles.row, { justifyContent: 'space-around', paddingHorizontal: 2 }]}>
      <Cell value={formatCredits(credits)} label={t('credits')} compact={compact} />
      {compact ? null : <Cell value={game ? t('day', { day: game.day }) : ''} label={opponent} compact={compact} />}
    </View>
  );
}

function Cell({ value, label, compact }: { value: string; label: string; compact: boolean }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 0 }}>
      <AppText weight="bold" size={compact ? 11 : 12} numberOfLines={1}>
        {value}
      </AppText>
      <AppText tone="muted" size={8} numberOfLines={1} style={{ textTransform: 'uppercase' }}>
        {label}
      </AppText>
    </View>
  );
}

/**
 * The team's head coach: his jacket in the team's suit colors, "TR" and
 * his name (the club's until a box score has named him), and his points
 * or his price under it, as a player's card.
 */
export const CoachCard = memo(function CoachCard({
  coach,
  jersey,
  suit,
  size,
}: {
  coach: NonNullable<Coach>;
  jersey: Jersey;
  suit?: CoachSuit | null;
  size: Size;
}) {
  const t = useTranslations('TeamLineup.editor');
  const compact = size.width < 90;
  const name = coach.coach_name
    ? shortPlayerName(coach.coach_name)
    : shortClubName({ code: coach.code ?? '', name: coach.name });
  return (
    <View accessibilityLabel={t('headCoachLabel')} style={{ width: size.width, alignItems: 'center' }}>
      <View style={{ marginBottom: -jerseyTuck(size.jersey), opacity: coach.locked ? 0.75 : 1 }}>
        <CoachJacket jersey={jersey} suit={suit} size={size.jersey} />
      </View>
      <View style={[styles.box, { width: size.width }]}>
        <View style={[styles.name, styles.coachName, { height: size.nameRow }]}>
          {/* A narrow card has "Head coach" over it already. */}
          {compact ? null : (
            <AppText weight="bold" size={10} tone="muted">
              {t('headCoachShort')}
            </AppText>
          )}
          <AppText weight="semibold" size={compact ? 10 : 12} numberOfLines={1} style={{ flexShrink: 1 }}>
            {name}
          </AppText>
        </View>
        <View style={{ height: size.strip, justifyContent: 'center' }}>
          <Status
            points={coach.round_points}
            credits={coach.credits ?? coach.price ?? coach.purchase_price}
            game={coach.round_game ?? null}
            compact={compact}
          />
        </View>
      </View>
    </View>
  );
});

/** A spot nobody fills: a target once someone is picked up. */
export function EmptyCard({
  size,
  height,
  label,
  state,
}: {
  size: Size;
  height: number;
  label: string;
  state: CardState;
}) {
  return (
    <View
      style={[
        styles.empty,
        { width: size.width, height },
        state === 'target' && styles.target,
        state === 'hovered' && styles.hovered,
        state === 'dimmed' && { opacity: 0.4 },
      ]}>
      <AppText tone="muted" size={11}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: 'rgba(8, 8, 11, 0.85)',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  name: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  coachName: { flexDirection: 'row', gap: 3 },
  selected: { borderColor: colors.foreground, borderWidth: 2 },
  target: { borderColor: '#4ade80', borderWidth: 2 },
  hovered: { borderColor: '#4ade80', borderWidth: 3, backgroundColor: 'rgba(74, 222, 128, 0.35)' },
  captain: {
    position: 'absolute',
    top: 0,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.vip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    backgroundColor: 'rgba(8, 8, 11, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

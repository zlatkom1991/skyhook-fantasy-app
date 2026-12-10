import { Image } from 'expo-image';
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
import { ART } from '@/shared/art';
import { pitchTraitEntry, type PitchTraitKey } from '@/shared/features/lineup/pitch-trait-catalog';
import type { DraftSlot } from '@/shared/features/lineup/draft';
import type { PointsSplit } from '@/shared/features/round-history/points-split';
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
  slot,
  state,
  split,
  playing = false,
  played = false,
}: {
  player: RosterPlayer;
  jersey: Jersey;
  size: Size;
  // His spot in the lineup: the picks he holds.
  slot: DraftSlot;
  state: CardState;
  // A round's view: his points split (PIR, his pick's, total) once he has played.
  split?: PointsSplit | null;
  // His game is on right now (a red "live" pill).
  playing?: boolean;
  // A round's view where his game is over (or on): no points means he didn't play.
  played?: boolean;
}) {
  const t = useTranslations('TeamLineup');
  const compact = size.width < 90;
  return (
    <View
      accessibilityLabel={player.player.name}
      style={[{ width: size.width, alignItems: 'center' }, fade(state)]}>
      <View style={{ marginBottom: -jerseyTuck(size.jersey) }}>
        <JerseyBack
          jersey={jersey}
          size={size.jersey}
          code={player.player.euroleague_team.code}
          number={player.player.jersey_number}
        />
        <Picks slot={slot} size={compact ? 20 : 24} />
        {playing ? (
          <View style={[styles.live, { bottom: jerseyTuck(size.jersey) - 2 }]}>
            <AppText weight="bold" size={8} style={{ letterSpacing: 1 }}>
              {t('history.playingNow').toUpperCase()}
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
        <View style={[styles.strip, { height: size.strip }]}>
          {split ? (
            <Split split={split} compact={compact} />
          ) : played && player.round_points === null ? (
            <AppText weight="bold" size={compact ? 11 : 12} numberOfLines={1} style={{ textAlign: 'center' }}>
              {playing ? t('history.notInYet') : t('history.didNotPlay')}
            </AppText>
          ) : (
            <Status
              points={player.round_points}
              credits={player.credits ?? player.purchase_price}
              game={player.round_game ?? null}
              compact={compact}
            />
          )}
        </View>
      </View>
    </View>
  );
});

/**
 * A played card's points in three: his PIR as it counts, what his pick (or,
 * a coach's, his tactic) added, and the total.
 */
export function Split({ split, compact, coach = false }: { split: PointsSplit; compact: boolean; coach?: boolean }) {
  const t = useTranslations('TeamLineup.history.split');
  return (
    <View style={styles.split}>
      <SplitCell label={t(coach ? 'coach' : 'pir')} value={String(split.pir)} compact={compact} />
      <SplitCell
        label={t(coach ? 'tactic' : 'trait')}
        value={split.pick === null ? '—' : `+${split.pick}`}
        compact={compact}
        divider
      />
      <SplitCell label={t('total')} value={String(split.total)} compact={compact} divider strong />
    </View>
  );
}

function SplitCell({
  label,
  value,
  compact,
  divider,
  strong,
}: {
  label: string;
  value: string;
  compact: boolean;
  divider?: boolean;
  strong?: boolean;
}) {
  return (
    <View style={[styles.splitCell, divider && styles.splitDivider, strong && { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
      <AppText weight="bold" size={compact ? 11 : strong ? 13 : 12} numberOfLines={1}>
        {value}
      </AppText>
      <AppText size={7} numberOfLines={1} style={{ color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase' }}>
        {label}
      </AppText>
    </View>
  );
}

/** The picks a player holds, as their art beside his jersey (as the site's cards). */
export function picksOf(slot: DraftSlot): PitchTraitKey[] {
  return [
    ...(slot.isCaptain ? (['captain'] as const) : []),
    ...(slot.isExtraCaptain ? (['extra_captain'] as const) : []),
    ...slot.traitCards,
  ];
}

function Picks({ slot, size }: { slot: DraftSlot; size: number }) {
  const picks = picksOf(slot);
  if (picks.length === 0) return null;
  return (
    <View style={styles.picks} pointerEvents="none">
      {picks.map((key) => {
        const entry = pitchTraitEntry(key);
        return entry ? (
          <Image key={key} source={ART[entry.image]} style={{ width: size, height: size }} contentFit="contain" />
        ) : null;
      })}
    </View>
  );
}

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
  split,
}: {
  coach: NonNullable<Coach>;
  jersey: Jersey;
  suit?: CoachSuit | null;
  size: Size;
  // A round's view: his points and his tactic's.
  split?: PointsSplit | null;
}) {
  const t = useTranslations('TeamLineup.editor');
  const compact = size.width < 90;
  const name = coach.coach_name
    ? shortPlayerName(coach.coach_name)
    : shortClubName({ code: coach.code ?? '', name: coach.name });
  return (
    <View accessibilityLabel={t('headCoachLabel')} style={{ width: size.width, alignItems: 'center' }}>
      <View style={{ marginBottom: -jerseyTuck(size.jersey) }}>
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
        <View style={[styles.strip, { height: size.strip }]}>
          {split ? (
            <Split split={split} compact={compact} coach />
          ) : (
          <Status
            points={coach.round_points}
            credits={coach.credits ?? coach.price ?? coach.purchase_price}
            game={coach.round_game ?? null}
            compact={compact}
          />
          )}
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
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  name: {
    // The site's player card: a solid name row over a step darker strip.
    backgroundColor: '#34343b',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  strip: { backgroundColor: '#202024', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  coachName: { flexDirection: 'row', gap: 3 },
  selected: { borderColor: colors.foreground, borderWidth: 2 },
  target: { borderColor: '#4ade80', borderWidth: 2 },
  hovered: { borderColor: '#4ade80', borderWidth: 3, backgroundColor: 'rgba(74, 222, 128, 0.35)' },
  picks: { position: 'absolute', top: -2, right: -14, gap: 2 },
  live: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 2,
    backgroundColor: '#dc2626',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  split: { flexDirection: 'row', height: '100%' },
  splitCell: { flex: 1, alignItems: 'center', justifyContent: 'center', minWidth: 0 },
  splitDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.1)' },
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

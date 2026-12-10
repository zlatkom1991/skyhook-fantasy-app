import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { JerseyBack } from '@/components/jersey';
import { AppText } from '@/components/ui';
import { jerseyTuck } from '@/features/lineup/court-layout';
import type { Jersey } from '@/features/teams/types';
import { formatCredits } from '@/shared/features/players/credits';
import { shortPlayerName } from '@/shared/features/players/player-name';
import type { RosterPlayer } from '@/shared/features/roster/types';
import { colors, radius } from '@/lib/theme';

/** How a card looks while someone is picked up. */
export type CardState = 'idle' | 'selected' | 'target' | 'dimmed';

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
  onPress,
}: {
  player: RosterPlayer;
  jersey: Jersey;
  size: Size;
  captain: boolean;
  state: CardState;
  onPress: () => void;
}) {
  const compact = size.width < 90;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={player.player.name}
      style={[{ width: size.width, alignItems: 'center' }, state === 'dimmed' && { opacity: 0.4 }]}>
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
        ]}>
        <View style={[styles.name, { height: size.nameRow }]}>
          <AppText weight="semibold" size={compact ? 10 : 12} numberOfLines={1}>
            {shortPlayerName(player.player.name)}
          </AppText>
        </View>
        <View style={{ height: size.strip, justifyContent: 'center' }}>
          <Status player={player} compact={compact} />
        </View>
      </View>
    </Pressable>
  );
});

function Status({ player, compact }: { player: RosterPlayer; compact: boolean }) {
  const t = useTranslations('TeamLineup.cardStatus');
  if (player.round_points !== null) {
    return (
      <View style={styles.row}>
        <AppText weight="bold" size={compact ? 12 : 14}>
          {player.round_points}
        </AppText>
        <AppText tone="muted" size={9}>
          {t('points')}
        </AppText>
      </View>
    );
  }
  const game = player.round_game;
  const opponent = game
    ? game.is_home
      ? t('home', { code: game.opponent.code })
      : t('away', { code: game.opponent.code })
    : t('noGame');
  return (
    <View style={[styles.row, { justifyContent: 'space-around', paddingHorizontal: 2 }]}>
      <Cell value={formatCredits(player.credits ?? player.purchase_price)} label={t('credits')} compact={compact} />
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

/** A spot nobody fills: a target once someone is picked up. */
export function EmptyCard({
  size,
  height,
  label,
  state,
  onPress,
}: {
  size: Size;
  height: number;
  label: string;
  state: CardState;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.empty,
        { width: size.width, height },
        state === 'target' && styles.target,
        state === 'dimmed' && { opacity: 0.4 },
      ]}>
      <AppText tone="muted" size={11}>
        {label}
      </AppText>
    </Pressable>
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
  selected: { borderColor: colors.foreground, borderWidth: 2 },
  target: { borderColor: '#4ade80', borderWidth: 2 },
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

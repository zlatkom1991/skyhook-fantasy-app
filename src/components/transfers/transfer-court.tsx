import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { CoachJacket } from '@/components/coach-jacket';
import { JerseyBack } from '@/components/jersey';
import { BenchLayout, benchCardSize, CourtFrame, STARTER_SIZE } from '@/components/lineup/lineup-court';
import { AppText } from '@/components/ui';
import { jerseyTuck } from '@/features/lineup/court-layout';
import type { CoachSuit, Jersey } from '@/features/teams/types';
import { formatCredits } from '@/shared/features/players/credits';
import { shortPlayerName } from '@/shared/features/players/player-name';
import type { CourtAfter, CourtCard } from '@/shared/features/transfers/court-after';
import { colors, radius } from '@/lib/theme';

type Size = { width: number; jersey: number; nameRow: number; strip: number };

const TAG: Record<Exclude<CourtCard['state'], 'kept'>, { background: string; text: string }> = {
  in: { background: '#22c55e', text: '#09090b' },
  maybe: { background: '#fcd34d', text: '#09090b' },
  out: { background: '#52525b', text: '#ffffff' },
};

/**
 * The team as it would be after the plan, as the site's transfers court:
 * the starters on the team's court, then the 6th man over the coach, the
 * bench and any reserves. A card's round button sells its player (or
 * takes the transfer back); the card itself opens him.
 */
export function TransferCourt({
  layout,
  jersey,
  suit,
  court,
  width,
  full,
  onAction,
  onOpen,
}: {
  layout: CourtAfter;
  jersey: Jersey;
  suit?: CoachSuit | null;
  court: string;
  width: number;
  // The plan holds as many moves as the round allows: no more sales.
  full: boolean;
  onAction: (card: CourtCard) => void;
  onOpen: (card: CourtCard) => void;
}) {
  const bench = benchCardSize(width - 32);
  const card = (entry: CourtCard, size: Size) => (
    <TransferCard
      key={`${entry.player.id}-${entry.state}`}
      card={entry}
      jersey={jersey}
      suit={suit}
      size={size}
      actionDisabled={full}
      onAction={() => onAction(entry)}
      onOpen={() => onOpen(entry)}
    />
  );
  return (
    <View style={{ gap: 16 }}>
      <CourtFrame
        formation={layout.formation}
        court={court}
        width={width}
        renderSpot={(spot) => {
          const starter = layout.starters.find(
            (entry) => entry.position === spot.position && entry.index === spot.index,
          );
          return starter ? card(starter.card, STARTER_SIZE) : null;
        }}
      />
      <View style={{ paddingHorizontal: 16 }}>
        <BenchLayout
          width={width - 32}
          sixth={layout.sixth ? card(layout.sixth, bench) : <View style={{ width: bench.width }} />}
          coach={layout.coach ? card(layout.coach, bench) : undefined}
          bench={layout.bench.map((entry) => card(entry, bench))}
          reserves={layout.reserves.map((entry) => card(entry, bench))}
        />
      </View>
    </View>
  );
}

/**
 * One player (or the coach) on the transfers court: the jersey (the
 * coach's jacket), his name, then what he sells for (or costs) and his
 * average (a coach: his win and loss coefficients). One coming in is
 * edged green, tagged on top, with whom he replaces under the card.
 */
function TransferCard({
  card,
  jersey,
  suit,
  size,
  actionDisabled,
  onAction,
  onOpen,
}: {
  card: CourtCard;
  jersey: Jersey;
  suit?: CoachSuit | null;
  size: Size;
  actionDisabled: boolean;
  onAction: () => void;
  onOpen: () => void;
}) {
  const t = useTranslations('Transfers');
  const { player, state } = card;
  const kept = state === 'kept';
  const coach = player.id < 0;
  const compact = size.width < 90;
  const prefix = coach ? t('short.coach') : player.position ? t(`short.${player.position}`) : '';
  const outlook = player.coach?.coach_outlook;
  const actionLabel = kept ? t('editor.action.sell') : t('editor.action.keep');

  return (
    <View style={{ width: size.width, alignItems: 'center', opacity: state === 'out' ? 0.5 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={player.name} onPress={onOpen} style={{ alignItems: 'center' }}>
        <View style={{ marginBottom: -jerseyTuck(size.jersey), opacity: player.is_penalty ? 0.6 : 1 }}>
          {coach ? (
            <CoachJacket jersey={jersey} suit={suit} size={size.jersey} />
          ) : (
            <JerseyBack jersey={jersey} size={size.jersey} code={player.euroleague_team.code} number={player.jersey_number} />
          )}
        </View>
        <View style={[styles.box, { width: size.width }, !kept && state !== 'out' && styles.boxIn]}>
          {!kept ? (
            <View style={[styles.tag, { backgroundColor: TAG[state].background }]}>
              <AppText weight="bold" size={8} style={{ color: TAG[state].text, textTransform: 'uppercase' }}>
                {t(`editor.state.${state}`)}
              </AppText>
            </View>
          ) : null}
          <View style={[styles.name, { height: size.nameRow }]}>
            <AppText weight="bold" size={10} tone="muted">
              {prefix}
            </AppText>
            <AppText weight="semibold" size={compact ? 10 : 12} numberOfLines={1} style={{ flexShrink: 1 }}>
              {shortPlayerName(player.name)}
            </AppText>
          </View>
          <View style={[styles.strip, { height: size.strip }]}>
            <Stat value={player.value != null ? formatCredits(player.value) : '—'} label="CR" />
            {coach ? (
              <View style={{ alignItems: 'center' }}>
                <AppText weight="bold" size={9} style={{ color: colors.scoreHigh }}>
                  {outlook ? `×${outlook.win_multiplier}` : '—'}
                </AppText>
                <AppText weight="bold" size={9} style={{ color: colors.scoreLow }}>
                  {outlook ? `×${outlook.loss_multiplier}` : ''}
                </AppText>
              </View>
            ) : (
              <Stat value={player.avg_fpt != null ? player.avg_fpt.toFixed(1) : '—'} label="AVG" />
            )}
          </View>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${actionLabel}: ${player.name}`}
        disabled={kept && actionDisabled}
        onPress={onAction}
        hitSlop={6}
        style={[styles.action, kept && actionDisabled && { opacity: 0.4 }]}>
        <AppText weight="bold" size={13}>
          {kept ? '⇱' : '↺'}
        </AppText>
      </Pressable>
      {card.insteadOf ? (
        <View style={styles.instead}>
          <AppText weight="semibold" size={9} numberOfLines={1} style={{ color: 'rgba(255,255,255,0.85)' }}>
            {t('editor.insteadOf', { name: shortPlayerName(card.insteadOf) })}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <AppText weight="bold" size={11} style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </AppText>
      <AppText tone="muted" size={7}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 6, borderWidth: 1, borderColor: 'transparent', overflow: 'visible' },
  boxIn: { borderColor: '#4ade80' },
  tag: {
    position: 'absolute',
    top: -8,
    alignSelf: 'center',
    zIndex: 1,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  name: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
    backgroundColor: '#34343b',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#202024',
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
  },
  action: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  instead: { marginTop: 2, maxWidth: '100%', borderRadius: radius.sm / 2, paddingHorizontal: 4, backgroundColor: 'rgba(0,0,0,0.5)' },
});

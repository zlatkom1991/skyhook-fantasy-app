import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { BoosterBanner } from '@/components/lineup/boosters';
import { BenchLayout, benchCardSize, CourtFrame, STARTER_HEIGHT, STARTER_SIZE } from '@/components/lineup/lineup-court';
import { CoachCard, EmptyCard, PlayerCard } from '@/components/lineup/player-card';
import { TransfersSheet } from '@/components/lineup/live-bar';
import { RoundBar, useRoundCells, type BarCell } from '@/components/lineup/status-bar';
import { PlayerSheet, type SheetPlayer } from '@/components/player/player-sheet';
import { AppText } from '@/components/ui';
import { cardHeight } from '@/features/lineup/court-layout';
import { useGetRoundHistoryQuery } from '@/features/round-history/roundsApi';
import type { CoachSuit, Jersey } from '@/features/teams/types';
import { BENCH_SIZE, withSlotIndices, type DraftSlot } from '@/shared/features/lineup/draft';
import { nextTipOff } from '@/shared/features/lineup/round-countdown';
import type { PlayerPosition } from '@/shared/features/players/types';
import { slotPointsSplit } from '@/shared/features/round-history/points-split';
import type { RoundHistory, RoundHistorySlot } from '@/shared/features/round-history/types';
import type { RosterPlayer } from '@/shared/features/roster/types';
import { colors, radius } from '@/lib/theme';

// A round under way is asked for again this often (the site's live poll).
const LIVE_POLL_MS = 30_000;

const STARTER: Record<string, PlayerPosition> = {
  starter_guard: 'guard',
  starter_forward: 'forward',
  starter_center: 'center',
};

/**
 * A round as the team plays (or played) it, as the site's round view:
 * the round (another one a tap away), its phase and the points, the
 * booster played, the court and the bench with each one's points split
 * (PIR, his pick's, total), a red "live" on whoever is playing now, and,
 * once it's over, how the round went. While it's on, it asks again every
 * 30 seconds.
 */
export function RoundView({
  teamId,
  roundId,
  live,
  jersey,
  suit,
  court,
  width,
  onPickRound,
  own,
}: {
  teamId: number;
  roundId: number;
  live: boolean;
  // The current round under way, the team's own: its transfers (a tap
  // lists them) and budget where the round's points were (the live bar
  // at the bottom has them).
  own?: { transfers: { used: number; limit: number | null } | null; budget: number | null };
  jersey: Jersey;
  suit?: CoachSuit | null;
  court: string;
  width: number;
  onPickRound: () => void;
}) {
  const t = useTranslations('TeamLineup');
  const [transfersOpen, setTransfersOpen] = useState(false);
  const { data: history, isLoading, isError } = useGetRoundHistoryQuery(
    { teamId, roundId },
    { pollingInterval: live ? LIVE_POLL_MS : 0, skipPollingIfUnfocused: true },
  );
  // The player opened, on his game when he has points this round.
  const [viewing, setViewing] = useState<{ player: SheetPlayer; played: boolean; slot: RoundHistorySlot } | null>(
    null,
  );

  if (isLoading) {
    return <ActivityIndicator color={colors.muted} style={{ marginTop: 32 }} />;
  }
  if (isError || !history) {
    return (
      <AppText tone="muted" style={{ textAlign: 'center', marginTop: 32, paddingHorizontal: 16 }}>
        {t('history.loadError')}
      </AppText>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.pad}>
        <HistoryBar
          history={history}
          live={live}
          onPickRound={onPickRound}
          own={live ? own : undefined}
          onViewTransfers={() => setTransfersOpen(true)}
        />
      </View>
      {history.boost_card_activated ? (
        <View style={styles.pad}>
          <BoosterBanner card={history.boost_card_activated} played />
        </View>
      ) : null}
      {history.slots.length === 0 ? (
        <AppText tone="muted" style={{ textAlign: 'center', paddingHorizontal: 16 }}>
          {t('history.noLineup')}
        </AppText>
      ) : (
        <Pitch history={history} jersey={jersey} suit={suit} court={court} width={width} onOpen={setViewing} />
      )}
      {!live && history.summary && history.points !== null ? (
        <View style={styles.pad}>
          <Summary history={history} />
        </View>
      ) : null}
      <PlayerSheet
        player={viewing?.player ?? null}
        teamId={teamId}
        jersey={jersey}
        actions={[]}
        initialTab={viewing?.played ? 'game' : 'overview'}
        initialRound={history.round.round_number}
        live={live}
        roundSplit={
          viewing ? slotPointsSplit(viewing.slot, history.trait_outcomes, history.boost_card_activated) : null
        }
        onClose={() => setViewing(null)}
      />
      <TransfersSheet
        teamId={teamId}
        roundId={roundId}
        open={transfersOpen}
        onClose={() => setTransfersOpen(false)}
      />
    </View>
  );
}

/** The round, its phase (live with the clock to the next tip-off, or over) and its points. */
function HistoryBar({
  history,
  live,
  onPickRound,
  own,
  onViewTransfers,
}: {
  history: RoundHistory;
  live: boolean;
  onPickRound: () => void;
  own?: { transfers: { used: number; limit: number | null } | null; budget: number | null };
  onViewTransfers: () => void;
}) {
  const t = useTranslations('TeamLineup');
  const next = live ? nextTipOff(history.slots.map((slot) => slot.round_game)) : undefined;
  // Your round under way: the transfers and budget where the round's
  // points were (they're in the live bar); any other: its points.
  const cells: BarCell[] = useRoundCells({
    roundPoints: own?.transfers ? undefined : history.points,
    seasonPoints: history.season_points,
    budget: own?.budget ?? null,
    transfers: own?.transfers ?? null,
    onViewTransfers,
  });
  if (history.summary?.rank) {
    cells.push({ value: `#${history.summary.rank}`, label: t('sections.globalRank') });
  }
  return (
    <RoundBar
      roundNumber={history.round.round_number}
      onPickRound={onPickRound}
      phase={{
        status: live ? 'locked' : history.round.status,
        label: live ? t('sections.live') : undefined,
        clock: next,
      }}
      cells={cells}
    />
  );
}

/** The court and the bench as the round has them, each card with its points. */
function Pitch({
  history,
  jersey,
  suit,
  court,
  width,
  onOpen,
}: {
  history: RoundHistory;
  jersey: Jersey;
  suit?: CoachSuit | null;
  court: string;
  width: number;
  onOpen: (viewing: { player: SheetPlayer; played: boolean; slot: RoundHistorySlot }) => void;
}) {
  const t = useTranslations('TeamLineup');
  // Each slot's spot in its group, as the editor places them.
  const placed = useMemo(
    () =>
      withSlotIndices(
        history.slots.map((slot) => ({ ...slot, isSixthMan: slot.is_sixth_man, slotIndex: null as number | null })),
      ),
    [history.slots],
  );
  const benchSize = benchCardSize(width - 32);
  const benchHeight = cardHeight(benchSize.jersey, benchSize.nameRow, benchSize.strip);
  const over = history.round.status === 'finalized';

  const card = (
    slot: (typeof placed)[number] | undefined,
    size: { width: number; jersey: number; nameRow: number; strip: number },
    height: number,
    empty: string,
  ) => {
    if (!slot) return <EmptyCard size={size} height={height} label={empty} state="idle" />;
    const player = toRosterPlayer(slot);
    const started = over || Boolean(slot.playing) || startedAlready(slot);
    return (
      <Pressable accessibilityRole="button" onPress={() => onOpen({ player: toSheetPlayer(slot), played: slot.points != null, slot })}>
        <PlayerCard
          player={player}
          jersey={jersey}
          size={size}
          slot={toDraftSlot(slot)}
          state="idle"
          split={slotPointsSplit(slot, history.trait_outcomes, history.boost_card_activated)}
          playing={Boolean(slot.playing)}
          played={started}
        />
      </Pressable>
    );
  };

  const starterAt = (position: PlayerPosition, index: number) =>
    placed.find((slot) => STARTER[slot.slot] === position && slot.slotIndex === index);
  const bench = (index: number) =>
    placed.find((slot) => slot.slot === 'bench' && !slot.is_sixth_man && slot.slotIndex === index);
  const sixth = placed.find((slot) => slot.is_sixth_man);
  const reserves = placed.filter((slot) => slot.slot === 'reserve');
  const breakdown = history.breakdown;
  const coachPoints = breakdown?.coach_points ?? null;

  return (
    <>
      <CourtFrame
        formation={history.formation ?? '2-2-1'}
        court={court}
        width={width}
        renderSpot={(spot) =>
          card(starterAt(spot.position, spot.index), STARTER_SIZE, STARTER_HEIGHT, t(`positions.${spot.position}`))
        }
      />
      <View style={styles.pad}>
        <BenchLayout
          width={width - 32}
          sixth={card(sixth, benchSize, benchHeight, '—')}
          coach={
            history.coach ? (
              <CoachCard
                coach={{
                  id: history.coach.id,
                  name: history.coach.name,
                  code: history.coach.code,
                  coach_name: history.coach.coach_name,
                  price: null,
                  purchase_price: null,
                  round_points: coachPoints,
                }}
                jersey={jersey}
                suit={suit}
                size={benchSize}
                split={
                  coachPoints === null
                    ? null
                    : {
                        pir: coachPoints,
                        pick: breakdown?.coach_tactic_points ?? null,
                        pickKey: null,
                        picks: [],
                        total: coachPoints + (breakdown?.coach_tactic_points ?? 0),
                      }
                }
              />
            ) : undefined
          }
          bench={Array.from({ length: BENCH_SIZE }, (_, index) => (
            <View key={`bench${index}`}>{card(bench(index), benchSize, benchHeight, '—')}</View>
          ))}
          reserves={reserves.map((slot) => (
            <View key={`reserve${slot.player_id}`}>{card(slot, benchSize, benchHeight, '—')}</View>
          ))}
        />
      </View>
    </>
  );
}

/** How the round went, once it's over: points and place, the average, what was left on the bench. */
function Summary({ history }: { history: RoundHistory }) {
  const t = useTranslations('TeamLineup.history.summary');
  const summary = history.summary!;
  const points = history.points ?? 0;
  const diff = summary.average === null ? null : Math.round((points - summary.average) * 10) / 10;
  return (
    <View style={{ gap: 6 }}>
      <AppText weight="bold" size={13} style={{ textTransform: 'uppercase' }}>
        {t('title')}
      </AppText>
      <View style={styles.tiles}>
        <Tile label={t('pointsTile')} value={String(points)} />
        <Tile
          label={t('rankTile')}
          value={summary.rank === null ? '—' : `#${summary.rank}`}
          note={t('ofTeams', { teams: summary.teams })}
        />
        <Tile
          label={t('maxTile')}
          value={summary.max_points === null ? '—' : `${Math.round((points / Math.max(summary.max_points, 1)) * 100)}%`}
          note={summary.max_points === null ? undefined : t('ofMax', { max: summary.max_points })}
        />
      </View>
      <View style={styles.lines}>
        {summary.average !== null && diff !== null ? (
          <Line
            label={t('average')}
            value={String(summary.average)}
            note={
              diff > 0
                ? t('aboveAverage', { diff })
                : diff < 0
                  ? t('belowAverage', { diff: -diff })
                  : t('onAverage')
            }
            tone={diff > 0 ? colors.scoreHigh : diff < 0 ? colors.scoreLow : undefined}
          />
        ) : null}
        <Line label={t('benchLeft')} value={String(summary.bench_left)} />
        <Line
          label={t('transfers')}
          value={
            summary.transfers.in.length === 0
              ? t('noTransfers')
              : summary.transfers.in.map((player) => player.name).join(', ')
          }
        />
      </View>
    </View>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <View style={styles.tile}>
      <AppText tone="muted" size={9} style={{ textTransform: 'uppercase' }}>
        {label}
      </AppText>
      <AppText weight="bold" size={18}>
        {value}
      </AppText>
      {note ? (
        <AppText tone="muted" size={10}>
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

function Line({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <View style={styles.line}>
      <AppText tone="muted" size={13} style={{ flex: 1 }}>
        {label}
      </AppText>
      <AppText weight="semibold" size={13} numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </AppText>
      {note ? (
        <AppText size={12} style={{ color: tone ?? colors.muted }}>
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

// His game has tipped off (or there's none): no points then means he didn't play.
function startedAlready(slot: RoundHistorySlot): boolean {
  const tipOff = slot.round_game?.tip_off_at;
  return !slot.round_game || (tipOff !== undefined && Date.parse(tipOff) <= Date.now());
}

// A round's slot, shaped as the editor's cards take a player.
function toRosterPlayer(slot: RoundHistorySlot): RosterPlayer {
  return {
    id: slot.player_id,
    team_id: 0,
    purchase_price: null,
    acquired_at: '',
    released_at: null,
    locked: true,
    postponed: slot.postponed,
    round_points: slot.points,
    credits: slot.credits ?? null,
    round_game: slot.round_game ?? null,
    player: {
      ...slot.player,
      status: slot.player.status ?? 'active',
    },
  };
}

function toDraftSlot(slot: RoundHistorySlot & { slotIndex: number }): DraftSlot {
  return {
    playerId: slot.player_id,
    slot: slot.slot,
    slotIndex: slot.slotIndex,
    isCaptain: slot.is_captain,
    isExtraCaptain: slot.is_extra_captain ?? false,
    isSixthMan: slot.is_sixth_man,
    traitCards: slot.trait_cards,
  };
}

function toSheetPlayer(slot: RoundHistorySlot): SheetPlayer {
  return {
    id: slot.player.id,
    name: slot.player.name,
    position: slot.player.position,
    secondary_position: slot.player.secondary_position,
    jersey_number: slot.player.jersey_number,
    status: slot.player.status ?? 'active',
    club: slot.player.euroleague_team,
  };
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  lines: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: 12,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
});

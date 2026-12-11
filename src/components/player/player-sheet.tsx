import { Image } from 'expo-image';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { JerseyBack } from '@/components/jersey';
import { GameTab } from '@/components/player/game-tab';
import {
  Form,
  NextGames,
  PriceHistory,
  SellValue,
  StatsTable,
  SummaryStats,
  TraitRecord,
} from '@/components/player/sections';
import { Grabber } from '@/components/sheet';
import { AppText, Button } from '@/components/ui';
import { useGetPlayerSummaryQuery } from '@/features/players/playersApi';
import type { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import type { Jersey } from '@/features/teams/types';
import { ART } from '@/shared/art';
import { pitchTraitEntry } from '@/shared/features/lineup/pitch-trait-catalog';
import { canRemoveTrait } from '@/shared/features/lineup/trait-swap';
import type { PointsSplit } from '@/shared/features/round-history/points-split';
import { displayClubName, splitPlayerName } from '@/shared/features/players/player-name';
import { playerPositions } from '@/shared/features/players/positions';
import type { PlayerPosition, PlayerStatus, PlayerSummary } from '@/shared/features/players/types';
import type { RosterPlayer } from '@/shared/features/roster/types';
import { colors, radius } from '@/lib/theme';

type Editor = ReturnType<typeof useLineupEditor>;

export type SheetTab = 'overview' | 'game';

// While a round is under way, an open sheet asks again this often.
const LIVE_POLL_MS = 30_000;

export type SheetAction = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
};

/** The player shown: who he is, and (owned) what he cost and sells for. */
export type SheetPlayer = {
  id: number;
  name: string;
  position: PlayerPosition | null;
  secondary_position?: PlayerPosition | null;
  jersey_number?: string | null;
  status: PlayerStatus;
  club: { name: string; code: string };
  // A saved player's sale (bought for, worth now, what selling brings back).
  sale?: { purchase: number; current: number | null; sell: number };
};

/** A roster player as the sheet shows him (his sale, when saved). */
export function sheetPlayerOf(player: RosterPlayer): SheetPlayer {
  const saved = player.id > 0 && player.purchase_price != null && player.sell_price != null;
  return {
    id: player.player.id,
    name: player.player.name,
    position: player.player.position,
    secondary_position: player.player.secondary_position,
    jersey_number: player.player.jersey_number,
    status: player.player.status,
    club: player.player.euroleague_team,
    sale: saved
      ? { purchase: player.purchase_price!, current: player.credits ?? null, sell: player.sell_price! }
      : undefined,
  };
}

/**
 * The site's player dialog, as a sheet: the player in the team's jersey,
 * his headline numbers, his sale, what can be done (captain, sell, buy),
 * his picks, then his form, schedule, price, trait record and box scores.
 */
export function PlayerSheet({
  player,
  teamId,
  jersey,
  actions,
  editor,
  initialTab = 'overview',
  initialRound,
  live = false,
  roundSplit,
  onClose,
}: {
  player: SheetPlayer | null;
  teamId: number;
  jersey: Jersey;
  actions: SheetAction[];
  // In the lineup editor: his picks, given and taken off here.
  editor?: Editor;
  // Which tab opens: the game one for a player whose game has started
  // (or that round's game, from a round's view).
  initialTab?: SheetTab;
  initialRound?: number;
  // The round is under way: his numbers refresh while the sheet is open.
  live?: boolean;
  // His points this round as his card splits them (once he has played):
  // shown on top, each pick with what it brought.
  roundSplit?: PointsSplit | null;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={player !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
        {player ? (
          <Body
            key={`${player.id}-${initialTab}-${initialRound}`}
            player={player}
            teamId={teamId}
            jersey={jersey}
            actions={actions}
            editor={editor}
            initialTab={initialTab}
            initialRound={initialRound}
            live={live}
            roundSplit={roundSplit}
          />
        ) : null}
      </View>
    </Modal>
  );
}

function Body({
  player,
  teamId,
  jersey,
  actions,
  editor,
  initialTab,
  initialRound,
  live,
  roundSplit,
}: {
  player: SheetPlayer;
  teamId: number;
  jersey: Jersey;
  actions: SheetAction[];
  editor?: Editor;
  initialTab: SheetTab;
  initialRound?: number;
  live: boolean;
  roundSplit?: PointsSplit | null;
}) {
  const t = useTranslations('TeamLineup');
  const [tab, setTab] = useState<SheetTab>(initialTab);
  const { data: summary, isFetching } = useGetPlayerSummaryQuery(
    { teamId, playerId: player.id },
    { pollingInterval: live ? LIVE_POLL_MS : 0, skipPollingIfUnfocused: true },
  );
  const loading = isFetching && summary === undefined;
  const { firstName, lastName } = splitPlayerName(player.name);
  const position = playerPositions(player)
    .map((value) => t(`positions.${value}`))
    .join(' / ');
  const club = displayClubName(player.club.name);
  const status = summary?.status ?? player.status;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Grabber />
      <View style={styles.header}>
        <View style={styles.jersey}>
          <JerseyBack jersey={jersey} size={64} code={player.club.code} number={player.jersey_number} />
        </View>
        <View style={styles.identity}>
          {firstName ? (
            <AppText tone="muted" size={12} numberOfLines={1}>
              {firstName}
            </AppText>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AppText weight="bold" size={20} numberOfLines={1} style={{ flexShrink: 1 }}>
              {lastName}
            </AppText>
            {status === 'injured' || status === 'doubtful' ? (
              <View style={[styles.flag, { backgroundColor: status === 'injured' ? colors.scoreLow : colors.scoreMid }]}>
                <AppText weight="bold" size={10} style={{ color: colors.background }}>
                  {status === 'injured' ? '+' : '?'}
                </AppText>
              </View>
            ) : null}
            {summary?.is_hot ? <AppText size={14}>🔥</AppText> : null}
          </View>
          <AppText tone="muted" size={12} numberOfLines={1}>
            {position ? `${position} · ${club}` : club}
          </AppText>
        </View>
      </View>

      {roundSplit ? <RoundSplitStrip split={roundSplit} /> : null}

      <View style={styles.tabs} accessibilityRole="tablist">
        {(['overview', 'game'] as const).map((value) => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === value }}
            onPress={() => setTab(value)}
            style={[styles.tab, tab === value && styles.tabActive]}>
            <AppText weight="semibold" size={13} tone={tab === value ? undefined : 'muted'}>
              {t(value === 'overview' ? 'playerDialog.tabOverview' : 'playerDialog.tabGame')}
            </AppText>
          </Pressable>
        ))}
      </View>

      {tab === 'game' ? (
        summary ? (
          <GameTab summary={summary} initialRound={initialRound} />
        ) : (
          <ActivityIndicator color={colors.muted} style={{ marginTop: 16 }} />
        )
      ) : (
        <Overview
          player={player}
          summary={summary}
          loading={loading}
          actions={actions}
          editor={editor}
        />
      )}
    </ScrollView>
  );
}

/** The overview tab: his numbers, his sale, the actions, his picks, then form, schedule, price and box scores. */
function Overview({
  player,
  summary,
  loading,
  actions,
  editor,
}: {
  player: SheetPlayer;
  summary: PlayerSummary | undefined;
  loading: boolean;
  actions: SheetAction[];
  editor?: Editor;
}) {
  return (
    <>
      <SummaryStats
        credits={summary?.credits}
        avg={summary?.avg_fpt}
        gain={summary?.gain}
        outlook={summary?.price_outlook}
        popularity={summary?.popularity}
        loading={loading}
      />

      {player.sale ? <SellValue {...player.sale} /> : null}

      {actions.length > 0 ? (
        <View style={styles.actions}>
          {actions.map((action) => (
            <Button
              key={action.label}
              label={action.label}
              variant={action.variant ?? 'secondary'}
              disabled={action.disabled}
              onPress={action.onPress}
              style={{ flexGrow: 1, flexBasis: '45%' }}
            />
          ))}
        </View>
      ) : null}

      {editor ? <TraitPicker editor={editor} playerId={player.id} /> : null}

      {loading ? <ActivityIndicator color={colors.muted} /> : null}
      {summary ? (
        <>
          <Form games={summary.games} />
          <NextGames games={summary.next_games} />
          <PriceHistory history={summary.price_history} changes={summary.price_changes} />
          <TraitRecord entries={summary.trait_record} />
          <StatsTable games={summary.games} />
        </>
      ) : null}
    </>
  );
}

/**
 * His points this round, as his card splits them: PIR as it counts,
 * each pick (the captaincy, each trait card) by name with what it
 * brought, and the total.
 */
function RoundSplitStrip({ split }: { split: PointsSplit }) {
  const t = useTranslations('TeamLineup');
  const signed = (value: number) => (value >= 0 ? `+${value}` : String(value));
  const cells = [
    { key: 'pir', label: t('history.split.pir'), value: String(split.pir), strong: false },
    ...split.picks.map(({ key, points }) => {
      const entry = pitchTraitEntry(key);
      return { key, label: entry ? t(entry.nameKey) : key, value: signed(points), strong: false };
    }),
    { key: 'total', label: t('history.split.total'), value: String(split.total), strong: true },
  ];
  return (
    <View style={styles.split}>
      <AppText weight="semibold" size={10} tone="muted" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {t('playerDialog.roundPoints')}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {cells.map((cell) => (
          <View key={cell.key} style={[styles.splitCell, cell.strong && { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
            <AppText weight="bold" size={14} style={{ fontVariant: ['tabular-nums'] }}>
              {cell.value}
            </AppText>
            <AppText size={9} tone="muted" numberOfLines={1} style={{ textTransform: 'uppercase' }}>
              {cell.label}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * His picks in the editor: the ones he holds (a tap takes one off), and
 * the others he may take now (a tap gives it, traded when he has no room).
 */
function TraitPicker({ editor, playerId }: { editor: Editor; playerId: number }) {
  const t = useTranslations('TeamLineup');
  const roster = editor.playersById.get(playerId);
  const slot = editor.draft.slots.find((row) => row.playerId === playerId);
  if (!roster || !slot || slot.slot === 'reserve') return null;

  return (
    <View style={{ gap: 6 }}>
      <AppText weight="bold" size={13} style={{ textTransform: 'uppercase' }}>
        {t('playerDialog.traits')}
      </AppText>
      <View style={styles.picks}>
        {editor.traits.map((entry) => {
          const held = editor.holderOf(entry.key)?.slot.playerId === playerId;
          const move = held ? null : editor.traitMove(entry.key, playerId);
          const removable = held && canRemoveTrait(entry.key, roster);
          const enabled = held ? removable : move !== null;
          return (
            <Pressable
              key={entry.key}
              accessibilityRole="button"
              accessibilityState={{ selected: held, disabled: !enabled }}
              disabled={!enabled}
              onPress={() => (held ? editor.removeTrait(entry.key, playerId) : editor.assignTrait(entry.key, playerId))}
              style={[styles.pick, held && styles.pickHeld, !enabled && !held && { opacity: 0.35 }]}>
              <Image source={ART[entry.image]} style={{ width: 36, height: 36 }} contentFit="contain" />
              <AppText size={10} weight="semibold" numberOfLines={1}>
                {t(entry.nameKey)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {editor.refusal ? (
        <AppText size={12} style={{ color: colors.destructive }}>
          {t(`editor.${editor.refusal}`)}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 0, gap: 14, paddingBottom: 32 },
  header: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.nav,
  },
  jersey: { backgroundColor: colors.row, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' },
  identity: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 2, paddingHorizontal: 14, paddingVertical: 10 },
  flag: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  split: {
    gap: 6,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  splitCell: {
    flexGrow: 1,
    minWidth: 60,
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  tabs: { flexDirection: 'row', padding: 3, gap: 3, borderRadius: radius.md, backgroundColor: colors.row },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 34, borderRadius: radius.sm },
  tabActive: { backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pick: {
    width: '23%',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 6,
    borderRadius: radius.md,
    backgroundColor: colors.row,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  pickHeld: { borderColor: '#4ade80', backgroundColor: 'rgba(74, 222, 128, 0.12)' },
});

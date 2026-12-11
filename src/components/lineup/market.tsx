import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { OutlookCell } from '@/components/player/sections';
import { PlayerSheet } from '@/components/player/player-sheet';
import { Grabber } from '@/components/sheet';
import { AppText } from '@/components/ui';
import Svg, { Polyline } from 'react-native-svg';
import { useGetClubsQuery, useSearchPlayersQuery } from '@/features/players/playersApi';
import type { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import type { Jersey } from '@/features/teams/types';
import type { SlotTarget } from '@/shared/features/lineup/draft';
import { playerBuyState } from '@/shared/features/players/buy-state';
import { formatCreditChange, formatCredits } from '@/shared/features/players/credits';
import { listPlayerName, shortClubName } from '@/shared/features/players/player-name';
import { playerPositions } from '@/shared/features/players/positions';
import type { AvailablePlayer, PlayerPosition, PlayerSort } from '@/shared/features/players/types';
import { colors, fonts, radius } from '@/lib/theme';

type Editor = ReturnType<typeof useLineupEditor>;

const POSITIONS: PlayerPosition[] = ['guard', 'forward', 'center'];
const SORTS: PlayerSort[] = ['price', 'price_asc', 'avg_fpt', 'form', 'popularity', 'value'];
const PRICE_CAPS = [6, 8, 10, 12, 15];

/**
 * Buying a player into an empty spot, as the site's market: search, the
 * position (fixed for a starter's spot), sorting, a top price and a club,
 * over the endless list of players. One who can't be bought says why
 * (his game has started, he's yours, his position is full, too dear).
 */
export function MarketSheet({
  editor,
  target,
  teamId,
  seasonId,
  roundId,
  jersey,
  onClose,
}: {
  editor: Editor;
  // The empty spot being filled (null: closed).
  target: SlotTarget | null;
  // The team's jersey, for a player's dialog.
  jersey: Jersey;
  teamId: number;
  seasonId: number;
  roundId: number;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={target !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
        {target ? (
          <Market
            editor={editor}
            target={target}
            teamId={teamId}
            seasonId={seasonId}
            roundId={roundId}
            jersey={jersey}
            onClose={onClose}
          />
        ) : null}
      </View>
    </Modal>
  );
}

function Market({
  editor,
  target,
  teamId,
  seasonId,
  roundId,
  jersey,
  onClose,
}: {
  editor: Editor;
  target: SlotTarget;
  jersey: Jersey;
  teamId: number;
  seasonId: number;
  roundId: number;
  onClose: () => void;
}) {
  const t = useTranslations('Team.buyPlayerDialog');
  const tApp = useTranslations('App.team');
  // A starter's spot takes his position only; the bench, anyone.
  const lockedPosition = target.type === 'starter' ? target.position : undefined;
  const [position, setPosition] = useState<PlayerPosition | undefined>(lockedPosition);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [sortBy, setSortBy] = useState<PlayerSort>('price');
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [clubId, setClubId] = useState<number | undefined>(undefined);
  const [page, setPage] = useState(1);
  // The player whose dialog is open over the market.
  const [viewing, setViewing] = useState<AvailablePlayer | null>(null);

  // Asked once typing pauses, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => {
      setName(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const clubs = useGetClubsQuery();
  const { data, isFetching } = useSearchPlayersQuery({
    name: name || undefined,
    position,
    euroleagueTeamId: clubId,
    sortBy,
    seasonId,
    roundId,
    maxPrice,
    page,
    teamId,
  });
  const players = data?.data ?? [];
  const hasMore = data !== undefined && data.meta.current_page < data.meta.last_page;
  const taken = new Set(editor.draft.slots.map((slot) => slot.playerId));
  // A filter change starts the list over.
  const choose = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  const buyState = (player: AvailablePlayer) => {
    const state = playerBuyState(player, {
      takenPlayerIds: taken,
      canRoster: editor.canRoster,
      budgetRemaining: editor.budget,
    });
    return { ...state, label: t(state.block ?? 'buy') };
  };

  return (
    <>
      <Grabber />
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <AppText weight="bold" size={18}>
            {lockedPosition ? t('titleForPosition', { position: t(`positions.${lockedPosition}`) }) : t('title')}
          </AppText>
          {Number.isFinite(editor.budget) ? (
            <AppText tone="muted" size={13}>
              {t('budgetLabel', { amount: formatCredits(editor.budget) })}
            </AppText>
          ) : null}
        </View>
      </View>

      <View style={styles.filters}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('searchPlaceholder')}
          placeholderTextColor={colors.faint}
          style={styles.search}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {lockedPosition ? null : (
          <Chips
            options={[
              { value: undefined, label: t('allPositions') },
              ...POSITIONS.map((value) => ({
                value,
                label: t(`positions.${value}`),
                disabled: !editor.canRoster([value]),
              })),
            ]}
            value={position}
            onChange={choose(setPosition)}
          />
        )}
        <Chips
          label={t('sortBy')}
          options={SORTS.map((value) => ({ value, label: t(`sorts.${value}`) }))}
          value={sortBy}
          onChange={choose(setSortBy)}
        />
        <Chips
          label={t('maxPrice')}
          options={[
            { value: undefined, label: t('anyPrice') },
            ...PRICE_CAPS.map((value) => ({ value, label: t('upTo', { amount: value }) })),
          ]}
          value={maxPrice}
          onChange={choose(setMaxPrice)}
        />
        <Chips
          label={t('team')}
          options={[
            { value: undefined, label: t('allTeams') },
            ...(clubs.data ?? []).map((club) => ({
              value: club.id,
              label: shortClubName({ code: club.code ?? '', name: club.name }),
            })),
          ]}
          value={clubId}
          onChange={choose(setClubId)}
        />
      </View>

      <FlatList
        data={players}
        keyExtractor={(player) => String(player.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (hasMore && !isFetching) setPage((data?.meta.current_page ?? 1) + 1);
        }}
        ListEmptyComponent={
          isFetching ? (
            <ActivityIndicator color={colors.muted} style={{ marginTop: 24 }} />
          ) : (
            <AppText tone="muted" style={{ textAlign: 'center', marginTop: 24 }}>
              {t('empty')}
            </AppText>
          )
        }
        ListFooterComponent={
          hasMore && isFetching && page > 1 ? (
            <AppText tone="muted" size={12} style={{ textAlign: 'center', paddingVertical: 12 }}>
              {t('loadingMore')}
            </AppText>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          const state = buyState(item);
          return (
            <PlayerRow
              player={item}
              striped={index % 2 === 0}
              disabled={state.disabled}
              overBudget={state.overBudget}
              label={state.label}
              onOpen={() => setViewing(item)}
              onBuy={() => {
                editor.buy(item, target);
                onClose();
              }}
            />
          );
        }}
      />
      <PlayerSheet
        player={
          viewing
            ? {
                id: viewing.id,
                name: viewing.name,
                position: viewing.position,
                secondary_position: viewing.secondary_position,
                jersey_number: viewing.jersey_number,
                status: viewing.status,
                club: viewing.euroleague_team,
              }
            : null
        }
        teamId={teamId}
        jersey={jersey}
        actions={
          viewing
            ? [
                (() => {
                  const state = buyState(viewing);
                  return {
                    label: state.disabled ? state.label : tApp('buyFor', { amount: formatCredits(viewing.price) }),
                    variant: 'primary' as const,
                    disabled: state.disabled,
                    onPress: () => {
                      const player = viewing;
                      setViewing(null);
                      editor.buy(player, target);
                      onClose();
                    },
                  };
                })(),
              ]
            : []
        }
        onClose={() => setViewing(null)}
      />
    </>
  );
}

/**
 * A market row, as the site's on a phone: name (and flags), positions and
 * game, the price; under them the average, popularity, change since the
 * season's first price, where the price is heading, the price's trend and
 * the last 5 games. A tap opens the player; the button buys him.
 */
export function PlayerRow({
  player,
  striped,
  disabled,
  overBudget,
  label,
  tag,
  onOpen,
  onBuy,
}: {
  player: AvailablePlayer;
  striped: boolean;
  disabled: boolean;
  overBudget: boolean;
  label: string;
  // Beside his name: another team of the league has him.
  tag?: string;
  onOpen: () => void;
  onBuy: () => void;
}) {
  const t = useTranslations('Team.buyPlayerDialog');
  const positions = playerPositions(player)
    .map((position) => t(`positions.${position}`).charAt(0).toUpperCase())
    .join('/');
  const club = player.euroleague_team.code;
  const game = player.round_game;
  const matchup = game
    ? `${t(game.is_home ? 'matchupHome' : 'matchupAway', { club, opponent: game.opponent.code })} · ${t('day', { day: game.day })}`
    : `${club} · ${t('noGame')}`;
  const gain = player.gain ?? null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('viewPlayer', { name: listPlayerName(player.name) })}
      onPress={onOpen}
      style={[styles.row, { backgroundColor: striped ? colors.row : colors.rowAlt }]}>
      <View style={styles.rowTop}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AppText weight="semibold" size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
              {listPlayerName(player.name)}
            </AppText>
            {player.status === 'injured' || player.status === 'doubtful' ? (
              <View
                style={[styles.flag, { backgroundColor: player.status === 'injured' ? colors.scoreLow : colors.scoreMid }]}>
                <AppText weight="bold" size={9} style={{ color: colors.background }}>
                  {player.status === 'injured' ? '+' : '?'}
                </AppText>
              </View>
            ) : null}
            {player.is_hot ? <AppText size={12}>🔥</AppText> : null}
            {tag ? (
              <View style={styles.tag}>
                <AppText size={10} weight="semibold" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.7)' }}>
                  {tag}
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText tone="muted" size={12} numberOfLines={1}>
            {`${positions} · ${matchup}`}
          </AppText>
        </View>
        <Stat value={formatCredits(player.price)} label={t('stats.credits')} warn={overBudget} />
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={onBuy}
          style={[styles.buy, disabled && { opacity: 0.45 }]}>
          <AppText size={12} weight="semibold" numberOfLines={1}>
            {label}
          </AppText>
        </Pressable>
      </View>
      <View style={styles.rowStats}>
        <Stat value={player.avg_fpt != null ? player.avg_fpt.toFixed(1) : '—'} label={t('stats.avgFpt')} />
        <Stat value={player.popularity != null ? `${player.popularity}%` : '—'} label={t('stats.popularity')} />
        <Stat
          value={formatCreditChange(gain)}
          label={t('stats.gain')}
          tone={gain ? (gain > 0 ? colors.trendUp : colors.trendDown) : undefined}
        />
        <OutlookCell outlook={player.price_outlook} />
        <Sparkline prices={player.price_trend ?? []} />
        <MiniForm form={player.form ?? []} label={t('form')} />
      </View>
    </Pressable>
  );
}

/** The last 10 prices as a small line, rising green, falling red. */
function Sparkline({ prices }: { prices: number[] }) {
  if (prices.length < 2) return <View style={{ width: 44 }} />;
  const width = 44;
  const height = 20;
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const span = high - low || 1;
  const points = prices
    .map((price, index) => `${(index / (prices.length - 1)) * width},${height - ((price - low) / span) * (height - 2) - 1}`)
    .join(' ');
  const up = prices[prices.length - 1] >= prices[0];
  return (
    <Svg width={width} height={height}>
      <Polyline points={points} fill="none" stroke={up ? colors.trendUp : colors.trendDown} strokeWidth={1.5} />
    </Svg>
  );
}

/** The last 5 games as thin bars (a bad game red, average amber, good green). */
function MiniForm({ form, label }: { form: number[]; label: string }) {
  const games = form.slice(-5);
  const max = Math.max(...games, 25);
  return (
    <View style={{ alignItems: 'center', gap: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 18 }}>
        {Array.from({ length: 5 - games.length }, (_, index) => (
          <View key={`missing-${index}`} style={[styles.formBar, { height: 3, backgroundColor: 'rgba(255,255,255,0.15)' }]} />
        ))}
        {games.map((fpt, index) => (
          <View
            key={index}
            style={[
              styles.formBar,
              {
                height: Math.max((fpt / max) * 18, 3),
                backgroundColor: fpt < 5 ? colors.scoreLow : fpt <= 15 ? colors.scoreMid : colors.scoreHigh,
              },
            ]}
          />
        ))}
      </View>
      <AppText tone="muted" size={9} style={{ textTransform: 'uppercase' }}>
        {label}
      </AppText>
    </View>
  );
}

function Stat({ value, label, warn, tone }: { value: string; label: string; warn?: boolean; tone?: string }) {
  return (
    <View style={{ minWidth: 40, alignItems: 'center' }}>
      <AppText weight="bold" size={13} style={warn ? { color: colors.destructive } : tone ? { color: tone } : undefined}>
        {value}
      </AppText>
      <AppText tone="muted" size={9}>
        {label}
      </AppText>
    </View>
  );
}

/** A row of choices, one picked, scrolling sideways when it doesn't fit. */
export function Chips<T>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={{ gap: 4 }}>
      {label ? (
        <AppText tone="muted" size={11} style={{ textTransform: 'uppercase' }}>
          {label}
        </AppText>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {options.map((option) => {
          const picked = option.value === value;
          return (
            <Pressable
              key={String(option.value ?? 'all')}
              accessibilityRole="button"
              accessibilityState={{ selected: picked, disabled: option.disabled }}
              disabled={option.disabled}
              onPress={() => onChange(option.value)}
              style={[styles.chip, picked && styles.chipPicked, option.disabled && { opacity: 0.4 }]}>
              <AppText size={12} weight="semibold" style={picked ? { color: colors.background } : undefined}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  filters: { paddingHorizontal: 16, gap: 10, paddingBottom: 10 },
  search: {
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.field,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    color: colors.foreground,
    paddingHorizontal: 12,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  chip: { paddingHorizontal: 12, height: 30, borderRadius: 999, backgroundColor: colors.row, justifyContent: 'center' },
  chipPicked: { backgroundColor: colors.foreground },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 6 },
  row: { borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  flag: { width: 14, height: 14, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  tag: { maxWidth: 110, flexShrink: 1, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  formBar: { width: 4, borderRadius: 2 },
  buy: {
    width: 78,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

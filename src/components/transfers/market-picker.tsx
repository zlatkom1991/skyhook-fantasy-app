import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { Chips, PlayerRow } from '@/components/lineup/market';
import { PlayerSheet } from '@/components/player/player-sheet';
import { Grabber } from '@/components/sheet';
import { AppText } from '@/components/ui';
import { useGetTransferMarketQuery } from '@/features/transfers/transfersApi';
import type { Jersey } from '@/features/teams/types';
import type { DraftPosition } from '@/shared/features/draft/types';
import { formatCredits, MAX_PRICE } from '@/shared/features/players/credits';
import { displayClubName, listPlayerName, shortClubName } from '@/shared/features/players/player-name';
import type { PlayerSort } from '@/shared/features/players/types';
import { DEFAULT_MARKET_FILTER, filterMarketPlayers, marketClubs } from '@/shared/features/transfers/market-filter';
import type { KnownPlayer } from '@/shared/features/transfers/plan-draft';
import type { MarketCoach, MarketPlayer } from '@/shared/features/transfers/types';
import { colors, fonts, radius } from '@/lib/theme';

const POSITIONS: DraftPosition[] = ['guard', 'forward', 'center'];
const SORTS: PlayerSort[] = ['price', 'price_asc', 'avg_fpt', 'form', 'popularity', 'value'];
const PRICE_CAPS = [6, 8, 10, 12, 15];

/** Who's being replaced, and what's there to spend on the one who comes in. */
export type Replacing = {
  selling: KnownPlayer;
  // The budget with every other move made: what's left for this one.
  budgetWithout: number;
  // Already coming in on another move of the plan: left out.
  excluded: number[];
  // The one picked for this move, if any (a coach: his club's id).
  pickedId: number | null;
};

/**
 * Who comes in for the one sold, as the site's market: the league's
 * players (the sold one's position first) or, for a coach, its coaches.
 * A price over what's left shows red but can still be picked: another
 * move may free the money, and the plan's check judges the whole plan.
 */
export function TransferMarketSheet({
  teamId,
  jersey,
  replacing,
  coaches,
  onPick,
  onClose,
}: {
  teamId: number;
  jersey: Jersey;
  // Null: closed.
  replacing: Replacing | null;
  coaches: MarketCoach[];
  // A player's id, or a coach's club id.
  onPick: (id: number) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={replacing !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
        {replacing ? (
          replacing.selling.id < 0 ? (
            <CoachMarket replacing={replacing} coaches={coaches} onPick={onPick} />
          ) : (
            <PlayerMarket
              key={replacing.selling.id}
              teamId={teamId}
              jersey={jersey}
              replacing={replacing}
              onPick={onPick}
            />
          )
        ) : null}
      </View>
    </Modal>
  );
}

const availableOf = ({ selling, budgetWithout }: Replacing) =>
  Math.round((budgetWithout + (selling.value ?? 0)) * 10) / 10;

function Head({ replacing }: { replacing: Replacing }) {
  const t = useTranslations('Transfers.editor.market');
  return (
    <View style={styles.head}>
      <AppText weight="bold" size={18} numberOfLines={2}>
        {t('title', { name: replacing.selling.name })}
      </AppText>
      <AppText tone="muted" size={13}>
        {t('available', { value: availableOf(replacing) })}
      </AppText>
    </View>
  );
}

function PlayerMarket({
  teamId,
  jersey,
  replacing,
  onPick,
}: {
  teamId: number;
  jersey: Jersey;
  replacing: Replacing;
  onPick: (id: number) => void;
}) {
  const t = useTranslations('Transfers');
  const tFilter = useTranslations('Team.buyPlayerDialog');
  const [filter, setFilter] = useState(DEFAULT_MARKET_FILTER);
  const [position, setPosition] = useState<DraftPosition>(replacing.selling.position ?? 'guard');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<MarketPlayer | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const { data, isFetching } = useGetTransferMarketQuery({ teamId, position, search: query || undefined });

  const listed = (data?.players ?? []).filter((player) => !replacing.excluded.includes(player.id));
  const clubs = marketClubs(listed);
  // A club left without players here (another position, a search) stops filtering.
  const clubId = clubs.some((club) => club.id === filter.clubId) ? filter.clubId : null;
  const players = filterMarketPlayers(listed, { ...filter, clubId });
  const available = availableOf(replacing);
  const label = (player: MarketPlayer) =>
    player.owner
      ? t('editor.market.taken')
      : player.id === replacing.pickedId
        ? t('editor.market.picked')
        : t('editor.action.transfer');

  return (
    <>
      <Grabber />
      <Head replacing={replacing} />
      <View style={styles.filters}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('editor.market.search')}
          placeholderTextColor={colors.faint}
          style={styles.search}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        <Chips
          options={POSITIONS.map((value) => ({ value, label: tFilter(`positions.${value}`) }))}
          value={position}
          onChange={setPosition}
        />
        <Chips
          label={tFilter('sortBy')}
          options={SORTS.map((value) => ({ value, label: tFilter(`sorts.${value}`) }))}
          value={filter.sortBy}
          onChange={(sortBy) => setFilter({ ...filter, sortBy })}
        />
        <Chips
          label={tFilter('maxPrice')}
          options={[
            { value: MAX_PRICE, label: tFilter('anyPrice') },
            ...PRICE_CAPS.map((value) => ({ value, label: tFilter('upTo', { amount: value }) })),
          ]}
          value={filter.maxPrice}
          onChange={(maxPrice) => setFilter({ ...filter, maxPrice })}
        />
        <Chips
          label={tFilter('team')}
          options={[
            { value: null as number | null, label: tFilter('allTeams') },
            ...clubs.map((club) => ({ value: club.id as number | null, label: shortClubName(club) })),
          ]}
          value={clubId}
          onChange={(value) => setFilter({ ...filter, clubId: value })}
        />
        <View style={styles.toggle}>
          <AppText size={13} tone="muted">
            {t('editor.market.onlyFree')}
          </AppText>
          <Switch value={filter.freeOnly} onValueChange={(freeOnly) => setFilter({ ...filter, freeOnly })} />
        </View>
      </View>
      <FlatList
        data={players}
        keyExtractor={(player) => String(player.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          isFetching && !data ? (
            <ActivityIndicator color={colors.muted} style={{ marginTop: 24 }} />
          ) : (
            <AppText tone="muted" style={{ textAlign: 'center', marginTop: 24 }}>
              {t('editor.market.empty')}
            </AppText>
          )
        }
        renderItem={({ item, index }) => (
          <PlayerRow
            player={item}
            striped={index % 2 === 0}
            disabled={Boolean(item.owner) || item.id === replacing.pickedId}
            overBudget={!item.owner && (item.price ?? 0) > available + 0.001}
            label={label(item)}
            tag={item.owner?.name}
            onOpen={() => setViewing(item)}
            onBuy={() => onPick(item.id)}
          />
        )}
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
                {
                  label: viewing.owner
                    ? t('editor.market.takenBy', { team: viewing.owner.name })
                    : t('editor.action.transferFor', { amount: formatCredits(viewing.price ?? 0) }),
                  variant: 'primary',
                  disabled: Boolean(viewing.owner) || viewing.id === replacing.pickedId,
                  onPress: () => {
                    const id = viewing.id;
                    setViewing(null);
                    // After the player's sheet is gone: iOS won't close two at once.
                    setTimeout(() => onPick(id), 400);
                  },
                },
              ]
            : []
        }
        onClose={() => setViewing(null)}
      />
    </>
  );
}

/** The league's free coaches, each by his club and its game, with the win and loss coefficients. */
function CoachMarket({
  replacing,
  coaches,
  onPick,
}: {
  replacing: Replacing;
  coaches: MarketCoach[];
  onPick: (clubId: number) => void;
}) {
  const t = useTranslations('Transfers');
  const tRow = useTranslations('Team.buyPlayerDialog');
  const available = availableOf(replacing);
  // "OLY @ BAY · D1": whose coach he is and the game he coaches.
  const matchup = (coach: MarketCoach) => {
    const club = shortClubName({ code: coach.code ?? '', name: coach.name });
    const outlook = coach.coach_outlook;
    if (!outlook) return `${club} · ${tRow('noGame')}`;
    const opponent = shortClubName({ code: outlook.opponent.code ?? '', name: outlook.opponent.name ?? '' });
    const game = tRow(outlook.is_home ? 'matchupHome' : 'matchupAway', { club, opponent });
    return outlook.day ? `${game} · ${tRow('day', { day: outlook.day })}` : game;
  };
  const listed = coaches.filter((coach) => !replacing.excluded.includes(-coach.id));

  return (
    <>
      <Grabber />
      <Head replacing={replacing} />
      <FlatList
        data={listed}
        keyExtractor={(coach) => String(coach.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <AppText tone="muted" style={{ textAlign: 'center', marginTop: 24 }}>
            {t('editor.market.empty')}
          </AppText>
        }
        renderItem={({ item, index }) => {
          const picked = item.id === replacing.pickedId;
          const outlook = item.coach_outlook;
          return (
            <View style={[styles.coachRow, { backgroundColor: index % 2 === 0 ? colors.row : colors.rowAlt }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText weight="semibold" size={14} numberOfLines={1}>
                  {item.coach_name ? listPlayerName(item.coach_name) : displayClubName(item.name)}
                </AppText>
                <AppText tone="muted" size={12} numberOfLines={1}>
                  {matchup(item)}
                </AppText>
              </View>
              <View style={{ width: 40, alignItems: 'center' }}>
                <AppText weight="bold" size={11} style={{ color: colors.scoreHigh }}>
                  {outlook ? `×${outlook.win_multiplier}` : '—'}
                </AppText>
                <AppText weight="bold" size={11} style={{ color: colors.scoreLow }}>
                  {outlook ? `×${outlook.loss_multiplier}` : ''}
                </AppText>
                <AppText tone="muted" size={9}>
                  {t('editor.coefficients')}
                </AppText>
              </View>
              <View style={{ width: 44, alignItems: 'center' }}>
                <AppText
                  weight="bold"
                  size={13}
                  style={(item.price ?? 0) > available + 0.001 ? { color: colors.destructive } : undefined}>
                  {formatCredits(item.price ?? 0)}
                </AppText>
                <AppText tone="muted" size={9}>
                  CR
                </AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={picked}
                onPress={() => onPick(item.id)}
                style={[styles.pick, picked && { opacity: 0.45 }]}>
                <AppText size={12} weight="semibold">
                  {picked ? t('editor.market.picked') : t('editor.action.transfer')}
                </AppText>
              </Pressable>
            </View>
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.background },
  head: { paddingHorizontal: 16, paddingBottom: 8, gap: 2 },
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
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 6 },
  coachRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  pick: {
    width: 78,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { CoachJacket } from '@/components/coach-jacket';
import { Form, NextGames, PriceHistory, Section, SellValue, StatCell, SummaryStats } from '@/components/player/sections';
import { Grabber } from '@/components/sheet';
import { AppText, Button } from '@/components/ui';
import type { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import { useGetCoachesQuery, useGetCoachSummaryQuery } from '@/features/players/playersApi';
import type { CoachSuit, Jersey } from '@/features/teams/types';
import { ART } from '@/shared/art';
import type { CoachSummary, EuroleagueTeam } from '@/shared/features/euroleague-teams/types';
import { formatCreditChange, formatCredits } from '@/shared/features/players/credits';
import { displayClubName, listPlayerName, shortClubName } from '@/shared/features/players/player-name';
import { colors, radius } from '@/lib/theme';

type Editor = ReturnType<typeof useLineupEditor>;

/**
 * The site's coach dialog, as a sheet: the coach in the team's suit, his
 * headline numbers, his sale, changing him, his tactic, the round's coach
 * index, then his form, schedule, price and Mastermind record.
 */
export function CoachSheet({
  open,
  editor,
  teamId,
  seasonId,
  roundId,
  jersey,
  suit,
  readOnly,
  onOpenTactic,
  onClose,
}: {
  open: boolean;
  editor: Editor;
  teamId: number;
  seasonId: number;
  roundId: number;
  jersey: Jersey;
  suit?: CoachSuit | null;
  readOnly: boolean;
  onOpenTactic: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [picking, setPicking] = useState(false);
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
        {picking ? (
          <CoachPicker
            editor={editor}
            seasonId={seasonId}
            roundId={roundId}
            onPicked={() => {
              setPicking(false);
              onClose();
            }}
            onBack={() => setPicking(false)}
          />
        ) : (
          <Body
            editor={editor}
            teamId={teamId}
            jersey={jersey}
            suit={suit}
            readOnly={readOnly}
            onChange={() => setPicking(true)}
            onOpenTactic={() => {
              onClose();
              onOpenTactic();
            }}
            onClose={onClose}
          />
        )}
      </View>
    </Modal>
  );
}

function Body({
  editor,
  teamId,
  jersey,
  suit,
  readOnly,
  onChange,
  onOpenTactic,
  onClose,
}: {
  editor: Editor;
  teamId: number;
  jersey: Jersey;
  suit?: CoachSuit | null;
  readOnly: boolean;
  onChange: () => void;
  onOpenTactic: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('TeamLineup.coachDialog');
  const tTactic = useTranslations('TeamLineup.coachTactic');
  const coach = editor.coach;
  const { data: summary, isFetching } = useGetCoachSummaryQuery(
    { teamId, coachId: coach?.id ?? 0 },
    { skip: !coach },
  );
  const loading = isFetching && summary === undefined;
  const tactic = editor.draft.coachTactic ?? null;
  // Changing him: a Classic team, before his club's game.
  const canChange = editor.canBuy && !readOnly && !coach?.locked;
  const saved = !editor.coachChanged && coach?.purchase_price != null && coach.sell_price != null;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Grabber />
      <View style={styles.header}>
        <View style={styles.jacket}>
          <CoachJacket jersey={jersey} suit={suit} size={64} />
        </View>
        <View style={styles.identity}>
          <AppText weight="bold" size={20} numberOfLines={1}>
            {coach ? (coach.coach_name ? listPlayerName(coach.coach_name) : displayClubName(coach.name)) : t('select')}
          </AppText>
          <AppText tone="muted" size={12} numberOfLines={1}>
            {coach ? `${t('role')} · ${displayClubName(coach.name)}` : t('role')}
          </AppText>
        </View>
      </View>

      {coach ? (
        <SummaryStats
          credits={summary?.credits ?? coach.credits ?? coach.price}
          avg={summary?.avg_points}
          gain={summary?.gain}
          outlook={summary?.price_outlook}
          popularity={summary?.popularity}
          loading={loading}
        />
      ) : null}

      {saved && coach ? (
        <SellValue purchase={coach.purchase_price!} current={coach.credits ?? null} sell={coach.sell_price!} />
      ) : null}

      {canChange ? <Button label={coach ? t('change') : t('select')} variant="secondary" onPress={onChange} /> : null}

      {coach && editor.hasCoach ? (
        <Section title={tTactic('title')}>
          <Pressable accessibilityRole="button" onPress={onOpenTactic} style={styles.tacticRow}>
            <AppText size={14} weight="semibold" style={{ flex: 1 }}>
              {tactic ? tTactic(`names.${tactic}`) : tTactic('none')}
            </AppText>
            <AppText size={13} style={{ color: colors.vip }}>
              {tTactic('pick')}
            </AppText>
          </Pressable>
        </Section>
      ) : null}

      {loading ? <ActivityIndicator color={colors.muted} /> : null}
      {summary ? (
        <>
          <NextRound outlook={summary.next_round} />
          <Form games={summary.games.map((game) => ({ round_number: game.round_number, fpt: game.points }))} />
          <NextGames games={summary.next_games} />
          <PriceHistory history={summary.price_history} changes={summary.price_changes} />
          <Mastermind record={summary.mastermind} />
        </>
      ) : null}
    </ScrollView>
  );
}

// "+10" × 1.25 => "+13": what a result turns into with the multiplier.
function indexed(base: number, multiplier: number): string {
  const value = Math.sign(base) * Math.round(Math.abs(base * multiplier));
  return value > 0 ? `+${value}` : String(value).replace('-', '−');
}

/** The round's coach index: his club's game, both power ranks, and the win and loss multipliers. */
function NextRound({ outlook }: { outlook: CoachSummary['next_round'] }) {
  const t = useTranslations('TeamLineup.coachDialog.nextRound');
  if (!outlook) return null;
  const opponent = outlook.opponent.code ?? displayClubName(outlook.opponent.name ?? '?');
  const win = outlook.win_multiplier;
  const loss = outlook.loss_multiplier;
  return (
    <Section title={t('title', { number: outlook.round_number })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText weight="bold" size={14} numberOfLines={1}>
            {t(outlook.is_home ? 'home' : 'away', { opponent })}
          </AppText>
          <AppText tone="muted" size={11}>
            {t('ranks', { rank: outlook.power_rank ?? '—', opponent: outlook.opponent.power_rank ?? '—' })}
          </AppText>
        </View>
        <Multiplier
          value={win}
          label={t('win')}
          example={t('example', { from: '+10', to: indexed(10, win) })}
          tone={win > 1 ? colors.scoreHigh : win < 1 ? colors.scoreMid : undefined}
        />
        <Multiplier
          value={loss}
          label={t('loss')}
          example={t('example', { from: '−10', to: indexed(-10, loss) })}
          tone={loss > 1 ? colors.scoreLow : loss < 1 ? colors.scoreHigh : undefined}
        />
      </View>
    </Section>
  );
}

function Multiplier({ value, label, example, tone }: { value: number; label: string; example: string; tone?: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 56 }}>
      <AppText weight="bold" size={16} style={tone ? { color: tone } : undefined}>
        {`×${value}`}
      </AppText>
      <AppText tone="muted" size={9} style={{ textTransform: 'uppercase' }}>
        {label}
      </AppText>
      <AppText tone="muted" size={10}>
        {example}
      </AppText>
    </View>
  );
}

/** How Mastermind has gone on this coach across every team this season. */
function Mastermind({ record }: { record: CoachSummary['mastermind'] }) {
  const t = useTranslations('TeamLineup.coachDialog.mastermind');
  return (
    <Section title={t('title')}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Image source={ART['/boosters/shapes/mastermind.png']} style={{ width: 40, height: 40 }} contentFit="contain" />
        <StatCell label={t('activations')} value={String(record.activations)} />
        <StatCell label={t('rate')} value={record.rate === null ? '—' : `${record.rate}%`} />
        <StatCell label={t('extraPoints')} value={`+${record.extra_points}`} />
        <StatCell label={t('avgExtra')} value={record.avg_extra === null ? '—' : record.avg_extra.toFixed(1)} />
      </View>
      <AppText tone="muted" size={11} style={{ marginTop: 6 }}>
        {t('note', { fielded: record.fielded })}
      </AppText>
    </Section>
  );
}

const SORTS = ['price', 'price_asc', 'avg_points', 'popularity', 'win', 'loss'] as const;
type CoachSort = (typeof SORTS)[number];

const SORT_KEY: Record<CoachSort, (coach: EuroleagueTeam) => number | null> = {
  price: (coach) => coach.price,
  price_asc: (coach) => (coach.price === null ? null : -coach.price),
  avg_points: (coach) => coach.avg_points ?? null,
  popularity: (coach) => coach.popularity ?? null,
  win: (coach) => coach.coach_outlook?.win_multiplier ?? null,
  loss: (coach) => (coach.coach_outlook ? -coach.coach_outlook.loss_multiplier : null),
};

/**
 * Picking the coach, as the site's coach picker: each club's coach this
 * round with his game, the win and loss multipliers, his numbers and
 * price, sorted as asked. One too dear for the budget (with the current
 * coach sold) can't be picked.
 */
function CoachPicker({
  editor,
  seasonId,
  roundId,
  onPicked,
  onBack,
}: {
  editor: Editor;
  seasonId: number;
  roundId: number;
  onPicked: () => void;
  onBack: () => void;
}) {
  const t = useTranslations('Team.coachPickerDialog');
  const tApp = useTranslations('App.team');
  const [sortBy, setSortBy] = useState<CoachSort>('price');
  const { data, isFetching } = useGetCoachesQuery({ seasonId, roundId });
  const current = editor.coach;
  // What's there to spend on him: the budget with the current coach sold.
  const sale = current ? (editor.coachChanged ? (current.credits ?? current.price ?? 0) : (current.sell_price ?? current.purchase_price ?? 0)) : 0;
  const available = editor.budget + sale;
  const key = SORT_KEY[sortBy];
  const coaches = (data ?? [])
    .filter((coach) => coach.price !== null)
    .map((coach, index) => ({ coach, index, value: key(coach) }))
    .sort((a, b) => (a.value === b.value ? a.index - b.index : a.value === null ? 1 : b.value === null ? -1 : b.value - a.value))
    .map(({ coach }) => coach);

  return (
    <View style={{ flex: 1 }}>
      <Grabber />
      <View style={styles.pickerHead}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={12}>
          <AppText size={22} tone="muted">
            ‹
          </AppText>
        </Pressable>
        <View style={{ flex: 1 }}>
          <AppText weight="bold" size={18}>
            {t('title')}
          </AppText>
          {Number.isFinite(available) ? (
            <AppText tone="muted" size={13}>
              {tApp('budget', { amount: formatCredits(available) })}
            </AppText>
          ) : null}
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.sorts}>
        {SORTS.map((value) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: sortBy === value }}
            onPress={() => setSortBy(value)}
            style={[styles.chip, sortBy === value && { backgroundColor: colors.foreground }]}>
            <AppText size={12} weight="semibold" style={sortBy === value ? { color: colors.background } : undefined}>
              {t(`filters.sorts.${value}`)}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={coaches}
        keyExtractor={(coach) => String(coach.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 6 }}
        ListEmptyComponent={isFetching ? <ActivityIndicator color={colors.muted} style={{ marginTop: 24 }} /> : undefined}
        renderItem={({ item, index }) => {
          const picked = item.id === current?.id;
          const tooDear = (item.price ?? 0) > available + 0.001;
          const club = shortClubName({ code: item.code ?? '', name: item.name });
          const outlook = item.coach_outlook;
          const matchup = outlook
            ? t(outlook.is_home ? 'matchupHome' : 'matchupAway', {
                club,
                opponent: shortClubName({ code: outlook.opponent.code ?? '', name: outlook.opponent.name ?? '' }),
              }) + (outlook.day ? ` · D${outlook.day}` : '')
            : `${club} · ${t('noGame')}`;
          return (
            <View style={[styles.row, { backgroundColor: index % 2 === 0 ? colors.row : colors.rowAlt }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText weight="semibold" size={14} numberOfLines={1}>
                  {item.coach_name ? listPlayerName(item.coach_name) : displayClubName(item.name)}
                </AppText>
                <AppText tone="muted" size={12} numberOfLines={1}>
                  {matchup}
                </AppText>
                <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
                  <AppText size={11} tone="muted">{`${t('stats.avgPoints')} ${item.avg_points != null ? item.avg_points.toFixed(1) : '—'}`}</AppText>
                  <AppText size={11} tone="muted">{`${t('stats.popularity')} ${item.popularity != null ? `${item.popularity}%` : '—'}`}</AppText>
                  <AppText size={11} tone="muted">{`${t('stats.gain')} ${formatCreditChange(item.gain)}`}</AppText>
                </View>
              </View>
              <View style={{ alignItems: 'center', width: 44 }}>
                <AppText weight="bold" size={11} style={{ color: colors.scoreHigh }}>
                  {outlook ? `×${outlook.win_multiplier}` : '—'}
                </AppText>
                <AppText weight="bold" size={11} style={{ color: colors.scoreLow }}>
                  {outlook ? `×${outlook.loss_multiplier}` : ''}
                </AppText>
                <AppText tone="muted" size={9}>
                  W/L
                </AppText>
              </View>
              <View style={{ alignItems: 'center', width: 44 }}>
                <AppText weight="bold" size={13} style={tooDear ? { color: colors.destructive } : undefined}>
                  {formatCredits(item.price)}
                </AppText>
                <AppText tone="muted" size={9}>
                  {t('stats.credits')}
                </AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={picked || tooDear}
                onPress={() => {
                  editor.changeCoach({ ...item, purchase_price: item.price, credits: item.price });
                  onPicked();
                }}
                style={[styles.select, (picked || tooDear) && { opacity: 0.45 }]}>
                <AppText size={12} weight="semibold">
                  {picked ? t('selected') : t('select')}
                </AppText>
              </Pressable>
            </View>
          );
        }}
      />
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
  jacket: { backgroundColor: colors.row, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' },
  identity: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 2, paddingHorizontal: 14, paddingVertical: 10 },
  tacticRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickerHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  sorts: { paddingHorizontal: 16, paddingBottom: 10, gap: 6 },
  chip: { paddingHorizontal: 12, height: 30, borderRadius: 999, backgroundColor: colors.row, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  select: {
    width: 72,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

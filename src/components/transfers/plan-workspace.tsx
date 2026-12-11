import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { PlayerSheet, type SheetAction } from '@/components/player/player-sheet';
import { BottomSheet } from '@/components/sheet';
import { TransferMarketSheet } from '@/components/transfers/market-picker';
import { TransferCourt } from '@/components/transfers/transfer-court';
import { AppText, Button } from '@/components/ui';
import { useGetLineupQuery } from '@/features/lineup/lineupApi';
import type { CoachSuit, Jersey } from '@/features/teams/types';
import {
  apiMessage,
  usePlanCheck,
} from '@/features/transfers/use-plan-check';
import {
  transfersApi,
  useCreateTransferPlanMutation,
  useDeleteTransferPlanMutation,
  useUpdateTransferPlanMutation,
} from '@/features/transfers/transfersApi';
import { useAppDispatch } from '@/lib/store/store';
import type { DraftPosition } from '@/shared/features/draft/types';
import { formatCredits } from '@/shared/features/players/credits';
import { listPlayerName } from '@/shared/features/players/player-name';
import { courtAfter, type CourtAfter, type CourtCard } from '@/shared/features/transfers/court-after';
import {
  budgetAfterAll,
  isComplete,
  knownPlayers,
  movesOf,
  positionsAfter,
  toInput,
  type DraftMove,
  type KnownPlayer,
} from '@/shared/features/transfers/plan-draft';
import type { PlanCheck, TransferMarket, TransferPlan } from '@/shared/features/transfers/types';
import { colors, radius } from '@/lib/theme';

const ORDER: DraftPosition[] = ['guard', 'forward', 'center'];

/**
 * One plan being edited, as the site's: its moves (who comes in,
 * mandatory or not), the check of every outcome and save / delete, then
 * the team on the court as it would be after the plan. A card's button
 * sells its player or takes the transfer back.
 */
export function PlanWorkspace({
  teamId,
  plan,
  plans,
  market,
  limit,
  roundId,
  jersey,
  suit,
  court,
  width,
  initialSell,
  onSelect,
  onDirtyChange,
  onNotice,
}: {
  teamId: number;
  // Undefined: a new plan.
  plan: TransferPlan | undefined;
  plans: TransferPlan[];
  market: TransferMarket;
  limit: number;
  // The round planned for: its lineup lays out the court.
  roundId: number;
  jersey: Jersey;
  suit?: CoachSuit | null;
  court: string;
  width: number;
  // A new plan that starts by selling this player.
  initialSell?: number;
  // `force`: after a save or delete, nothing left to lose.
  onSelect: (plan: number | 'new', force?: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
  onNotice: (text: string) => void;
}) {
  const t = useTranslations('Transfers.editor');
  const dispatch = useAppDispatch();
  const [createPlan, creating] = useCreateTransferPlanMutation();
  const [updatePlan, updating] = useUpdateTransferPlanMutation();
  const [deletePlan] = useDeleteTransferPlanMutation();
  const startsWithSale = !plan && initialSell !== undefined && market.roster.some((row) => row.id === initialSell);
  const [moves, setMoves] = useState<DraftMove[]>(() =>
    startsWithSale ? [{ sellId: initialSell as number, buyId: null, mandatory: true }] : movesOf(plan),
  );
  // The move whose replacement is being picked, or 'sell' while waiting for the player to sell.
  const [picking, setPicking] = useState<number | 'sell' | null>(startsWithSale ? 0 : null);
  const [viewing, setViewing] = useState<CourtCard | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { data: lineup } = useGetLineupQuery({ teamId, roundId }, { skip: roundId === 0 });
  const { check, error, checking } = usePlanCheck(teamId, moves);

  const known = knownPlayers(market.roster, market.players, plans, market.coaches ?? [], market.coach ?? null);
  const budget = market.budget;
  const full = moves.length >= limit;
  const dirty =
    JSON.stringify(toInput(moves)) !== JSON.stringify(toInput(movesOf(plan))) ||
    moves.length !== (plan?.moves.length ?? 0);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  const saving = creating.isLoading || updating.isLoading;
  const canSave = isComplete(moves) && check?.valid === true && dirty && !saving;
  const layout = courtAfter(lineup, market.roster, moves, known, market.coach?.id ?? null);
  const selling = typeof picking === 'number' ? known.get(moves[picking]?.sellId) : undefined;

  const sell = (id: number) => {
    if (full) return;
    const next = [...moves, { sellId: id, buyId: null, mandatory: true }];
    setMoves(next);
    setPicking(next.length - 1);
  };
  const removeMove = (index: number) => {
    setMoves(moves.filter((_, i) => i !== index));
    setPicking(null);
  };
  const pickBuy = (id: number) => {
    setMoves(moves.map((move, i) => (i === picking ? { ...move, buyId: id } : move)));
    setPicking(null);
  };

  const save = async () => {
    setSaveError(null);
    const input = toInput(moves);
    const result = plan
      ? await updatePlan({ teamId, planId: plan.id, moves: input })
      : await createPlan({ teamId, moves: input });
    if ('error' in result) {
      setSaveError(apiMessage(result.error) ?? t('invalid'));
      return;
    }
    onNotice(t('saved'));
    onDirtyChange(false);
    if (!plan && result.data) {
      // The new plan in the list before it opens, so its tab is there.
      const created = result.data;
      dispatch(
        transfersApi.util.updateQueryData('getTransferPlans', { teamId }, (overview) => {
          if (!overview.plans.some((other) => other.id === created.id)) overview.plans.push(created);
        }),
      );
      onSelect(created.id, true);
    }
  };

  const remove = () => {
    if (!plan) return;
    Alert.alert(t('confirmDelete'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          const result = await deletePlan({ teamId, planId: plan.id });
          if ('error' in result) {
            setSaveError(apiMessage(result.error) ?? t('invalid'));
            return;
          }
          onDirtyChange(false);
          onSelect(plans.find((other) => other.id !== plan.id)?.id ?? 'new', true);
        },
      },
    ]);
  };

  // A card's actions: sell one who stays; for one coming in, change who
  // comes or take the move back; for one sold with no replacement yet,
  // take it back.
  const actionsFor = (card: CourtCard): SheetAction[] => {
    if (card.state === 'kept') {
      return [{ label: t('action.sell'), variant: 'danger', disabled: full, onPress: () => sell(card.player.id) }];
    }
    const index = card.moveIndex ?? 0;
    const keep: SheetAction = { label: t('action.keep'), variant: 'secondary', onPress: () => removeMove(index) };
    return card.state === 'out'
      ? [keep]
      : [{ label: t('action.change'), variant: 'primary', onPress: () => setPicking(index) }, keep];
  };
  // From a sheet: closed first, then the action (iOS won't open the market while a sheet leaves).
  const fromSheet = (actions: SheetAction[]): SheetAction[] =>
    actions.map((action) => ({
      ...action,
      onPress: () => {
        setViewing(null);
        setTimeout(action.onPress, 400);
      },
    }));

  return (
    <View style={{ gap: 16 }}>
      <View style={styles.pad}>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <AppText weight="bold" size={14} style={styles.upper}>
              {plan ? t('plan', { number: plan.priority }) : t('new')}
            </AppText>
            <AppText tone="muted" size={12}>
              {t('count', { count: moves.length, limit })}
            </AppText>
          </View>
          <MoveRows
            moves={moves}
            known={known}
            activeIndex={typeof picking === 'number' ? picking : null}
            onPickBuy={setPicking}
            onToggleMandatory={(index) =>
              setMoves(moves.map((move, i) => (i === index ? { ...move, mandatory: !move.mandatory } : move)))
            }
            onRemove={removeMove}
          />
          <View style={styles.addRow}>
            <Pressable
              accessibilityRole="button"
              disabled={full}
              onPress={() => setPicking('sell')}
              style={[styles.add, full && { opacity: 0.4 }]}>
              <AppText weight="semibold" size={14} tone="muted">
                {t('addTransfer')}
              </AppText>
            </Pressable>
          </View>
          <Footer
            check={check}
            error={saveError ?? error}
            checking={checking}
            complete={isComplete(moves)}
            mandatoryCount={moves.filter((move) => move.mandatory).length}
            budget={budget}
            positions={positionsAfter(market.roster, moves, known)}
            canSave={canSave}
            saving={saving}
            onSave={save}
            remove={
              plan
                ? { label: t('delete'), run: remove }
                : moves.length > 0
                  ? { label: t('cancel'), run: () => setMoves([]) }
                  : null
            }
          />
        </View>
      </View>

      <View style={[styles.pad, { gap: 4 }]}>
        <View style={styles.afterHead}>
          <AppText weight="bold" size={12} style={[styles.upper, { color: 'rgba(255,255,255,0.8)' }]}>
            {t('after')}
          </AppText>
          <AppText tone="muted" size={12} style={{ fontVariant: ['tabular-nums'] }}>
            {t('budgetNow', { from: budget, to: budgetAfterAll(budget, moves, known) })}
          </AppText>
        </View>
        <AppText tone="muted" size={12}>
          {t('courtLegend')}
        </AppText>
      </View>
      <TransferCourt
        layout={layout}
        jersey={jersey}
        suit={suit}
        court={court}
        width={width}
        full={full}
        onAction={(card) => {
          const actions = actionsFor(card);
          actions[actions.length - 1].onPress();
        }}
        onOpen={setViewing}
      />

      <SellPicker open={picking === 'sell'} layout={layout} onPick={sell} onClose={() => setPicking(null)} />
      <TransferMarketSheet
        teamId={teamId}
        jersey={jersey}
        coaches={market.coaches ?? []}
        replacing={
          selling && typeof picking === 'number'
            ? {
                selling,
                budgetWithout: budgetAfterAll(budget, moves, known, picking),
                excluded: moves.filter((_, i) => i !== picking).flatMap((move) => (move.buyId === null ? [] : [move.buyId])),
                pickedId:
                  moves[picking]?.buyId == null
                    ? null
                    : selling.id < 0
                      ? -(moves[picking].buyId as number)
                      : moves[picking].buyId,
              }
            : null
        }
        onPick={(id) => pickBuy(selling && selling.id < 0 ? -id : id)}
        onClose={() => setPicking(null)}
      />
      <PlayerSheet
        player={
          viewing && viewing.player.id > 0
            ? {
                id: viewing.player.id,
                name: viewing.player.name,
                position: viewing.player.position,
                secondary_position: viewing.player.secondary_position,
                jersey_number: viewing.player.jersey_number,
                status: viewing.player.status,
                club: viewing.player.euroleague_team,
              }
            : null
        }
        teamId={teamId}
        jersey={jersey}
        actions={viewing ? fromSheet(actionsFor(viewing)) : []}
        onClose={() => setViewing(null)}
      />
      <BottomSheet visible={Boolean(viewing && viewing.player.id < 0)} onClose={() => setViewing(null)}>
        {viewing ? (
          <>
            <View>
              <AppText weight="bold" size={17}>
                {viewing.player.name}
              </AppText>
              <AppText tone="muted" size={13}>
                {viewing.player.coach?.name ?? ''}
              </AppText>
            </View>
            {fromSheet(actionsFor(viewing)).map((action) => (
              <Button
                key={action.label}
                label={action.label}
                variant={action.variant ?? 'secondary'}
                disabled={action.disabled}
                onPress={action.onPress}
              />
            ))}
          </>
        ) : null}
      </BottomSheet>
    </View>
  );
}

/**
 * The plan's moves, one per row: who's sold (dimmed) over who comes in
 * (a tap opens the market for him), a star for a mandatory move (empty:
 * optional) and a way to drop it.
 */
function MoveRows({
  moves,
  known,
  activeIndex,
  onPickBuy,
  onToggleMandatory,
  onRemove,
}: {
  moves: DraftMove[];
  known: Map<number, KnownPlayer>;
  activeIndex: number | null;
  onPickBuy: (index: number) => void;
  onToggleMandatory: (index: number) => void;
  onRemove: (index: number) => void;
}) {
  const t = useTranslations('Transfers.editor');
  if (moves.length === 0) return null;
  return (
    <View>
      <View style={styles.rowsHead}>
        <AppText weight="bold" size={10} tone="muted" style={styles.upper}>
          {t('header.moves')}
        </AppText>
      </View>
      {moves.map((move, index) => (
        <View key={`${move.sellId}-${index}`} style={[styles.move, activeIndex === index && styles.moveActive]}>
          <AppText weight="bold" size={14} tone="muted" style={{ width: 18 }}>
            {index + 1}
          </AppText>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Side player={known.get(move.sellId)} muted />
            <Pressable accessibilityRole="button" onPress={() => onPickBuy(index)}>
              {move.buyId === null ? (
                <AppText weight="bold" size={14} style={{ color: '#7dd3fc' }}>
                  {`↳ ${t('choose')}`}
                </AppText>
              ) : (
                <Side player={known.get(move.buyId)} />
              )}
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ checked: move.mandatory }}
            accessibilityLabel={move.mandatory ? t('star.makeOptional') : t('star.makeMandatory')}
            onPress={() => onToggleMandatory(index)}
            hitSlop={6}
            style={styles.iconButton}>
            <AppText size={20} style={{ color: move.mandatory ? '#fbbf24' : 'rgba(255,255,255,0.4)' }}>
              {move.mandatory ? '★' : '☆'}
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('remove', { number: index + 1 })}
            onPress={() => onRemove(index)}
            hitSlop={6}
            style={styles.iconButton}>
            <AppText size={16} tone="muted">
              ✕
            </AppText>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

function Side({ player, muted = false }: { player: KnownPlayer | undefined; muted?: boolean }) {
  const t = useTranslations('Transfers');
  if (!player) return null;
  const prefix = player.id < 0 ? t('short.coach') : player.position ? t(`short.${player.position}`) : '';
  const tone = muted ? { color: 'rgba(255,255,255,0.45)' } : undefined;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <AppText weight="bold" size={muted ? 12 : 14} style={[{ width: 20 }, tone ?? { color: 'rgba(255,255,255,0.55)' }]}>
        {muted ? prefix : `↳${prefix}`}
      </AppText>
      <AppText weight={muted ? 'regular' : 'bold'} size={muted ? 13 : 14} numberOfLines={1} style={[{ flex: 1 }, tone]}>
        {listPlayerName(player.name)}
      </AppText>
      <AppText size={muted ? 12 : 13} style={[{ fontVariant: ['tabular-nums'] }, tone]}>
        {player.value != null ? formatCredits(player.value) : ''}
      </AppText>
    </View>
  );
}

/**
 * The plan's footer: whether it works in every outcome, the budget now,
 * the worst outcome's and the roster's positions after it, why it
 * doesn't work when it doesn't, and delete / save.
 */
function Footer({
  check,
  error,
  checking,
  complete,
  mandatoryCount,
  budget,
  positions,
  canSave,
  saving,
  onSave,
  remove,
}: {
  check: PlanCheck | null;
  error: string | null;
  checking: boolean;
  complete: boolean;
  mandatoryCount: number;
  budget: number;
  positions: Record<DraftPosition, number>;
  canSave: boolean;
  saving: boolean;
  onSave: () => void;
  remove: { label: string; run: () => void } | null;
}) {
  const t = useTranslations('Transfers');
  const failing = check?.outcomes.find((outcome) => !outcome.budget_ok || !outcome.positions_ok);
  const status = error
    ? { dot: '#f87171', text: t('editor.status.invalid') }
    : !complete
      ? { dot: 'rgba(255,255,255,0.3)', text: t('editor.status.incomplete') }
      : checking || !check
        ? { dot: 'rgba(255,255,255,0.3)', text: t('editor.checking') }
        : check.valid
          ? { dot: '#4ade80', text: t('editor.valid') }
          : { dot: '#f87171', text: t('editor.invalid') };
  const note =
    error ??
    (failing
      ? !failing.budget_ok
        ? t('editor.note.budget', { moves: failing.moves.join(', '), value: formatCredits(failing.budget) })
        : t('editor.note.positions', { moves: failing.moves.join(', ') })
      : check?.valid && mandatoryCount === 0
        ? t('editor.noMandatory')
        : null);
  const worst = check?.worst_budget ?? null;

  return (
    <View style={styles.footer}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={[styles.dot, { backgroundColor: status.dot }]} />
        <AppText weight="semibold" size={14} style={{ flex: 1 }}>
          {status.text}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat label={t('editor.stats.budgetNow')} value={`${formatCredits(budget)} CR`} />
        <Stat
          label={t('editor.stats.worst')}
          value={worst !== null ? `${formatCredits(worst)} CR` : '—'}
          bad={worst !== null && worst < 0}
        />
        <Stat
          label={t('editor.stats.positions')}
          value={ORDER.map((position) => `${positions[position]}${t(`short.${position}`)}`).join(' · ')}
          bad={Boolean(failing && !failing.positions_ok)}
        />
      </View>
      {note ? (
        <AppText size={12} style={{ color: error || failing ? '#fca5a5' : '#fde68a' }}>
          {note}
        </AppText>
      ) : null}
      <AppText tone="muted" size={11}>
        {t('editor.legend')}
      </AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {remove ? (
          <Pressable accessibilityRole="button" onPress={remove.run} hitSlop={6}>
            <AppText weight="semibold" size={14} style={{ color: '#f87171' }}>
              {remove.label}
            </AppText>
          </Pressable>
        ) : null}
        <Button
          label={t('editor.save')}
          onPress={onSave}
          loading={saving}
          disabled={!canSave}
          style={{ marginLeft: 'auto', paddingHorizontal: 20 }}
        />
      </View>
    </View>
  );
}

function Stat({ label, value, bad = false }: { label: string; value: string; bad?: boolean }) {
  return (
    <View style={styles.stat}>
      <AppText weight="semibold" size={9} tone="muted" numberOfLines={1} style={styles.upper}>
        {label}
      </AppText>
      <AppText
        weight="bold"
        size={13}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[{ fontVariant: ['tabular-nums'] }, bad && { color: '#f87171' }]}>
        {value}
      </AppText>
    </View>
  );
}

/** Who's still on the team (not sold in this plan), lineup order. */
function keptCards(layout: CourtAfter): CourtCard[] {
  return [
    ...layout.starters.map((starter) => starter.card),
    ...(layout.sixth ? [layout.sixth] : []),
    ...layout.bench,
    ...layout.reserves,
    ...(layout.coach ? [layout.coach] : []),
  ].filter((card) => card.state === 'kept');
}

/** "Add transfer": the players (and coach) still kept, to pick the one going out. */
function SellPicker({
  open,
  layout,
  onPick,
  onClose,
}: {
  open: boolean;
  layout: CourtAfter;
  onPick: (id: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations('Transfers.editor');
  return (
    <BottomSheet visible={open} onClose={onClose}>
      <View style={{ gap: 2 }}>
        <AppText weight="bold" size={17}>
          {t('sellTitle')}
        </AppText>
        <AppText tone="muted" size={13}>
          {t('sellHint')}
        </AppText>
      </View>
      <View style={{ gap: 6 }}>
        {keptCards(layout).map((card) => (
          <Pressable
            key={card.player.id}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              // After the list is gone: iOS won't open the market while it leaves.
              setTimeout(() => onPick(card.player.id), 400);
            }}
            style={styles.sellRow}>
            <AppText weight="bold" size={11} style={[styles.upper, { width: 56, color: '#93c5fd' }]}>
              {card.player.coach
                ? t('positions.coach')
                : card.player.position
                  ? t(`positions.${card.player.position}`)
                  : '—'}
            </AppText>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText weight="bold" size={14} numberOfLines={1}>
                {card.player.coach ? card.player.name : listPlayerName(card.player.name)}
              </AppText>
              <AppText tone="muted" size={12}>
                {card.player.euroleague_team.code}
              </AppText>
            </View>
            <AppText weight="bold" size={14} style={{ fontVariant: ['tabular-nums'] }}>
              {t('sellFor', { value: formatCredits(card.player.value ?? card.player.price) })}
            </AppText>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  upper: { textTransform: 'uppercase', letterSpacing: 0.5 },
  card: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, padding: 12, paddingBottom: 8 },
  afterHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8, rowGap: 2 },
  rowsHead: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.04)' },
  move: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  moveActive: { backgroundColor: 'rgba(56, 189, 248, 0.06)' },
  iconButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  addRow: { padding: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.06)' },
  add: {
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    gap: 10,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stat: { flex: 1, minWidth: 0, gap: 2, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.04)', paddingHorizontal: 8, paddingVertical: 7 },
  sellRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.row,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});

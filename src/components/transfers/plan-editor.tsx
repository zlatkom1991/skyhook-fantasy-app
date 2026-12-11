import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Countdown } from '@/components/lineup/status-bar';
import { GuideLink } from '@/components/transfers/guide';
import { PlanWorkspace } from '@/components/transfers/plan-workspace';
import { ProcessedRound } from '@/components/transfers/report';
import { AppText } from '@/components/ui';
import {
  useGetTransferMarketQuery,
  useGetTransferPlansQuery,
  useOrderTransferPlansMutation,
} from '@/features/transfers/transfersApi';
import { apiMessage } from '@/features/transfers/use-plan-check';
import type { CoachSuit, Jersey } from '@/features/teams/types';
import type { TransferPlan } from '@/shared/features/transfers/types';
import { colors, radius } from '@/lib/theme';

/**
 * A draft team's Lineup and Transfers tabs, as the site's: the Transfers
 * tab says whether plans are open (with the clock to the processing),
 * and is off while they're closed.
 */
export function ModeTabs({
  teamId,
  transfers,
  onChange,
}: {
  teamId: number;
  transfers: boolean;
  onChange: (transfers: boolean) => void;
}) {
  const t = useTranslations('Transfers.editor.mode');
  const { data } = useGetTransferPlansQuery({ teamId });
  const transferWindow = data?.window;
  const open = Boolean(transferWindow?.open && transferWindow.limit > 0);
  return (
    <View style={styles.modes} accessibilityRole="tablist">
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: !transfers }}
        onPress={() => onChange(false)}
        style={[styles.mode, !transfers && styles.modeActive]}>
        <AppText weight="bold" size={12} style={[styles.modeText, !transfers && styles.modeTextActive]}>
          {t('lineup')}
        </AppText>
      </Pressable>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: transfers }}
        onPress={() => onChange(true)}
        style={[styles.mode, transfers && styles.modeActive]}>
        <AppText
          weight="bold"
          size={12}
          style={[styles.modeText, transfers && styles.modeTextActive]}>
          {t('transfers')}
        </AppText>
        {data ? (
          <View
            style={[
              styles.state,
              { backgroundColor: !open ? 'rgba(255,255,255,0.06)' : transfers ? '#dcfce7' : 'rgba(74,222,128,0.15)' },
            ]}>
            <View style={[styles.dot, { backgroundColor: open ? '#22c55e' : 'rgba(255,255,255,0.3)' }]} />
            {open && transferWindow?.processing_at ? (
              <Countdown to={transferWindow.processing_at} color={transfers ? '#166534' : '#86efac'} />
            ) : (
              <AppText size={10} weight="bold" style={{ color: 'rgba(255,255,255,0.45)' }}>
                {t('closed')}
              </AppText>
            )}
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

/**
 * A draft team's transfer plans for the coming round, one at a time: the
 * plans as tabs (their order changed with the arrows) and the open plan
 * in its workspace, fresh whenever another plan opens or this one is
 * saved.
 */
export function TransferPlanEditor({
  teamId,
  jersey,
  suit,
  court,
  width,
  active,
  initialSell,
  leagueId,
  onSelect,
  onDirtyChange,
}: {
  teamId: number;
  // The team's draft league (its transfers, round by round).
  leagueId: number | null;
  jersey: Jersey;
  suit?: CoachSuit | null;
  court: string;
  width: number;
  active: number | 'new';
  // A new plan that starts by selling this player (from the lineup).
  initialSell?: number;
  onSelect: (plan: number | 'new', force?: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const t = useTranslations('Transfers.editor');
  const { data: overview } = useGetTransferPlansQuery({ teamId });
  const { data: market } = useGetTransferMarketQuery({ teamId });
  const [orderPlans, ordering] = useOrderTransferPlansMutation();
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null);
  // A processed round looked back at (null: the coming round's plans).
  const [pastRound, setPastRound] = useState<number | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const transferWindow = overview?.window;
  if (!overview || !market || !transferWindow) {
    return <ActivityIndicator color={colors.muted} style={{ marginTop: 32 }} />;
  }
  const top = (
    <View style={[styles.pad, { gap: 10 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        {transferWindow.round && pastRound === null ? (
          <AppText weight="bold" size={13} style={{ color: 'rgba(255,255,255,0.8)' }}>
            {t('round', { number: transferWindow.round.round_number })}
          </AppText>
        ) : (
          <View />
        )}
        <GuideLink />
      </View>
      {overview.processed_rounds.length > 0 ? (
        <RoundChips rounds={overview.processed_rounds} value={pastRound} onChange={setPastRound} />
      ) : null}
    </View>
  );

  if (pastRound !== null) {
    return (
      <View style={{ gap: 12 }}>
        {top}
        <View style={styles.pad}>
          <ProcessedRound teamId={teamId} leagueId={leagueId} roundId={pastRound} />
        </View>
      </View>
    );
  }

  if (!transferWindow.open || transferWindow.limit === 0) {
    return (
      <View style={{ gap: 12 }}>
        {top}
        <View style={styles.pad}>
          <View style={styles.closed}>
            <AppText size={14} style={{ color: 'rgba(255,255,255,0.75)' }}>
              {transferWindow.round_under_way
                ? t('underWay', { round: transferWindow.round_under_way.round_number })
                : transferWindow.round && transferWindow.limit === 0
                  ? t('noTransfers')
                  : t('closed')}
            </AppText>
          </View>
        </View>
      </View>
    );
  }

  const plans = overview.plans;
  const plan = active === 'new' ? undefined : plans.find((entry) => entry.id === active);
  const move = async (direction: -1 | 1) => {
    if (!plan) return;
    const ids = plans.map((other) => other.id);
    const index = ids.indexOf(plan.id);
    [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
    const result = await orderPlans({ teamId, planIds: ids });
    if ('error' in result) setNotice({ text: apiMessage(result.error) ?? t('invalid'), bad: true });
  };

  return (
    <View style={{ gap: 12 }}>
      {top}
      <View style={[styles.pad, { gap: 10 }]}>
        <PlanTabs
          plans={plans}
          active={plan ? plan.id : 'new'}
          canAdd={plans.length < transferWindow.max_plans}
          onSelect={onSelect}
          onMove={plan ? move : null}
          disabled={ordering.isLoading}
        />
        {notice ? (
          <AppText weight="semibold" size={13} style={{ color: notice.bad ? '#f87171' : '#4ade80' }}>
            {notice.text}
          </AppText>
        ) : null}
      </View>
      <PlanWorkspace
        // A plan opened, or saved anew: its moves fresh in the editor.
        key={plan ? `${plan.id}-${JSON.stringify(plan.moves)}` : `new-${initialSell ?? ''}`}
        initialSell={plan ? undefined : initialSell}
        teamId={teamId}
        plan={plan}
        plans={plans}
        market={market}
        limit={transferWindow.limit}
        roundId={transferWindow.round?.id ?? 0}
        jersey={jersey}
        suit={suit}
        court={court}
        width={width}
        onSelect={onSelect}
        onDirtyChange={onDirtyChange}
        onNotice={(text) => setNotice({ text, bad: false })}
      />
    </View>
  );
}

/**
 * Which round's transfers: the coming one's plans, or a processed one's
 * report (the site's round select, as chips).
 */
function RoundChips({
  rounds,
  value,
  onChange,
}: {
  rounds: { id: number; round_number: number | null }[];
  value: number | null;
  onChange: (roundId: number | null) => void;
}) {
  const t = useTranslations('Transfers.card');
  const options = [
    { id: null as number | null, label: t('coming') },
    ...rounds.map((round) => ({ id: round.id as number | null, label: t('roundOption', { number: round.round_number ?? '' }) })),
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {options.map((option) => {
        const picked = option.id === value;
        return (
          <Pressable
            key={String(option.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: picked }}
            onPress={() => onChange(option.id)}
            style={[styles.chip, picked && styles.chipPicked]}>
            <AppText weight="semibold" size={12} style={picked ? { color: colors.background } : undefined}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** The round's plans as tabs, by priority, a tab for a new one, and the arrows that move the open plan. */
function PlanTabs({
  plans,
  active,
  canAdd,
  onSelect,
  onMove,
  disabled,
}: {
  plans: TransferPlan[];
  active: number | 'new';
  canAdd: boolean;
  onSelect: (plan: number | 'new') => void;
  onMove: ((direction: -1 | 1) => void) | null;
  disabled: boolean;
}) {
  const t = useTranslations('Transfers.editor');
  const index = plans.findIndex((plan) => plan.id === active);
  const tab = (key: string, label: string, selected: boolean, onPress: () => void, dashed = false) => (
    <Pressable
      key={key}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.tab, selected && styles.tabActive, dashed && { borderStyle: 'dashed' }]}>
      <AppText weight="semibold" size={14} style={{ color: selected ? '#fff' : 'rgba(255,255,255,0.8)' }}>
        {label}
      </AppText>
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {plans.map((plan) =>
          tab(String(plan.id), t('plan', { number: plan.priority }), plan.id === active, () => onSelect(plan.id)),
        )}
        {canAdd || active === 'new'
          ? tab('new', active === 'new' ? t('new') : t('newPlan'), active === 'new', () => onSelect('new'), active !== 'new')
          : null}
      </ScrollView>
      {onMove && index >= 0 && plans.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end' }}>
          <AppText tone="muted" size={12}>
            {t('priority')}
          </AppText>
          {([-1, 1] as const).map((direction) => {
            const blocked = disabled || (direction === -1 ? index === 0 : index === plans.length - 1);
            return (
              <Pressable
                key={direction}
                accessibilityRole="button"
                accessibilityLabel={direction === -1 ? t('up') : t('down')}
                disabled={blocked}
                onPress={() => onMove(direction)}
                style={[styles.arrow, blocked && { opacity: 0.4 }]}>
                <AppText weight="bold" size={14}>
                  {direction === -1 ? '↑' : '↓'}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  modes: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  mode: { flex: 1, height: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.sm },
  modeActive: { backgroundColor: '#e4e4e7' },
  modeText: { color: 'rgba(255,255,255,0.8)', textTransform: 'uppercase', letterSpacing: 0.5 },
  modeTextActive: { color: '#18181b' },
  state: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  closed: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
  },
  tab: {
    paddingHorizontal: 14,
    height: 38,
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  tabActive: { borderColor: 'rgba(56,189,248,0.6)', backgroundColor: colors.highlight },
  chip: { paddingHorizontal: 12, height: 30, borderRadius: 999, backgroundColor: colors.row, justifyContent: 'center' },
  chipPicked: { backgroundColor: colors.foreground },
  arrow: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
});

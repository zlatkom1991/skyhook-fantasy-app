import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { BottomSheet } from '@/components/sheet';
import { AppText } from '@/components/ui';
import type { RoundStatus } from '@/features/teams/types';
import { formatLockCountdown, lineupClock } from '@/shared/features/lineup/round-countdown';
import type { Formation } from '@/shared/features/lineup/types';
import { formatCredits } from '@/shared/features/players/credits';
import { colors, radius } from '@/lib/theme';

const PHASE: Record<RoundStatus, { dot: string; text: string }> = {
  upcoming: { dot: '#22c55e', text: '#86efac' },
  locked: { dot: '#ef4444', text: '#fca5a5' },
  finalized: { dot: '#a1a1aa', text: '#d4d4d8' },
};

/** One of the bar's lower cells. */
export type BarCell = { value: string; label: string; tone?: string };

/**
 * The site's status bar: the round (a tap picks another, when there are
 * others) and its phase with a clock, over a row of numbers.
 */
export function RoundBar({
  roundNumber,
  onPickRound,
  phase,
  cells,
}: {
  roundNumber: number;
  onPickRound?: () => void;
  phase: { status: RoundStatus; label?: string; clock?: string };
  cells: BarCell[];
}) {
  const t = useTranslations('TeamLineup.statusBar');
  const colors_ = PHASE[phase.status];
  return (
    <View style={styles.bar}>
      <View style={[styles.row, styles.top]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={onPickRound ? t('round', { number: roundNumber }) : undefined}
          disabled={!onPickRound}
          onPress={onPickRound}
          style={[styles.half, { flexDirection: 'row', gap: 4 }]}>
          <AppText weight="bold" size={13}>
            {t('round', { number: roundNumber })}
          </AppText>
          {onPickRound ? (
            <AppText size={9} tone="muted">
              ▼
            </AppText>
          ) : null}
        </Pressable>
        <View style={[styles.half, styles.divider, { flexDirection: 'row', gap: 6 }]}>
          <View style={[styles.dot, { backgroundColor: colors_.dot }]} />
          <AppText
            weight="semibold"
            size={11}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={{ color: colors_.text, flexShrink: 1 }}>
            {phase.label ?? t(`phase.${phase.status}`)}
          </AppText>
          {phase.clock ? <Countdown to={phase.clock} /> : null}
        </View>
      </View>
      <View style={styles.row}>
        {cells.map((cell, index) => (
          <Cell key={cell.label} value={cell.value} label={cell.label} divider={index > 0} tone={cell.tone} />
        ))}
      </View>
    </View>
  );
}

/**
 * The lineup's status bar: the round and its phase, with the clock to its
 * lock (or, between game days, none), then the round's and the season's
 * points, the budget left and the transfers.
 */
export function StatusBar({
  roundNumber,
  status,
  locksAt,
  games,
  roundPoints,
  seasonPoints,
  budget,
  transfers,
  onPickRound,
}: {
  roundNumber: number;
  status: RoundStatus;
  locksAt: string;
  games: readonly ({ tip_off_at?: string } | null | undefined)[];
  roundPoints: number | null;
  seasonPoints: number | null;
  // Classic: what's left as if saved now (null: no budget shown).
  budget: number | null;
  transfers: { used: number; limit: number | null } | null;
  onPickRound?: () => void;
}) {
  const t = useTranslations('TeamLineup.statusBar');
  const clock = status === 'finalized' ? undefined : lineupClock(locksAt, games);
  const cells: BarCell[] = [
    { value: roundPoints === null ? '—' : String(roundPoints), label: t('stats.roundPoints') },
    { value: seasonPoints === null ? '—' : String(seasonPoints), label: t('stats.seasonPoints') },
  ];
  if (budget !== null && Number.isFinite(budget)) {
    cells.push({
      value: formatCredits(budget),
      label: t('stats.budget'),
      tone: budget < 0 ? colors.destructive : undefined,
    });
  }
  if (transfers) {
    cells.push({
      value: `${transfers.used}/${transfers.limit ?? '∞'}`,
      label: t('stats.transfers'),
      tone: transfers.limit !== null && transfers.used > transfers.limit ? colors.destructive : undefined,
    });
  }
  return (
    <RoundBar
      roundNumber={roundNumber}
      onPickRound={onPickRound}
      phase={{ status, clock: status === 'locked' ? undefined : clock }}
      cells={cells}
    />
  );
}

/** Time left to `to` ("08:59:58", "2d 05:12:40"), ticking every second. */
export function Countdown({ to, color = 'rgba(255,255,255,0.8)' }: { to: string; color?: string }) {
  const [label, setLabel] = useState(() => formatLockCountdown(to));
  useEffect(() => {
    const timer = setInterval(() => setLabel(formatLockCountdown(to)), 1000);
    return () => clearInterval(timer);
  }, [to]);
  return (
    <AppText size={11} style={{ color, fontVariant: ['tabular-nums'] }}>
      {label}
    </AppText>
  );
}

function Cell({ value, label, divider, tone }: { value: string; label: string; divider?: boolean; tone?: string }) {
  return (
    <View style={[styles.cell, divider && styles.divider]}>
      <AppText weight="bold" size={13} style={tone ? { color: tone } : undefined}>
        {value}
      </AppText>
      <AppText tone="muted" size={8} numberOfLines={1} style={styles.label}>
        {label}
      </AppText>
    </View>
  );
}

const FORMATIONS: Formation[] = ['1-2-2', '1-3-1', '2-1-2', '2-2-1', '3-1-1'];

/**
 * The row over the court, as the site's: "Lineup" with its formation
 * beside it, picked from a list that opens from it.
 */
export function CourtHeader({
  formation,
  disabled,
  onChange,
}: {
  formation: Formation;
  disabled: boolean;
  onChange: (formation: Formation) => void;
}) {
  const t = useTranslations('TeamLineup');
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.courtHead}>
      <AppText weight="bold" size={18}>
        {t('sections.lineup')}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('editor.formationPickerLabel')}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={styles.formation}>
        <AppText weight="bold" size={13} style={{ fontVariant: ['tabular-nums'] }}>
          {formation}
        </AppText>
        {disabled ? null : (
          <AppText size={10} tone="muted">
            ▼
          </AppText>
        )}
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <AppText weight="bold" size={16}>
          {t('editor.formationPickerLabel')}
        </AppText>
        <View style={{ gap: 6 }}>
          {FORMATIONS.map((option) => {
            const picked = option === formation;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected: picked }}
                onPress={() => {
                  setOpen(false);
                  if (!picked) onChange(option);
                }}
                style={[styles.option, picked && styles.optionPicked]}>
                <AppText weight="bold" size={15} style={{ fontVariant: ['tabular-nums'] }}>
                  {option}
                </AppText>
                {picked ? (
                  <AppText size={15} style={{ color: '#4ade80' }}>
                    ✓
                  </AppText>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  top: { backgroundColor: 'rgba(255,255,255,0.05)', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  half: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 7, paddingHorizontal: 6 },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  dot: { width: 6, height: 6, borderRadius: 3 },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, backgroundColor: colors.surface },
  label: { textTransform: 'uppercase', letterSpacing: 0.4 },
  courtHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  formation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.row,
  },
  optionPicked: { borderWidth: 1, borderColor: '#4ade80' },
});

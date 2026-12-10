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

/**
 * The site's status bar over the lineup: the round and its phase, with
 * the clock to its lock (or, once it's on, to the next tip-off), then the
 * round's and the season's points, the budget left and the transfers.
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
}) {
  const t = useTranslations('TeamLineup.statusBar');
  const phase = PHASE[status];
  const clock = status === 'finalized' ? undefined : lineupClock(locksAt, games);

  return (
    <View style={styles.bar}>
      <View style={[styles.row, styles.top]}>
        <View style={styles.half}>
          <AppText weight="bold" size={13}>
            {t('round', { number: roundNumber })}
          </AppText>
        </View>
        <View style={[styles.half, styles.divider, { flexDirection: 'row', gap: 6 }]}>
          <View style={[styles.dot, { backgroundColor: phase.dot }]} />
          <AppText
            weight="semibold"
            size={11}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={{ color: phase.text, flexShrink: 1 }}>
            {t(`phase.${status}`)}
          </AppText>
          {clock && status !== 'locked' ? <Countdown to={clock} /> : null}
        </View>
      </View>
      <View style={styles.row}>
        <Cell value={roundPoints === null ? '—' : String(roundPoints)} label={t('stats.roundPoints')} />
        <Cell value={seasonPoints === null ? '—' : String(seasonPoints)} label={t('stats.seasonPoints')} divider />
        {budget !== null && Number.isFinite(budget) ? (
          <Cell
            value={formatCredits(budget)}
            label={t('stats.budget')}
            divider
            tone={budget < 0 ? colors.destructive : undefined}
          />
        ) : null}
        {transfers ? (
          <Cell
            value={`${transfers.used}/${transfers.limit ?? '∞'}`}
            label={t('stats.transfers')}
            divider
            tone={transfers.limit !== null && transfers.used > transfers.limit ? colors.destructive : undefined}
          />
        ) : null}
      </View>
    </View>
  );
}

/** Time left to `to` ("08:59:58", "2d 05:12:40"), ticking every second. */
function Countdown({ to }: { to: string }) {
  const [label, setLabel] = useState(() => formatLockCountdown(to));
  useEffect(() => {
    const timer = setInterval(() => setLabel(formatLockCountdown(to)), 1000);
    return () => clearInterval(timer);
  }, [to]);
  return (
    <AppText size={11} style={{ color: 'rgba(255,255,255,0.8)', fontVariant: ['tabular-nums'] }}>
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

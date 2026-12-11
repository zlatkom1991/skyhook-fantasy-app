import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslations } from 'use-intl';

import { Countdown } from '@/components/lineup/status-bar';
import { BottomSheet } from '@/components/sheet';
import { AppText } from '@/components/ui';
import { useGetRoundHistoryQuery } from '@/features/round-history/roundsApi';
import { nextTipOff } from '@/shared/features/lineup/round-countdown';
import { shortPlayerName } from '@/shared/features/players/player-name';
import { liveBreakdown, type LiveBreakdown } from '@/shared/features/round-history/live-breakdown';
import type { RoundSummary } from '@/shared/features/round-history/types';
import { colors, radius } from '@/lib/theme';

// A round under way is asked for again this often (the site's live poll).
const LIVE_POLL_MS = 30_000;
const GOLD = '#E9CC7A';

// The parts, in the same colors on the strip and on their dots.
const PARTS = [
  { key: 'starters', color: GOLD },
  { key: 'bench', color: '#a78bfa' },
  { key: 'traits', color: '#4ade80' },
  { key: 'coach', color: '#60a5fa' },
] as const;

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

/**
 * The site's live round bar: floating at the bottom while the round is
 * on (live, or between its game days), the round's points so far, a
 * strip of its parts (starters, bench, traits, coach) and how many have
 * played. A tap opens it to each part's points, the tactic's too.
 */
export function LiveBar({
  teamId,
  roundId,
  live,
  bottom,
}: {
  teamId: number;
  roundId: number;
  // A game of the round is on (else: between game days).
  live: boolean;
  // How far up from the screen's bottom (over a save bar, the home indicator).
  bottom: number;
}) {
  const t = useTranslations('TeamLineup.liveBar');
  const [open, setOpen] = useState(false);
  const { data: history } = useGetRoundHistoryQuery(
    { teamId, roundId },
    { pollingInterval: live ? LIVE_POLL_MS : 0, skipPollingIfUnfocused: true },
  );
  if (!history) return null;

  const parts = liveBreakdown(history);
  const next = live ? undefined : nextTipOff(history.slots.map((slot) => slot.round_game));
  const value = (key: (typeof PARTS)[number]['key']) =>
    key === 'traits' ? signed(parts.traits) : String(parts[key]);

  const phase = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={[styles.dot, { backgroundColor: live ? '#ef4444' : GOLD }]} />
      {live ? (
        <AppText weight="bold" size={9} style={{ color: '#fca5a5', letterSpacing: 1.5, textTransform: 'uppercase' }}>
          {t('live')}
        </AppText>
      ) : next ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <AppText size={10} tone="muted">
            {t('nextGame')}
          </AppText>
          <Countdown to={next} color="rgba(255,255,255,0.8)" />
        </View>
      ) : (
        <AppText weight="bold" size={9} tone="muted" style={{ textTransform: 'uppercase' }}>
          {t('round', { round: history.round.round_number })}
        </AppText>
      )}
    </View>
  );

  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={open ? t('close') : t('open')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={styles.bar}>
        <View style={{ alignItems: 'center' }}>
          <AppText weight="bold" size={22} style={[styles.total, { lineHeight: 26 }]}>
            {String(parts.total)}
          </AppText>
          <AppText weight="semibold" size={8} tone="muted" style={styles.upper}>
            {t('points')}
          </AppText>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          {phase}
          <Strip parts={parts} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
            {PARTS.map((part) => (
              <View key={part.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <View style={[styles.dot, { backgroundColor: part.color }]} />
                <AppText size={11} tone="muted">
                  {t(`short.${part.key}`)}
                </AppText>
                <AppText weight="bold" size={11} style={{ fontVariant: ['tabular-nums'] }}>
                  {value(part.key)}
                </AppText>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.toggle}>
          <Svg width={12} height={12} viewBox="0 0 12 12">
            <Path d="M3 7.5 6 4.5 9 7.5" stroke="#e4e4e7" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </View>
      </Pressable>

      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        {phase}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ alignItems: 'center' }}>
            <AppText weight="bold" size={34} style={[styles.total, { lineHeight: 38 }]}>
              {String(parts.total)}
            </AppText>
            <AppText weight="semibold" size={9} tone="muted" style={styles.upper}>
              {t('points')}
            </AppText>
          </View>
          <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
            {PARTS.map((part) => (
              <Cell
                key={part.key}
                label={t(part.key)}
                value={value(part.key)}
                tone={part.key === 'traits' ? part.color : undefined}
              />
            ))}
            <Cell label={t('tactic')} value={parts.tactic === null ? '—' : signed(parts.tactic)} />
          </View>
        </View>
        <Strip parts={parts} />
        <AppText size={12} tone="muted">
          {t('playedLong', { played: parts.played, players: parts.players })}
        </AppText>
      </BottomSheet>
    </View>
  );
}

function Strip({ parts }: { parts: LiveBreakdown }) {
  const shares = PARTS.map((part) => Math.max(0, parts[part.key]));
  const sum = shares.reduce((total, share) => total + share, 0);
  return (
    <View style={styles.strip}>
      {sum > 0
        ? PARTS.map((part, index) => (
            <View key={part.key} style={{ flex: shares[index] / sum, backgroundColor: part.color }} />
          ))
        : null}
    </View>
  );
}

function Cell({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={styles.cell}>
      <AppText weight="bold" size={13} style={tone ? { color: tone } : undefined}>
        {value}
      </AppText>
      <AppText size={8} tone="muted" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

/**
 * A round's transfers (the site's list): those in, with what they've
 * scored so far, and those out.
 */
export function TransfersList({ transfers }: { transfers: RoundSummary['transfers'] }) {
  const t = useTranslations('TeamLineup.history.summary');
  if (transfers.in.length === 0 && transfers.out.length === 0) {
    return (
      <AppText tone="muted" size={14}>
        {t('noTransfers')}
      </AppText>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      {transfers.in.map((player) => (
        <View key={`in-${player.player_id}`} style={styles.transfer}>
          <AppText weight="bold" size={14} style={{ color: colors.scoreHigh, width: 16 }}>
            ↑
          </AppText>
          <AppText size={14} numberOfLines={1} style={{ flex: 1 }}>
            {shortPlayerName(player.name)}
          </AppText>
          <AppText weight="semibold" size={14}>
            {player.points ?? '—'}
          </AppText>
        </View>
      ))}
      {transfers.out.map((player) => (
        <View key={`out-${player.player_id}`} style={styles.transfer}>
          <AppText weight="bold" size={14} style={{ color: colors.scoreLow, width: 16 }}>
            ↓
          </AppText>
          <AppText size={14} tone="muted" numberOfLines={1} style={{ flex: 1 }}>
            {shortPlayerName(player.name)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** "Transfers": the round's transfers, asked for as the sheet opens. */
export function TransfersSheet({
  teamId,
  roundId,
  open,
  onClose,
}: {
  teamId: number;
  roundId: number;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations('TeamLineup.sections');
  const { data } = useGetRoundHistoryQuery({ teamId, roundId }, { skip: !open, refetchOnMountOrArgChange: true });
  return (
    <BottomSheet visible={open} onClose={onClose}>
      <AppText weight="bold" size={17}>
        {t('transfers')}
      </AppText>
      {data?.transfers ? (
        <TransfersList transfers={data.transfers} />
      ) : (
        <AppText tone="muted">…</AppText>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(233,204,122,0.45)',
    backgroundColor: '#0d0d10',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  total: { color: GOLD, fontVariant: ['tabular-nums'] },
  upper: { textTransform: 'uppercase', letterSpacing: 0.6 },
  strip: { flexDirection: 'row', height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' },
  toggle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  cell: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 5, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.05)' },
  transfer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { TeamJersey } from '@/components/duels/duel-parts';
import { AppText } from '@/components/ui';
import type { Jersey } from '@/shared/features/teams/types';
import { useOpenSite } from '@/lib/site';
import { colors, radius } from '@/lib/theme';

export const BLUE = '#60a5fa';

/** A country's flag, from its ISO code. */
export function flag(iso: string): string {
  return iso
    .toUpperCase()
    .replace(/[A-Z]/g, (letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65));
}

/** A league's mark: VIP, a flag, the globe, or its initial (H2H for Head-to-Head). */
export function LeagueMark({
  league,
}: {
  league: { name: string; format: string; is_global: boolean; is_vip?: boolean; country?: { iso_code: string } | null };
}) {
  if (league.is_vip) {
    return (
      <View style={[styles.mark, { backgroundColor: 'rgba(243,215,122,0.15)' }]}>
        <AppText weight="bold" size={9} style={{ color: colors.vip }}>
          VIP
        </AppText>
      </View>
    );
  }
  if (league.country) {
    return (
      <View style={styles.mark}>
        <AppText size={18}>{flag(league.country.iso_code)}</AppText>
      </View>
    );
  }
  if (league.is_global) {
    return (
      <View style={[styles.mark, { backgroundColor: '#1d4ed8' }]}>
        <Ionicons name="globe-outline" size={15} color="#fff" />
      </View>
    );
  }
  return (
    <View style={[styles.mark, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
      <AppText weight="bold" size={league.format === 'h2h' ? 9 : 12} tone="muted">
        {league.format === 'h2h' ? 'H2H' : league.name.charAt(0).toUpperCase()}
      </AppText>
    </View>
  );
}

/**
 * Where a team of a table leads: your own to its screen here, anyone
 * else's finished rounds on the site.
 */
export function useOpenTeam(): (id: number, mine: boolean) => void {
  const openSite = useOpenSite();
  return (id, mine) => {
    if (mine) router.push({ pathname: '/team/[id]', params: { id } });
    else openSite(`/team/${id}/view`);
  };
}

/**
 * One row of a table: the place, the team's colors and name with its
 * manager under it, the numbers on the right. Yours on blue.
 */
export function TableRow({
  rank,
  team,
  manager,
  mine,
  striped,
  onPress,
  under,
  children,
}: {
  rank: number | null;
  team: { name: string; jersey: Jersey };
  manager: string | null;
  mine: boolean;
  striped: boolean;
  onPress: () => void;
  under?: string;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: mine ? colors.highlight : striped ? colors.row : colors.rowAlt },
        mine && styles.rowMine,
        pressed && { opacity: 0.75 },
      ]}>
      <AppText
        weight="bold"
        size={14}
        style={[styles.rank, rank === 1 ? { color: colors.vip } : { color: 'rgba(255,255,255,0.7)' }]}>
        {rank === null ? '—' : String(rank)}
      </AppText>
      <TeamJersey jersey={team.jersey} size={20} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText weight="semibold" size={14} numberOfLines={1}>
          {team.name}
        </AppText>
        <AppText size={12} tone="muted" numberOfLines={1}>
          {[under, manager].filter(Boolean).join(' · ')}
        </AppText>
      </View>
      {children}
    </Pressable>
  );
}

/** A number column of a table row. */
export function Cell({ children, strong = false, width = 44 }: { children: string; strong?: boolean; width?: number }) {
  return (
    <AppText
      weight={strong ? 'bold' : 'regular'}
      size={strong ? 15 : 13}
      style={{ width, textAlign: 'right', fontVariant: ['tabular-nums'], color: strong ? colors.foreground : colors.muted }}>
      {children}
    </AppText>
  );
}

/** The column heads over a table's rows. */
export function Heads({ first, columns }: { first: string; columns: { label: string; width?: number; live?: boolean }[] }) {
  return (
    <View style={styles.heads}>
      <AppText size={10} tone="faint" style={styles.rank}>
        #
      </AppText>
      <AppText size={10} tone="faint" style={{ flex: 1, marginLeft: 30, textTransform: 'uppercase' }}>
        {first}
      </AppText>
      {columns.map((column) => (
        <View key={column.label} style={{ width: column.width ?? 44, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
          {column.live ? <View style={styles.liveDot} /> : null}
          <AppText size={10} tone="faint" style={{ textTransform: 'uppercase' }}>
            {column.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/**
 * Rounds to pick from, in a row that scrolls: the picked one brought into
 * view (a season's later rounds would push it off the screen).
 */
export function RoundPills({
  rounds,
  picked,
  onPick,
}: {
  rounds: { id: number; label: string; live?: boolean }[];
  picked: number | null | undefined;
  onPick: (id: number) => void;
}) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [spots, setSpots] = useState<Record<number, { x: number; width: number }>>({});
  const spot = picked != null ? spots[picked] : undefined;
  useEffect(() => {
    if (!spot || width === 0) return;
    scroller.current?.scrollTo({ x: Math.max(0, spot.x - (width - spot.width) / 2), animated: false });
  }, [spot, width]);

  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      contentContainerStyle={{ gap: 6 }}>
      {rounds.map((round) => (
        <View
          key={round.id}
          onLayout={(event) => {
            const { x, width: w } = event.nativeEvent.layout;
            setSpots((all) => (all[round.id]?.x === x ? all : { ...all, [round.id]: { x, width: w } }));
          }}>
          <Pill label={round.label} on={round.id === picked} live={round.live} onPress={() => onPick(round.id)} />
        </View>
      ))}
    </ScrollView>
  );
}

/** One choice of a scrolling row (a round). */
function Pill({ label, on, onPress, live = false }: { label: string; on: boolean; onPress: () => void; live?: boolean }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.pill, on && styles.pillOn]}>
      {live ? <View style={styles.liveDot} /> : null}
      <AppText weight="semibold" size={12} tone={on ? 'default' : 'muted'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mark: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  rowMine: { borderColor: 'rgba(96,165,250,0.5)' },
  rank: { width: 26, textAlign: 'center', fontVariant: ['tabular-nums'] },
  heads: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  pillOn: { backgroundColor: 'rgba(255,255,255,0.15)' },
});

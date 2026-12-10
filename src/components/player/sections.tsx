import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { useTranslations } from 'use-intl';

import { AppText } from '@/components/ui';
import { ART } from '@/shared/art';
import { PITCH_TRAIT_CATALOG } from '@/shared/features/lineup/pitch-trait-catalog';
import { formatCreditChange, formatCredits } from '@/shared/features/players/credits';
import type {
  GameFpt,
  PlayerGame,
  PriceOutlook,
  PriceStory,
  TraitRecordEntry,
  UpcomingGame,
} from '@/shared/features/players/types';
import { colors, fonts, radius } from '@/lib/theme';

// The site's player dialog sections (skyhook-fantasy-web
// components/team/player-dialog-sections.tsx and its neighbors), drawn
// for the phone.

const FORM_BARS = 15;

/** Under 5 is a bad game, 5-15 an average one, over 15 a good one. */
function scoreColor(fpt: number): string {
  if (fpt < 5) return colors.scoreLow;
  if (fpt <= 15) return colors.scoreMid;
  return colors.scoreHigh;
}

function average(games: GameFpt[]): number | null {
  if (games.length === 0) return null;
  return games.reduce((sum, game) => sum + game.fpt, 0) / games.length;
}

const pad2 = (value: number) => String(value).padStart(2, '0');

/** A titled box; `action` sits at the right end of the title row. */
export function Section({
  title,
  action,
  bare = false,
  children,
}: {
  title: string;
  action?: ReactNode;
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.sectionHead}>
        <AppText weight="bold" size={13} style={styles.upper}>
          {title}
        </AppText>
        {action}
      </View>
      <View style={[styles.surface, !bare && { padding: 12 }]}>{children}</View>
    </View>
  );
}

export function StatCell({ label, value, loading, tone }: { label: string; value: string; loading?: boolean; tone?: string }) {
  return (
    <View style={styles.cell}>
      {loading ? (
        <ActivityIndicator size="small" color={colors.faint} style={{ height: 20 }} />
      ) : (
        <AppText weight="bold" size={14} style={tone ? { color: tone } : undefined}>
          {value}
        </AppText>
      )}
      <AppText tone="muted" size={9} style={styles.upper}>
        {label}
      </AppText>
    </View>
  );
}

const OUTLOOK: Record<PriceOutlook, { icon: ComponentProps<typeof MaterialCommunityIcons>['name']; color: string }> = {
  rise_strong: { icon: 'chevron-double-up', color: colors.trendUp },
  rise: { icon: 'trending-up', color: colors.trendUp },
  may_rise: { icon: 'trending-up', color: colors.trendMayUp },
  stable: { icon: 'minus', color: colors.muted },
  may_fall: { icon: 'trending-down', color: colors.trendMayDown },
  fall: { icon: 'trending-down', color: colors.trendDown },
  fall_strong: { icon: 'chevron-double-down', color: colors.trendDown },
};

/** Where his price is heading, as its colored icon over "Trend". */
export function OutlookCell({ outlook, onPress }: { outlook: PriceOutlook | null | undefined; onPress?: () => void }) {
  const t = useTranslations('TeamLineup.priceOutlook');
  const value = outlook ?? 'stable';
  const { icon, color } = OUTLOOK[value];
  return (
    <Pressable accessibilityLabel={t(`long.${value}`)} onPress={onPress} style={styles.cell}>
      <MaterialCommunityIcons name={icon} size={18} color={color} style={{ height: 20 }} />
      <AppText tone="muted" size={9} style={styles.upper}>
        {t('label')}
      </AppText>
    </Pressable>
  );
}

/**
 * The headline numbers: price, average, change since the season's first
 * price, the price's outlook (its sentence on a tap) and popularity.
 */
export function SummaryStats({
  credits,
  avg,
  gain,
  outlook,
  popularity,
  loading,
}: {
  credits: number | null | undefined;
  avg: number | null | undefined;
  gain: number | null | undefined;
  outlook: PriceOutlook | null | undefined;
  popularity: number | null | undefined;
  loading: boolean;
}) {
  const t = useTranslations('TeamLineup');
  const [explained, setExplained] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <View style={[styles.surface, styles.statsRow]}>
        <StatCell label={t('playerDialog.credits')} value={formatCredits(credits)} loading={loading} />
        <StatCell label={t('playerDialog.avgFpt')} value={avg != null ? avg.toFixed(2) : '—'} loading={loading} />
        <StatCell label={t('playerDialog.gain')} value={formatCreditChange(gain)} loading={loading} />
        <OutlookCell outlook={outlook} onPress={() => setExplained((open) => !open)} />
        <StatCell label={t('playerDialog.popularity')} value={popularity != null ? `${popularity}%` : '—'} loading={loading} />
      </View>
      {explained ? (
        <AppText tone="muted" size={12}>
          {t(`priceOutlook.long.${outlook ?? 'stable'}`)}
        </AppText>
      ) : null}
    </View>
  );
}

/** An owned player's sale: bought for, worth now, what selling brings back. */
export function SellValue({ purchase, current, sell }: { purchase: number; current: number | null; sell: number }) {
  const t = useTranslations('TeamLineup.sellValue');
  const rise = current !== null ? current - purchase : 0;
  return (
    <Section title={t('title')} bare>
      <View style={styles.statsRow}>
        <StatCell label={t('bought')} value={formatCredits(purchase)} />
        <StatCell label={t('now')} value={formatCredits(current)} />
        <StatCell
          label={t('sell')}
          value={formatCredits(sell)}
          tone={sell > purchase ? colors.trendUp : sell < purchase ? colors.trendDown : undefined}
        />
      </View>
      <AppText tone="muted" size={12} style={{ paddingHorizontal: 12, paddingBottom: 10 }}>
        {rise > 0
          ? t('rise', { rise: formatCredits(rise), kept: formatCredits(sell - purchase) })
          : rise < 0
            ? t('drop', { drop: formatCredits(-rise) })
            : t('same')}
      </AppText>
    </Section>
  );
}

function AverageCell({ label, value }: { label: string; value: number | null }) {
  const color = value === null ? null : scoreColor(value);
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <AppText tone="muted" size={10} style={styles.upper}>
        {label}
      </AppText>
      <View style={[styles.pill, { backgroundColor: color ? `${color}33` : colors.field }]}>
        <AppText weight="bold" size={14} style={color ? { color } : undefined}>
          {value === null ? '—' : value.toFixed(2)}
        </AppText>
      </View>
    </View>
  );
}

/**
 * Last 5 and last 10 game averages, then a bar per game for the latest
 * 15, each colored by how good it was; dimmed empty bars fill the row
 * early in the season.
 */
export function Form({ games }: { games: GameFpt[] }) {
  const t = useTranslations('TeamLineup.playerDialog');
  const played = games.slice(-FORM_BARS);
  const lastRound = played.at(-1)?.round_number ?? 0;
  const upcoming = Array.from({ length: FORM_BARS - played.length }, (_, index) => lastRound + index + 1);
  const max = Math.max(...played.map((game) => game.fpt), 1);

  return (
    <Section title={t('form')}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <AverageCell label={t('last5Avg')} value={average(games.slice(-5))} />
        <AverageCell label={t('last10Avg')} value={average(games.slice(-10))} />
      </View>
      <View style={styles.bars}>
        {played.map((game, index) => (
          <View key={`${game.round_number}-${index}`} style={styles.barColumn}>
            <AppText size={8}>{game.fpt}</AppText>
            <View style={styles.barTrack}>
              <View
                style={{
                  width: '100%',
                  borderRadius: 2,
                  height: `${Math.max((game.fpt / max) * 100, 6)}%`,
                  backgroundColor: `${scoreColor(game.fpt)}73`,
                }}
              />
            </View>
            <AppText tone="muted" size={8}>
              {t('roundShort', { round: game.round_number })}
            </AppText>
          </View>
        ))}
        {upcoming.map((round) => (
          <View key={`upcoming-${round}`} style={[styles.barColumn, { opacity: 0.5 }]}>
            <AppText size={8}> </AppText>
            <View style={[styles.barTrack, styles.barEmpty]} />
            <AppText tone="muted" size={8}>
              {t('roundShort', { round })}
            </AppText>
          </View>
        ))}
      </View>
    </Section>
  );
}

/** The club's next 5 games: date, local tip-off, venue and opponent. */
export function NextGames({ games }: { games: UpcomingGame[] }) {
  const t = useTranslations('TeamLineup.playerDialog');
  return (
    <Section title={t('next5')}>
      {games.length === 0 ? (
        <AppText tone="muted" size={12} style={{ textAlign: 'center' }}>
          {t('noUpcoming')}
        </AppText>
      ) : (
        <View style={{ flexDirection: 'row' }}>
          {games.map((game) => {
            const tipOff = new Date(game.tip_off_at);
            return (
              <View key={`${game.round_number}-${game.tip_off_at}`} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                <AppText weight="semibold" size={13}>
                  {`${tipOff.getDate()}/${tipOff.getMonth() + 1}`}
                </AppText>
                <AppText tone="muted" size={11}>
                  {game.postponed ? t('postponed') : `${pad2(tipOff.getHours())}:${pad2(tipOff.getMinutes())}`}
                </AppText>
                <AppText tone="muted" size={11}>
                  {game.is_home ? t('home') : t('away')}
                </AppText>
                <View style={styles.code}>
                  <AppText weight="bold" size={11}>
                    {game.opponent.code}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Section>
  );
}

const CHART = { width: 320, height: 120, top: 12, right: 12, bottom: 18, left: 30 };

/** His price round by round, as a step line, each move marked and listed. */
export function PriceHistory({
  history,
  changes,
}: {
  history: PriceStory['price_history'];
  changes: PriceStory['price_changes'];
}) {
  const t = useTranslations('TeamLineup.priceHistory');
  if (history.length === 0) {
    return (
      <Section title={t('title')}>
        <AppText tone="muted" size={12}>
          {t('empty')}
        </AppText>
      </Section>
    );
  }

  const prices = history.map((point) => point.price);
  const low = Math.floor(Math.min(...prices) - 0.5);
  const high = Math.ceil(Math.max(...prices) + 0.5);
  const first = history[0].round_number;
  const last = history[history.length - 1].round_number;
  const innerWidth = CHART.width - CHART.left - CHART.right;
  const x = (round: number) =>
    CHART.left + (last === first ? innerWidth / 2 : ((round - first) / (last - first)) * innerWidth);
  const y = (price: number) =>
    CHART.top + ((high - price) / (high - low)) * (CHART.height - CHART.top - CHART.bottom);
  const path = history
    .map((point, index) =>
      index === 0 ? `M ${x(point.round_number)} ${y(point.price)}` : `H ${x(point.round_number)} V ${y(point.price)}`,
    )
    .join(' ');

  return (
    <Section title={t('title')}>
      <Svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} width="100%" height={CHART.height}>
        {[low, high].map((value) => (
          <Line
            key={`line-${value}`}
            x1={CHART.left}
            x2={CHART.width - CHART.right}
            y1={y(value)}
            y2={y(value)}
            stroke="rgba(255,255,255,0.1)"
          />
        ))}
        {[low, high].map((value) => (
          <SvgText key={`label-${value}`} x={CHART.left - 6} y={y(value) + 3} textAnchor="end" fontSize={9} fill={colors.muted}>
            {String(value)}
          </SvgText>
        ))}
        {[first, last].map((round) => (
          <SvgText key={`round-${round}`} x={x(round)} y={CHART.height - 4} textAnchor="middle" fontSize={9} fill={colors.muted}>
            {t('round', { round })}
          </SvgText>
        ))}
        <Path d={path} fill="none" strokeWidth={2} strokeLinejoin="round" stroke={colors.vip} />
        {changes.map((change) => (
          <Circle
            key={change.round_number}
            cx={x(change.round_number)}
            cy={y(change.to)}
            r={3.5}
            fill={change.to > change.from ? colors.trendUp : colors.trendDown}
          />
        ))}
      </Svg>
      {changes.length > 0 ? (
        <View style={{ gap: 4, marginTop: 6 }}>
          {[...changes].reverse().map((change) => (
            <View key={change.round_number} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <AppText tone="muted" size={12} style={{ width: 32 }}>
                {t('round', { round: change.round_number })}
              </AppText>
              <AppText size={12}>{`${formatCredits(change.from)} → ${formatCredits(change.to)}`}</AppText>
              <AppText
                weight="bold"
                size={12}
                style={{ color: change.to > change.from ? colors.trendUp : colors.trendDown }}>
                {formatCreditChange(change.to - change.from)}
              </AppText>
              <AppText tone="muted" size={12} style={{ marginLeft: 'auto' }}>
                {t(`reason.${change.reason}`)}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </Section>
  );
}

/**
 * How each trait has gone on him: on this team (rounds held, how often a
 * card paid out, its bonus points) or season-wide (rounds he led the
 * league in its category, how often managers gave it to him, his average).
 */
export function TraitRecord({ entries }: { entries: TraitRecordEntry[] }) {
  const t = useTranslations('TeamLineup');
  const [view, setView] = useState<'mine' | 'global'>('mine');
  const byTrait = new Map(entries.map((entry) => [entry.trait, entry]));
  const headers = view === 'mine' ? ['times', 'hits', 'points'] : ['ledLeague', 'pickRate', 'categoryAvg'];
  const times = (count: number | null) => (count ? `${count}x` : '—');

  const toggle = (
    <View style={styles.toggle}>
      {(['mine', 'global'] as const).map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: view === option }}
          onPress={() => setView(option)}
          style={[styles.toggleOption, view === option && { backgroundColor: colors.foreground }]}>
          <AppText size={11} weight="semibold" style={view === option ? { color: colors.background } : undefined}>
            {t(`playerDialog.traitRecord.${option}`)}
          </AppText>
        </Pressable>
      ))}
    </View>
  );

  return (
    <Section title={t('playerDialog.traitRecord.title')} action={toggle} bare>
      <View style={styles.tableRow}>
        <View style={{ width: 44 }} />
        {headers.map((header) => (
          <AppText key={header} tone="muted" size={10} style={[styles.tableCell, styles.upper]}>
            {t(`playerDialog.traitRecord.${header}`)}
          </AppText>
        ))}
      </View>
      {PITCH_TRAIT_CATALOG.map((trait) => {
        const entry = byTrait.get(trait.key);
        if (!entry) return null;
        const cells =
          view === 'mine'
            ? [
                times(entry.mine.times),
                entry.mine.hits === null || entry.mine.times === 0 ? '—' : `${entry.mine.hits}/${entry.mine.times}`,
                entry.mine.times === 0 ? '—' : `+${entry.mine.points}`,
              ]
            : [
                times(entry.global.led_league),
                entry.global.pick_rate === null ? '—' : `${entry.global.pick_rate}%`,
                entry.global.category_avg === null ? '—' : entry.global.category_avg.toFixed(1),
              ];
        return (
          <View key={trait.key} style={[styles.tableRow, styles.tableBorder]}>
            <Image source={ART[trait.image]} style={{ width: 28, height: 28, marginLeft: 12, marginRight: 4 }} />
            {cells.map((value, index) => (
              <AppText key={index} size={12} style={styles.tableCell}>
                {value}
              </AppText>
            ))}
          </View>
        );
      })}
    </Section>
  );
}

const COLUMNS: { key: string; value: (game: PlayerGame, yesNo: (value: boolean) => string) => string }[] = [
  { key: 'cr', value: (g) => formatCredits(g.credits) },
  { key: 'plus', value: (g) => formatCreditChange(g.price_change) },
  { key: 'fpt', value: (g) => String(g.fpt) },
  { key: 'min', value: (g) => `${pad2(g.minutes)}:${pad2(g.seconds ?? 0)}` },
  { key: 'st', value: (g, yesNo) => (g.started === null ? '—' : yesNo(g.started)) },
  { key: 'pts', value: (g) => String(g.points) },
  { key: 'reb', value: (g) => String(g.rebounds) },
  { key: 'ast', value: (g) => String(g.assists) },
  { key: 'stl', value: (g) => String(g.steals) },
  { key: 'blk', value: (g) => String(g.blocks) },
  { key: 'to', value: (g) => String(g.turnovers) },
  { key: 'threePm', value: (g) => String(g.three_pm) },
  { key: 'fgPct', value: (g) => `${Math.round(g.fg_pct)}%` },
  { key: 'pir', value: (g) => String(g.pir) },
];

const RECENT = 5;

/**
 * His game log, newest first: the round and the opponent stay put while
 * the price, fantasy points and box score scroll sideways. The last 5,
 * the rest a tap away.
 */
export function StatsTable({ games }: { games: PlayerGame[] }) {
  const t = useTranslations('TeamLineup.playerDialog');
  const [showAll, setShowAll] = useState(false);
  const all = [...games].reverse();
  const rows = showAll ? all : all.slice(0, RECENT);
  const yesNo = (value: boolean) => (value ? t('yes') : t('no'));

  return (
    <Section title={t('stats')} bare>
      {rows.length === 0 ? (
        <AppText tone="muted" size={12} style={{ textAlign: 'center', padding: 12 }}>
          {t('noStats')}
        </AppText>
      ) : (
        <View style={{ flexDirection: 'row' }}>
          <View style={styles.pinned}>
            <View style={styles.statsHead}>
              <AppText tone="muted" size={10} style={[styles.upper, { width: 28 }]}>
                {t('columns.round')}
              </AppText>
              <AppText tone="muted" size={10} style={[styles.upper, { width: 52 }]}>
                {t('columns.vs')}
              </AppText>
            </View>
            {rows.map((game, index) => (
              <View key={`${game.round_number}-${index}`} style={[styles.statsLine, styles.tableBorder]}>
                <AppText size={12} style={{ width: 28 }}>
                  {game.round_number}
                </AppText>
                <AppText size={12} style={{ width: 52 }}>
                  {`${game.is_home ? `${t('home')} ` : t('away')}${game.opponent.code}`}
                </AppText>
              </View>
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={styles.statsHead}>
                {COLUMNS.map((column) => (
                  <AppText key={column.key} tone="muted" size={10} style={[styles.upper, styles.statsCell]}>
                    {t(`columns.${column.key}`)}
                  </AppText>
                ))}
              </View>
              {rows.map((game, index) => (
                <View key={`${game.round_number}-${index}`} style={[styles.statsLine, styles.tableBorder]}>
                  {COLUMNS.map((column) => (
                    <AppText key={column.key} size={12} style={styles.statsCell}>
                      {column.value(game, yesNo)}
                    </AppText>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}
      {all.length > RECENT ? (
        <Pressable accessibilityRole="button" onPress={() => setShowAll((open) => !open)} style={{ padding: 10 }}>
          <AppText size={12} weight="semibold" style={{ textAlign: 'center', color: colors.vip }}>
            {showAll ? t('showRecent', { count: RECENT }) : t('showAllGames', { count: all.length })}
          </AppText>
        </Pressable>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  upper: { textTransform: 'uppercase', letterSpacing: 0.4 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  surface: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  statsRow: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 6, gap: 1 },
  pill: { alignSelf: 'stretch', alignItems: 'center', borderRadius: radius.sm, paddingVertical: 2 },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  barColumn: { flex: 1, alignItems: 'center', gap: 3, minWidth: 0 },
  barTrack: { height: 72, width: '100%', justifyContent: 'flex-end' },
  barEmpty: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, borderRadius: 2 },
  code: { backgroundColor: colors.field, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  toggle: { flexDirection: 'row', backgroundColor: colors.field, borderRadius: radius.sm, padding: 2 },
  toggleOption: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm - 2 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  tableBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  tableCell: { flex: 1, textAlign: 'center', fontFamily: fonts.medium },
  pinned: { borderRightWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingLeft: 12 },
  statsHead: { flexDirection: 'row', height: 30, alignItems: 'center' },
  statsLine: { flexDirection: 'row', height: 34, alignItems: 'center' },
  statsCell: { width: 48, textAlign: 'center' },
});

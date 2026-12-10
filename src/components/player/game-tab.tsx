import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Section } from '@/components/player/sections';
import { AppText } from '@/components/ui';
import type { PlayerGame, PlayerSummary } from '@/shared/features/players/types';
import { colors, radius } from '@/lib/theme';

// The site's player dialog game tab (skyhook-fantasy-web
// components/team/player-game-tab.tsx), drawn for the phone.

type RoundOption = {
  round: number;
  isHome: boolean;
  opponent: string;
  current: boolean;
};

/**
 * The rounds to pick from: the current one (played or not), then every
 * round he played, newest first, each with its opponent.
 */
function roundOptions(summary: PlayerSummary): RoundOption[] {
  const current = summary.current_round;
  const played = [...summary.games]
    .reverse()
    .filter((game) => game.round_number !== current?.round_number)
    .map((game) => ({ round: game.round_number, isHome: game.is_home, opponent: game.opponent.code, current: false }));
  if (!current) return played;
  const currentGame = summary.games.find((game) => game.round_number === current.round_number);
  return [
    {
      round: current.round_number,
      isHome: currentGame?.is_home ?? current.game?.is_home ?? true,
      opponent: currentGame?.opponent.code ?? current.game?.opponent.code ?? '—',
      current: true,
    },
    ...played,
  ];
}

/** "5/12 (42%)": made of attempted with the share, or a dash. */
function shooting(made?: number | null, attempted?: number | null): string {
  if (made == null || attempted == null) return '—';
  return attempted === 0 ? `${made}/${attempted}` : `${made}/${attempted} (${Math.round((made / attempted) * 100)}%)`;
}

const plus = (a?: number | null, b?: number | null) => (a == null || b == null ? null : a + b);

/**
 * One round's game: his box score as it stands (live or final), picked
 * from the current round and every round he played. Before he has
 * played in the current round, says so (and when he plays).
 */
export function GameTab({ summary, initialRound }: { summary: PlayerSummary; initialRound?: number }) {
  const t = useTranslations('TeamLineup.playerDialog');
  const locale = useLocale();
  const options = roundOptions(summary);
  const [round, setRound] = useState<number | undefined>(initialRound ?? options[0]?.round);
  const [picking, setPicking] = useState(false);

  if (options.length === 0) {
    return (
      <AppText tone="muted" size={14}>
        {t('game.noGames')}
      </AppText>
    );
  }

  const game = summary.games.find((entry) => entry.round_number === round);
  const ahead = round === summary.current_round?.round_number ? summary.current_round?.game : null;
  const label = (option: RoundOption) =>
    t('game.roundOption', {
      round: option.round,
      venue: t(option.isHome ? 'home' : 'away'),
      opponent: option.opponent,
    }) + (option.current ? ` · ${t('game.current')}` : '');
  const picked = options.find((option) => option.round === round);

  return (
    <Section title={t('game.title')} bare>
      <View style={{ padding: 12, gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('game.pickRound')}
          accessibilityState={{ expanded: picking }}
          onPress={() => setPicking((open) => !open)}
          style={styles.select}>
          <AppText weight="semibold" size={14} numberOfLines={1} style={{ flex: 1 }}>
            {picked ? label(picked) : t('game.pickRound')}
          </AppText>
          <AppText size={10} tone="muted">
            {picking ? '▲' : '▼'}
          </AppText>
        </Pressable>
        {picking ? (
          <View style={styles.options}>
            {options.map((option) => {
              const selected = option.round === round;
              return (
                <Pressable
                  key={option.round}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setRound(option.round);
                    setPicking(false);
                  }}
                  style={[styles.option, selected && styles.optionPicked]}>
                  <AppText size={14} weight={selected ? 'semibold' : undefined}>
                    {label(option)}
                  </AppText>
                  {selected ? <AppText style={{ color: '#4ade80' }}>✓</AppText> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {game ? (
          <GameLine game={game} />
        ) : (
          <View style={{ gap: 4, paddingVertical: 12, alignItems: 'center' }}>
            <AppText tone="muted" size={14} style={{ textAlign: 'center' }}>
              {t(ahead ? 'game.notPlayedYet' : 'game.didNotPlay')}
            </AppText>
            {ahead && ahead.status === 'scheduled' ? (
              <AppText tone="muted" size={12} style={{ textAlign: 'center' }}>
                {t('game.ahead', {
                  venue: t(ahead.is_home ? 'home' : 'away'),
                  opponent: ahead.opponent.name,
                  when: new Intl.DateTimeFormat(locale, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(ahead.tip_off_at)),
                })}
              </AppText>
            ) : null}
          </View>
        )}
      </View>
    </Section>
  );
}

/** The score card (opponent, score, live or final, his FPT) over his box score. */
function GameLine({ game }: { game: PlayerGame }) {
  const t = useTranslations('TeamLineup.playerDialog');
  const live = game.game_status === 'in_progress';
  const scored = game.team_score != null && game.opponent_score != null;
  const signed = (value?: number | null) => (value == null ? '—' : value > 0 ? `+${value}` : String(value));
  const count = (value?: number | null) => (value == null ? '—' : String(value));
  const groups: [string, string][][] = [
    [[t('game.minutes'), `${game.minutes}'`]],
    [
      [t('game.points'), String(game.points)],
      [t('game.freeThrows'), shooting(game.ftm, game.fta)],
      [t('game.twoPointers'), shooting(game.two_pm, game.two_pa)],
      [t('game.threePointers'), shooting(game.three_pm, game.three_pa)],
      [
        t('game.fieldGoals'),
        shooting(plus(game.two_pm, game.three_pm), plus(game.two_pa, game.three_pa)),
      ],
    ],
    [
      [t('game.rebounds'), String(game.rebounds)],
      [t('game.defensiveRebounds'), count(game.defensive_rebounds)],
      [t('game.offensiveRebounds'), count(game.offensive_rebounds)],
    ],
    [
      [t('game.assists'), String(game.assists)],
      [t('game.turnovers'), String(game.turnovers)],
      [t('game.steals'), String(game.steals)],
      [t('game.blocks'), String(game.blocks)],
      [t('game.personalFouls'), count(game.fouls)],
      [t('game.foulsDrawn'), count(game.fouls_drawn)],
      [t('game.plusMinus'), signed(game.plus_minus)],
      [t('game.pir'), String(game.pir)],
    ],
  ];

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.score}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText tone="muted" size={12} numberOfLines={1}>
            {`${t(game.is_home ? 'home' : 'away')} ${game.opponent.name}`}
          </AppText>
          <AppText weight="bold" size={18} style={styles.nums}>
            {scored ? `${game.team_score} : ${game.opponent_score}` : '—'}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <View style={[styles.pill, { backgroundColor: live ? '#dc2626' : 'rgba(255,255,255,0.15)' }]}>
            <AppText
              weight="semibold"
              size={10}
              style={{ color: live ? '#fff' : 'rgba(255,255,255,0.7)', textTransform: 'uppercase' }}>
              {t(live ? 'game.live' : 'game.final')}
            </AppText>
          </View>
          <AppText weight="bold" size={14} style={styles.nums}>
            {t('game.fpt', { points: game.fpt })}
          </AppText>
        </View>
      </View>
      <View style={styles.list}>
        {groups.map((rows, index) => (
          <View key={index} style={[styles.group, index > 0 && styles.groupDivider]}>
            {rows.map(([name, value]) => (
              <View key={name} style={styles.row}>
                <AppText size={14} style={{ color: 'rgba(255,255,255,0.9)' }}>
                  {name}
                </AppText>
                <AppText weight="medium" size={14} style={styles.nums}>
                  {value}
                </AppText>
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  options: { gap: 4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.row,
  },
  optionPicked: { borderWidth: 1, borderColor: '#4ade80' },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.row,
  },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  nums: { fontVariant: ['tabular-nums'] },
  list: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.row },
  group: { paddingHorizontal: 14, paddingVertical: 4 },
  groupDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.15)' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 6 },
});

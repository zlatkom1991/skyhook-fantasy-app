import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { Swish } from '@/components/challenges/challenge-card';
import { Chips } from '@/components/duels/duel-new';
import { GOLD } from '@/components/duels/duel-parts';
import { AppText, Section } from '@/components/ui';
import type { CupOverview, CupSide, CupTie } from '@/shared/features/cup/types';
import { colors, radius } from '@/lib/theme';
import { ChampionTag, CupTrophy, fmtScore, useStageName, type TrophyKind } from './cup-parts';

type Cup = NonNullable<CupOverview['cup']>;

const TABS = ['prizes', 'way', 'rules'] as const;
type Tab = (typeof TABS)[number];

const PODIUM: { stage: number; kind: TrophyKind }[] = [
  { stage: 2, kind: 'finalist' },
  { stage: 1, kind: 'champion' },
  { stage: 4, kind: 'final_four' },
];
const RULES = ['everyone', 'oneTeam', 'draw', 'byes', 'tie', 'rewards'] as const;

/**
 * The Cup explained (the site's box): its prizes (the default), its way
 * from the draw to the Final, and its rules, as tabs.
 */
export function CupGuide({
  cup,
  rewards,
  next,
  note,
}: {
  cup: Cup;
  rewards: CupOverview['rewards'];
  // The stage you play for now, lit on the prizes.
  next: number | null;
  note?: string;
}) {
  const t = useTranslations('Cup');
  const [tab, setTab] = useState<Tab>('prizes');
  const titles: Record<Tab, string> = {
    prizes: t('rewards.title'),
    way: t('timeline.title'),
    rules: t('rules.title'),
  };

  return (
    <Section>
      <Chips<Tab>
        label={t('guide.label')}
        options={[...TABS]}
        picked={tab}
        onPick={setTab}
        render={(key) => (
          <AppText weight="semibold" size={12} numberOfLines={1}>
            {titles[key]}
          </AppText>
        )}
      />
      {tab === 'prizes' ? (
        <Prizes rewards={rewards} next={next} note={note} />
      ) : tab === 'way' ? (
        <Way cup={cup} />
      ) : (
        <Rules cup={cup} />
      )}
    </Section>
  );
}

/**
 * What the Cup pays by the stage reached (paid when you go out): the three
 * trophies with their Swish, the stages below as rows (yours next lit),
 * and the Cup Warrior medal.
 */
function Prizes({ rewards, next, note }: { rewards: CupOverview['rewards']; next: number | null; note?: string }) {
  const t = useTranslations('Cup.rewards');
  const swish = (stage: number) => rewards.find((row) => row.stage === stage)?.swish ?? 0;
  const ladder = rewards.filter((row) => row.stage >= 8).sort((a, b) => a.stage - b.stage);

  return (
    <View style={{ gap: 10 }}>
      <AppText size={13} tone="muted">
        {t('hint')}
      </AppText>
      <View style={styles.podium}>
        {PODIUM.map(({ stage, kind }) => (
          <View key={stage} style={[styles.place, next === stage && styles.lit]}>
            <CupTrophy kind={kind} size={kind === 'champion' ? 52 : 40} />
            <AppText weight="bold" size={12} style={{ textAlign: 'center' }}>
              {t(`podium.${kind}`)}
              {next === stage ? ` · ${t('next')}` : ''}
            </AppText>
            <Swish amount={swish(stage)} size={12} />
          </View>
        ))}
      </View>
      <View>
        {ladder.map((row, index) => (
          <View key={row.stage} style={[styles.ladder, index > 0 && styles.divided, next === row.stage && styles.lit]}>
            <AppText
              weight={next === row.stage ? 'bold' : 'regular'}
              size={13}
              style={{ color: next === row.stage ? GOLD : colors.muted }}>
              {row.stage === 8 ? t('quarter') : t('last', { count: row.stage })}
              {next === row.stage ? ` · ${t('next')}` : ''}
            </AppText>
            <Swish amount={row.swish} size={13} />
          </View>
        ))}
      </View>
      <View style={[styles.divided, { paddingTop: 10, gap: 2 }]}>
        <AppText weight="bold" size={13}>
          {t('medal')}
        </AppText>
        <AppText size={12} tone="muted" style={{ lineHeight: 17 }}>
          {t('medalHint')}
        </AppText>
      </View>
      {note ? (
        <AppText size={12} tone="muted">
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

/** The Cup's way: the draw, round 1 (with byes), the rounds, the last eight; where it is now lit. */
function Way({ cup }: { cup: Cup }) {
  const t = useTranslations('Cup.timeline');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const size = cup.size || (cup.entrants > 1 ? 2 ** Math.ceil(Math.log2(cup.entrants)) : 0);
  const rounds = size ? Math.log2(size) : 0;
  const final = cup.draw_round + rounds;
  const byes = Math.max(0, size - cup.entrants);
  const lastFrom = Math.max(cup.start_round, final - 2);
  const span = (from: number, to: number) => (from === to ? t('round', { round: from }) : t('rounds', { from, to }));
  const steps: { key: string; when: string; text: string; now: boolean }[] = [
    { key: 'draw', when: t('drawWhen', { round: cup.draw_round }), text: t('steps.draw.text'), now: cup.status === 'pending' },
  ];
  if (lastFrom > cup.start_round) {
    steps.push({
      key: 'first',
      when: span(cup.start_round, cup.start_round),
      text: byes > 0 ? t('steps.first.text', { byes: number(byes) }) : t('steps.first.all'),
      now: cup.current_round === 1,
    });
  }
  if (lastFrom - 1 > cup.start_round) {
    steps.push({
      key: 'middle',
      when: span(cup.start_round + 1, lastFrom - 1),
      text: t('steps.middle.text'),
      now: cup.current_round > 1 && cup.left > 8,
    });
  }
  if (rounds > 0) {
    steps.push({
      key: 'last',
      when: span(lastFrom, final),
      text: t('steps.last.text'),
      now: cup.status !== 'pending' && cup.left <= 8,
    });
  }
  const now = steps.findIndex((step) => step.now);

  return (
    <View style={{ gap: 10 }}>
      <AppText size={13} tone="muted">
        {t('hint', { rounds, count: cup.entrants, n: number(cup.entrants) })}
      </AppText>
      {steps.map((step, index) => (
        <View key={step.key} style={{ flexDirection: 'row', gap: 10 }}>
          <View
            style={[
              styles.bar,
              index < now && { backgroundColor: 'rgba(233,204,122,0.4)' },
              step.now && { backgroundColor: GOLD },
            ]}
          />
          <View style={{ flex: 1, gap: 2, paddingVertical: 2 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
              <AppText weight="bold" size={14} style={step.now ? { color: GOLD } : undefined}>
                {t(`steps.${step.key}.title`)}
              </AppText>
              <AppText weight="semibold" size={12} tone="muted">
                {step.when}
              </AppText>
            </View>
            <AppText size={12} tone="muted">
              {step.text}
            </AppText>
          </View>
        </View>
      ))}
    </View>
  );
}

/** How the Cup works, in a few lines. */
function Rules({ cup }: { cup: Cup }) {
  const t = useTranslations('Cup.rules');
  return (
    <View style={{ gap: 10 }}>
      {RULES.map((key) => (
        <View key={key} style={styles.rule}>
          <AppText size={14} tone="muted" style={{ lineHeight: 20 }}>
            {t.rich(key, {
              round: cup.draw_round,
              start: cup.start_round,
              b: (chunks) => (
                <AppText weight="bold" size={14}>
                  {chunks}
                </AppText>
              ),
            })}
          </AppText>
        </View>
      ))}
      {cup.seed ? (
        <AppText size={12} tone="faint" selectable>
          {t('seed', { seed: cup.seed })}
        </AppText>
      ) : null}
    </View>
  );
}

/** One side of a bracket match: the manager and the points. */
function Row({ side, lost }: { side: CupSide | null; lost: boolean }) {
  const t = useTranslations('Cup.bracket');
  return (
    <View style={styles.bracketRow}>
      <AppText weight="semibold" size={12} numberOfLines={1} style={{ flex: 1, color: lost ? colors.faint : colors.foreground }}>
        {side?.manager.username ?? t('bye')}
      </AppText>
      <AppText weight="bold" size={12} style={[styles.num, lost && { color: colors.faint }]}>
        {side ? fmtScore(side.score) : ''}
      </AppText>
    </View>
  );
}

/**
 * The last eight as a bracket that scrolls sideways: quarter-finals, the
 * Final Four, the Final and the champion (or the trophy waiting). Before
 * then, how many are left and when it opens.
 */
export function CupBracket({ data, cup }: { data: CupOverview; cup: Cup }) {
  const t = useTranslations('Cup.bracket');
  const stage = useStageName();
  const rounds = data.final_stages;
  const shown = rounds.length > 0 && rounds[0].left <= 8;

  return (
    <Section title={t('title')}>
      <AppText size={12} tone="muted" style={{ marginTop: -6 }}>
        {t('hint')}
      </AppText>
      {!shown ? (
        <AppText size={14} tone="muted" style={{ lineHeight: 20 }}>
          {cup.status === 'pending'
            ? t('pending', { round: cup.draw_round })
            : t('later', { left: cup.left, round: cup.final_round ? cup.final_round - 2 : 0 })}
        </AppText>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {rounds.map((round) => (
            <View key={round.cup_round} style={styles.column}>
              <AppText weight="semibold" size={11} tone="muted" numberOfLines={1}>
                {stage(round.left, round.cup_round)} · {t('round', { round: round.game_round })}
              </AppText>
              <View style={{ flex: 1, justifyContent: 'space-around', gap: 10 }}>
                {round.ties.map((tie: CupTie) => (
                  <View key={`${tie.cup_round}-${tie.home.manager.username}`} style={[styles.match, tie.mine && styles.matchMine]}>
                    <Row side={tie.home} lost={tie.winner === 'away'} />
                    <Row side={tie.away} lost={tie.winner === 'home'} />
                  </View>
                ))}
              </View>
            </View>
          ))}
          <View style={[styles.column, { alignItems: 'center', justifyContent: 'center', gap: 6 }]}>
            <CupTrophy kind="champion" size={52} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <AppText weight="bold" size={14}>
                {cup.champion?.username ?? t('champion')}
              </AppText>
              {cup.champion ? <ChampionTag /> : null}
            </View>
            <AppText size={12} tone="muted" style={{ textAlign: 'center' }}>
              {cup.champion ? t('crowned') : t('after', { round: cup.final_round ?? 0 })}
            </AppText>
          </View>
        </ScrollView>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  num: { fontVariant: ['tabular-nums'] },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  place: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 8, paddingHorizontal: 4, borderRadius: radius.md },
  lit: { backgroundColor: 'rgba(233,204,122,0.07)', borderWidth: 1, borderColor: 'rgba(233,204,122,0.35)' },
  ladder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  bar: { width: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)' },
  rule: { borderLeftWidth: 2, borderLeftColor: 'rgba(233,204,122,0.25)', paddingLeft: 12 },
  column: { width: 170, gap: 8 },
  match: { gap: 2, borderRadius: 10, borderWidth: 1, borderColor: 'transparent' },
  matchMine: { borderColor: 'rgba(233,204,122,0.5)' },
  bracketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.row,
  },
});

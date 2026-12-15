import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { Swish, useTimeLeft } from '@/components/challenges/challenge-card';
import { Fact } from '@/components/duels/duel-new';
import { GOLD, TeamJersey } from '@/components/duels/duel-parts';
import { AppText, Button, Section } from '@/components/ui';
import { duelErrorCode } from '@/features/duels/duelsApi';
import { usePickCupTeamMutation } from '@/features/cup/cupApi';
import type { CupOverview, CupTie } from '@/shared/features/cup/types';
import { useOpenSite } from '@/lib/site';
import { colors, radius } from '@/lib/theme';
import { CupManagerCell, CupTrophy, fmtScore, TieSide, useStageName } from './cup-parts';

type Cup = NonNullable<CupOverview['cup']>;
type Me = NonNullable<CupOverview['me']>;

// The Cup Warrior medal's tiers (ties won).
const MEDAL = [3, 10, 25];

/** A fact's value with a quieter line under it. */
function Value({ children, tail }: { children: ReactNode; tail?: ReactNode }) {
  return (
    <View style={{ gap: 1 }}>
      {typeof children === 'string' ? (
        <AppText weight="bold" size={14}>
          {children}
        </AppText>
      ) : (
        children
      )}
      {tail ? (
        <AppText size={11} tone="muted" numberOfLines={2}>
          {tail}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * Your Cup (the site's card): four facts for where you stand (before the
 * draw your entry, the bye, how long the Cup is and its first prize;
 * while it runs your stage, who's left, what a win pays and your medal;
 * once out how far you got), then your part: the team that plays (before
 * the draw), your tie and your path.
 */
export function CupMine({ data, cup, say }: { data: CupOverview; cup: Cup; say: (text: string) => void }) {
  const t = useTranslations('Cup');
  const tc = useTranslations('Cup.hero');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const stage = useStageName();
  const { me } = data;
  const swish = (left: number) => data.rewards.find((row) => row.stage === left)?.swish ?? 0;
  const size = cup.size || (cup.entrants > 1 ? 2 ** Math.ceil(Math.log2(cup.entrants)) : 0);
  const rounds = size ? Math.log2(size) : 0;
  const pending = cup.status === 'pending';
  const out = me?.out_round != null;
  const playing = cup.status === 'running' && Boolean(me?.in) && !out;
  const won = me?.ties_won ?? 0;
  const medal = MEDAL.filter((need) => won >= need).length;
  const nextMedal = MEDAL.find((need) => won < need);

  const facts: { label: string; value: ReactNode }[] = [];
  if (me && pending) {
    const likely = me.rank !== null && me.rank <= me.bye_cut;
    facts.push(
      {
        label: tc('entry'),
        value: (
          <Value tail={me.in ? me.team?.name : tc(`why.${me.reason ?? 'not_drawn'}`)}>
            {me.in ? tc('in') : tc('notIn')}
          </Value>
        ),
      },
      {
        label: tc('bye'),
        value:
          me.bye_cut === 0 ? (
            <Value>{tc('noByes')}</Value>
          ) : (
            <Value
              tail={me.rank !== null ? tc('byeHint', { rank: number(me.rank), cut: number(me.bye_cut) }) : undefined}>
              {me.rank === null ? '—' : likely ? tc('likely') : tc('unlikely')}
            </Value>
          ),
      },
      {
        label: tc('theCup'),
        value: (
          <Value tail={tc('roundsHint', { from: cup.start_round, to: cup.draw_round + rounds })}>
            {tc('rounds', { count: rounds })}
          </Value>
        ),
      },
      {
        label: tc('firstPrize'),
        value: (
          <View style={styles.inline}>
            <AppText weight="bold" size={14}>
              {t('rewards.last', { count: 128 })}
            </AppText>
            <Swish amount={swish(128)} size={13} />
          </View>
        ),
      },
    );
  } else if (me) {
    const reach = Math.max(1, Math.min(128, cup.left / 2));
    facts.push(
      playing
        ? { label: tc('stage'), value: <Value>{stage(cup.left, cup.current_round)}</Value> }
        : {
            label: tc('run'),
            value: (
              <Value>{me.in && me.finish ? stage(me.finish, me.out_round ?? cup.rounds) : tc('notIn')}</Value>
            ),
          },
      {
        label: tc('left'),
        value: <Value tail={tc('of', { count: number(cup.entrants) })}>{number(cup.left)}</Value>,
      },
      playing
        ? {
            label: tc('next'),
            value: (
              <View style={styles.inline}>
                <AppText weight="bold" size={14}>
                  {reach === 1 ? tc('title') : stage(reach, cup.current_round + 1)}
                </AppText>
                {swish(reach) > 0 ? <Swish amount={swish(reach)} plus size={13} /> : null}
              </View>
            ),
          }
        : {
            label: tc('won'),
            value: (
              <Value tail={me.reward > 0 ? tc('paid', { swish: number(me.reward) }) : undefined}>
                {String(won)}
              </Value>
            ),
          },
      {
        label: tc('medal'),
        value: (
          <Value tail={nextMedal ? tc('medalHint', { won, need: nextMedal }) : tc('medalTop')}>
            {medal > 0 ? tc(`tiers.${medal}`) : tc('noMedal')}
          </Value>
        ),
      },
    );
  }

  const meta = pending
    ? t('mine.beforeDraw')
    : playing
      ? stage(cup.left, cup.current_round)
      : cup.status === 'finished'
        ? t('mine.over')
        : me?.in
          ? t('mine.out', { round: me.out_round ?? 0 })
          : t('notDrawn');

  return (
    <Section title={t('mine.title')} meta={meta}>
      {facts.length > 0 ? (
        <View style={styles.facts}>
          {facts.map((fact) => (
            <Fact key={fact.label} label={fact.label}>
              {fact.value}
            </Fact>
          ))}
        </View>
      ) : null}
      {me && pending ? <CupEntry cup={cup} me={me} say={say} /> : null}
      {me && !pending ? (
        <>
          {me.tie && playing ? <CupTieRows cup={cup} tie={me.tie} /> : null}
          {!me.in ? (
            <AppText size={14} tone="muted">
              {t('notDrawnHint')}
            </AppText>
          ) : null}
          {me.path.length > 0 ? <CupPath path={me.path} /> : null}
        </>
      ) : null}
    </Section>
  );
}

/**
 * Before the draw: you're in (nothing to sign up for) with your best
 * Classic team, or another you pick here until the draw. Not in: how to
 * get in.
 */
function CupEntry({ cup, me, say }: { cup: Cup; me: Me; say: (text: string) => void }) {
  const t = useTranslations('Cup.entry');
  const format = useFormatter();
  const openSite = useOpenSite();
  const [pick, { isLoading }] = usePickCupTeamMutation();

  const choose = async (teamId: number) => {
    if (teamId === me.team?.id || !cup.open) return;
    try {
      await pick({ teamId }).unwrap();
      say(t('picked'));
    } catch (error) {
      const code = duelErrorCode(error);
      Alert.alert(t(`errors.${code === 'closed' || code === 'team' ? code : 'generic'}`));
    }
  };

  if (!me.in) {
    return (
      <View style={{ gap: 10 }}>
        <AppText size={14} tone="muted" style={{ lineHeight: 20 }}>
          {me.reason === 'no_team'
            ? t('howNoTeam', { round: cup.draw_round })
            : t('howInactive', { round: cup.draw_round })}
        </AppText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            label={me.reason === 'no_team' ? t('makeTeam') : t('setLineup')}
            onPress={() => (me.reason === 'no_team' ? openSite('/') : router.navigate('/'))}
            style={{ flex: 1 }}
          />
          <Button label={t('toDuels')} variant="secondary" onPress={() => router.push('/duels')} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <AppText size={13} tone="muted">
        {t('inHint')}
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('pickLabel')} style={{ gap: 6 }}>
        {me.teams.map((team, index) => {
          const on = team.id === me.team?.id;
          return (
            <Pressable
              key={team.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: !cup.open || isLoading }}
              disabled={!cup.open || isLoading}
              onPress={() => choose(team.id)}
              style={[styles.team, on && styles.teamOn]}>
              <TeamJersey jersey={team.jersey} size={24} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText weight="bold" size={14} numberOfLines={1}>
                  {team.name}
                </AppText>
                <AppText size={12} tone="muted">
                  {t('teamLine', { points: format.number(team.season_points, { maximumFractionDigits: 0 }) })}
                  {index === 0 ? ` · ${t('best')}` : ''}
                </AppText>
              </View>
              <AppText weight="bold" size={11} style={{ color: on ? GOLD : colors.faint }}>
                {on ? t('plays') : cup.open ? t('pick') : ''}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Your tie in the Cup round under way: the trophy and the stage over your
 * two rows (you, them), then Live and who leads while it's played, or the
 * tiebreak and the lock before it.
 */
function CupTieRows({ cup, tie }: { cup: Cup; tie: CupTie }) {
  const t = useTranslations('Cup.tie');
  const stage = useStageName();
  const left = useTimeLeft(cup.round_status === 'upcoming' ? cup.locks_at : null);
  const mine = tie.mine === 'away' ? tie.away : tie.home;
  const theirs = tie.mine === 'away' ? tie.home : tie.away;
  const live = cup.round_status === 'locked';
  const scored = live || mine?.score != null;
  const a = mine?.score ?? 0;
  const b = theirs?.score ?? 0;

  if (theirs === null || mine === null) {
    return (
      <AppText size={14} tone="muted">
        {t('bye')}
      </AppText>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <CupTrophy kind="champion" size={28} />
        <AppText weight="bold" size={14}>
          {stage(tie.left, tie.cup_round)}
        </AppText>
      </View>
      <TieSide side={mine} mine behind={scored && a < b} />
      <TieSide side={theirs} mine={false} behind={scored && b < a} />
      <View style={styles.tieFoot}>
        {live ? (
          <>
            <View style={styles.inline}>
              <View style={styles.liveDot} />
              <AppText weight="semibold" size={12} style={{ color: '#f87171' }}>
                {t('live')}
              </AppText>
            </View>
            <AppText weight="bold" size={12}>
              {a === b
                ? t('level')
                : a > b
                  ? t('leadBy', { points: (a - b).toFixed(1) })
                  : t('behindBy', { points: (b - a).toFixed(1) })}
            </AppText>
          </>
        ) : (
          <>
            <AppText size={12} tone="muted" style={{ flex: 1 }}>
              {t('tiebreak')}
            </AppText>
            {left ? (
              <AppText size={12} tone="muted">
                {t('locksIn')}{' '}
                <AppText weight="bold" size={12} style={styles.num}>
                  {left}
                </AppText>
              </AppText>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

/** Your way through the Cup: each round, who you met and how it went. */
function CupPath({ path }: { path: CupTie[] }) {
  const t = useTranslations('Cup.path');
  const stage = useStageName();

  return (
    <View style={{ gap: 4 }}>
      <AppText weight="bold" size={12} tone="muted">
        {t('title')}
      </AppText>
      {path.map((tie, index) => {
        const mine = tie.mine === 'away' ? tie.away : tie.home;
        const theirs = tie.mine === 'away' ? tie.home : tie.away;
        const won = tie.winner !== null && tie.winner === tie.mine;
        const lost = tie.winner !== null && tie.winner !== tie.mine;
        return (
          <View key={tie.cup_round} style={[styles.pathRow, index > 0 && styles.divided]}>
            <AppText weight="semibold" size={12} tone="muted" numberOfLines={1} style={{ width: 92 }}>
              {stage(tie.left, tie.cup_round)}
            </AppText>
            <View style={{ flex: 1, minWidth: 0 }}>
              {theirs === null ? (
                <AppText size={13} tone="muted">
                  {t('bye')}
                </AppText>
              ) : (
                <CupManagerCell manager={theirs.manager} />
              )}
            </View>
            <AppText
              weight="bold"
              size={12}
              style={[
                styles.num,
                won && { color: colors.scoreHigh },
                lost && { color: colors.scoreLow },
                tie.winner === null && theirs !== null && { color: '#f87171' },
              ]}>
              {theirs === null
                ? '—'
                : tie.winner === null
                  ? t('now')
                  : `${won ? t('won') : t('lost')} ${fmtScore(mine?.score ?? null)}–${fmtScore(theirs.score)}`}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  num: { fontVariant: ['tabular-nums'] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  team: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.row,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  teamOn: { borderColor: 'rgba(233,204,122,0.6)' },
  tieFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' },
  pathRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
});

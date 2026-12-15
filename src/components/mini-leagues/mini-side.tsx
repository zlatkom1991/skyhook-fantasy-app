import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { TeamJersey } from '@/components/duels/duel-parts';
import { BottomSheet } from '@/components/sheet';
import { AppText, Section } from '@/components/ui';
import type { MiniChampion, MiniLeagueDetail, MiniMatch, MiniMember, MiniPrize } from '@/shared/features/mini-leagues/types';
import { colors, radius } from '@/lib/theme';
import { LiveTag, MiniTeamCell, MiniTrophy, PRIMARY } from './mini-parts';

const STEPS = ['join', 'draw', 'play', 'win', 'again'] as const;

/** The viewer's mini leagues won out of those played to the end. */
export function MiniRecord({ won, played }: { won: number; played: number }) {
  const t = useTranslations('MiniLeagues.record');
  return (
    <Section title={t('title')}>
      <View style={styles.line}>
        <AppText size={14} tone="muted">
          {t('won')}
        </AppText>
        <AppText weight="bold" size={14} style={styles.num}>
          {t('of', { won, played })}
        </AppText>
      </View>
    </Section>
  );
}

/** The latest mini leagues won: the trophy, the team, the points, the Swish. */
export function MiniChampions({ champions }: { champions: MiniChampion[] }) {
  const t = useTranslations('MiniLeagues.champions');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  if (champions.length === 0) return null;

  return (
    <Section title={t('title')}>
      <View>
        {champions.map((champion, index) => (
          <Pressable
            key={champion.id}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/mini-leagues/[id]', params: { id: champion.id } })}
            style={({ pressed }) => [styles.listRow, index > 0 && styles.divided, pressed && { opacity: 0.7 }]}>
            <MiniTrophy size={30} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {champion.team ? <TeamJersey jersey={champion.team.jersey} size={14} /> : null}
                <AppText weight="bold" size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {champion.team?.name ?? champion.manager?.username ?? '?'}
                </AppText>
              </View>
              <AppText size={12} tone="muted" numberOfLines={1}>
                {t('line', {
                  manager: champion.manager?.username ?? '?',
                  points: champion.points,
                  number: number(champion.id),
                })}
              </AppText>
            </View>
            <AppText weight="bold" size={14} style={[styles.num, { color: PRIMARY }]}>
              +{number(champion.reward)}
            </AppText>
          </Pressable>
        ))}
      </View>
    </Section>
  );
}

/** The places paid: the trophy and Swish for the winner, Swish for 2nd and 3rd. */
export function MiniPrizes({ prizes }: { prizes: MiniPrize[] }) {
  const t = useTranslations('MiniLeagues.prizes');
  const format = useFormatter();

  return (
    <Section title={t('title')}>
      <View>
        {prizes.map((prize, index) => (
          <View key={prize.place} style={[styles.listRow, index > 0 && styles.divided]}>
            <AppText weight="bold" size={14} tone="muted" style={{ width: 36 }}>
              {t('place', { place: prize.place })}
            </AppText>
            {prize.trophy ? (
              <>
                <MiniTrophy size={30} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText weight="bold" size={14}>
                    {t('trophy')}
                  </AppText>
                  <AppText size={12} tone="muted">
                    {t('trophyRoom')}
                  </AppText>
                </View>
              </>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            <AppText weight="bold" size={14} style={[styles.num, { color: PRIMARY }]}>
              {t('swish', { swish: format.number(prize.swish, { maximumFractionDigits: 0 }) })}
            </AppText>
          </View>
        ))}
      </View>
      <AppText size={12} tone="faint" style={{ lineHeight: 18 }}>
        {t('ties')}
      </AppText>
    </Section>
  );
}

/** "How it works": the mini league's way, step by step, in a sheet. */
export function MiniGuide({ onClose }: { onClose: () => void }) {
  const t = useTranslations('MiniLeagues.guide');
  return (
    <BottomSheet visible onClose={onClose}>
      <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 14 }}>
        <AppText weight="bold" size={20}>
          {t('title')}
        </AppText>
        {STEPS.map((step, index) => (
          <View key={step} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={styles.step}>
              <AppText weight="bold" size={13} style={{ color: PRIMARY }}>
                {String(index + 1)}
              </AppText>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText weight="bold" size={14}>
                {t(`steps.${step}.title`)}
              </AppText>
              <AppText size={13} tone="muted" style={{ lineHeight: 19 }}>
                {t(`steps.${step}.text`)}
              </AppText>
            </View>
          </View>
        ))}
      </ScrollView>
    </BottomSheet>
  );
}

/** One meeting of the schedule: each team on its own line with its score. */
function MatchCard({
  match,
  mine,
  seats,
}: {
  match: MiniMatch;
  mine: boolean;
  seats: Map<number, MiniMember>;
}) {
  const played = match.home_score !== null && match.away_score !== null;
  const line = (seat: number, score: number | null, other: number | null) => (
    <View style={styles.line}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <MiniTeamCell member={seats.get(seat)} compact />
      </View>
      <AppText
        weight="bold"
        size={14}
        style={[styles.num, { color: !played || (score ?? 0) < (other ?? 0) ? 'rgba(255,255,255,0.45)' : colors.foreground }]}>
        {played ? String(score) : ''}
      </AppText>
    </View>
  );

  return (
    <View style={[styles.match, mine && styles.matchMine]}>
      {line(match.home_seat, match.home_score, match.away_score)}
      {line(match.away_seat, match.away_score, match.home_score)}
    </View>
  );
}

/**
 * All six legs: each its round and its two meetings, scores as they stand
 * (live in the round being played). Yours marked, the leg in play too.
 */
export function MiniSchedule({ league }: { league: MiniLeagueDetail }) {
  const t = useTranslations('MiniLeagues.schedule');
  const seats = new Map(league.members.map((member) => [member.seat, member]));

  return (
    <Section title={t('title')} meta={t('meta')}>
      <View>
        {league.schedule.map((leg, index) => {
          const now = leg.leg === league.leg;
          return (
            <View key={leg.leg} style={[{ gap: 8, paddingVertical: 12 }, index > 0 && styles.divided]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AppText weight="bold" size={14} tone={now ? 'default' : 'muted'}>
                  {t('round', { round: leg.round ?? 0 })}
                </AppText>
                {leg.round_status === 'locked' ? (
                  <LiveTag />
                ) : (
                  <AppText size={11} tone="faint">
                    {t('leg', { leg: leg.leg })}
                  </AppText>
                )}
              </View>
              {leg.matches.map((match) => (
                <MatchCard
                  key={`${match.home_seat}-${match.away_seat}`}
                  match={match}
                  seats={seats}
                  mine={league.my_seat !== null && [match.home_seat, match.away_seat].includes(league.my_seat)}
                />
              ))}
            </View>
          );
        })}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  num: { fontVariant: ['tabular-nums'] },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  step: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(96,165,250,0.15)',
  },
  match: {
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  matchMine: { borderColor: 'rgba(96,165,250,0.5)', backgroundColor: 'rgba(255,255,255,0.04)' },
});

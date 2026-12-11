// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { matchOf, type MatchView, type Translate } from './match';
import type { AppNotification } from './types';
import { listPlayerName } from '@/shared/features/players/player-name';

// A notification as words and parts (no React, no icons): the site and
// the app each draw it their own way.

// The kind of icon a row has.
export type { MatchView, Translate };

export type NotificationIcon =
  | 'alert'
  | 'calendar'
  | 'draft'
  | 'gift'
  | 'medal'
  | 'timer'
  | 'repeat'
  | 'chart'
  | 'star'
  | 'crown'
  | 'swords'
  | 'userPlus'
  | 'trophy'
  | 'grid';

// The icon's color: the one bit of color a row has.
export type NotificationTone =
  'red' | 'green' | 'blue' | 'gold' | 'vip' | 'purple';

export type NotificationParts = {
  title: string;
  text: string;
  icon: NotificationIcon;
  tone: NotificationTone;
  // An achievement's medal, drawn instead of the icon.
  medal?: { key: string; tier: number };
  // The way on: a path on the site.
  action?: { label: string; href: string };
  match?: MatchView;
};

export type NotificationWords = {
  // Notifications.types
  t: Translate;
  // Notifications.match
  tMatch: Translate;
  // Profile.achievements
  tAchievement: Translate;
  // A shop item's name, from its key.
  itemName: (key: string) => string;
};

const str = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown) => (typeof value === 'number' ? value : 0);

/** A notification's words, icon and action, by its type and data. */
export function notificationParts(
  notification: AppNotification,
  words: NotificationWords,
): NotificationParts | null {
  const parts = baseParts(notification, words);
  const match = matchOf(notification, words.tMatch);
  return parts && match ? { ...parts, match } : parts;
}

function baseParts(
  { type, data }: AppNotification,
  { t, tAchievement, itemName }: NotificationWords,
): NotificationParts | null {
  switch (type) {
    case 'round_lock': {
      const injured = data.issue === 'injured';
      return {
        title: t('roundLock.title', {
          round: num(data.round),
          hours: num(data.hours) || 2,
        }),
        text: injured
          ? t('roundLock.injured', {
              player: listPlayerName(str(data.player)),
              team: str(data.team),
            })
          : t('roundLock.captain', { team: str(data.team) }),
        icon: injured ? 'alert' : 'calendar',
        tone: 'red',
        action: {
          label: injured ? t('roundLock.swap') : t('roundLock.setCaptain'),
          href: `/team/${num(data.team_id)}/lineup`,
        },
      };
    }
    case 'draft_turn':
      return {
        title: t('draftTurn.title'),
        text: t('draftTurn.text', {
          pick: num(data.pick),
          league: str(data.league),
        }),
        icon: 'draft',
        tone: 'green',
        action: {
          label: t('draftTurn.action'),
          href: `/leagues/${num(data.league_id)}/draft`,
        },
      };
    case 'gift':
      return {
        title: t('gift.title', { from: str(data.from) }),
        text: t('gift.text', {
          item: data.item ? itemName(str(data.item)) : '',
        }),
        icon: 'gift',
        tone: 'vip',
        action: { label: t('gift.action'), href: '/wallet' },
      };
    case 'achievement': {
      const key = str(data.achievement);
      const tier = num(data.tier);
      return {
        title: t('achievement.title', {
          name: tAchievement.has(`${key}.name`)
            ? tAchievement(`${key}.name`)
            : key,
          tier: tAchievement(
            `tiers.${['none', 'bronze', 'silver', 'gold'][tier] ?? 'none'}`,
          ),
        }),
        text: t('achievement.text', { reward: num(data.reward) }),
        icon: 'medal',
        tone: 'vip',
        medal: key ? { key, tier } : undefined,
        action: { label: t('achievement.action'), href: '/profile' },
      };
    }
    case 'draft_start':
      return {
        title: data.started
          ? t('draftStart.started', { league: str(data.league) })
          : t('draftStart.soon', { league: str(data.league) }),
        text: t('draftStart.text'),
        icon: 'timer',
        tone: 'green',
        action: {
          label: t('draftTurn.action'),
          href: `/leagues/${num(data.league_id)}/draft`,
        },
      };
    case 'transfer_plans':
      return {
        title: t('transferPlans.title', { league: str(data.league) }),
        text: t('transferPlans.text', {
          done: num(data.done),
          failed: num(data.failed),
        }),
        icon: 'repeat',
        tone: 'green',
        action: {
          label: t('transferPlans.action'),
          href: `/team/${num(data.team_id)}`,
        },
      };
    case 'round_result':
      return {
        title: t('roundResult.title', { round: num(data.round) }),
        text: t('roundResult.text', {
          team: str(data.team),
          points: num(data.points),
          place: num(data.place),
          teams: num(data.teams),
        }),
        icon: 'chart',
        tone: 'blue',
        action: {
          label: t('roundResult.action'),
          href: `/team/${num(data.team_id)}`,
        },
      };
    case 'challenge':
      return {
        title: t('challenge.title', { round: num(data.round) }),
        text:
          num(data.bonus) > 0
            ? t('challenge.textBonus', {
                reward: num(data.reward),
                bonus: num(data.bonus),
                streak: num(data.streak),
              })
            : t('challenge.text', { reward: num(data.reward) }),
        icon: 'star',
        tone: 'blue',
        action: { label: t('challenge.action'), href: '/profile' },
      };
    case 'vip_reward':
      return {
        title: t('vipReward.title', {
          place: num(data.place),
          round: num(data.round),
        }),
        text: t('vipReward.text', {
          team: str(data.team),
          reward: num(data.reward),
        }),
        icon: 'crown',
        tone: 'vip',
        action: {
          label: t('vipReward.action'),
          href: `/leagues/${num(data.league_id)}`,
        },
      };
    case 'duel_matched':
      // At the lock: the rival of the round, paired for everyone.
      if (data.rival) {
        return {
          title: t('duelRival.title', {
            round: num(data.round),
            opponent: str(data.opponent),
          }),
          text: t('duelRival.text'),
          icon: 'swords',
          tone: 'gold',
          action: { label: t('duelMatched.action'), href: '/duels' },
        };
      }
      return {
        title: t('duelMatched.title', { opponent: str(data.opponent) }),
        text: t('duelMatched.text', {
          round: num(data.round),
          stake: num(data.stake),
        }),
        icon: 'swords',
        tone: 'gold',
        action: { label: t('duelMatched.action'), href: '/duels' },
      };
    case 'referral_joined':
      return {
        title: t('referralJoined.title', { friend: str(data.friend) }),
        text: t('referralJoined.text', {
          rounds: num(data.rounds),
          rings: num(data.reward),
        }),
        icon: 'userPlus',
        tone: 'gold',
        action: { label: t('referralJoined.action'), href: '/invite' },
      };
    case 'referral_reward':
      return {
        title: t('referralReward.title', {
          friend: str(data.friend),
          rings: num(data.reward),
        }),
        text: t('referralReward.text'),
        icon: 'userPlus',
        tone: 'gold',
        action: { label: t('referralJoined.action'), href: '/invite' },
      };
    case 'referral_welcome':
      return {
        title: t('referralWelcome.title', { rings: num(data.reward) }),
        text: t('referralWelcome.text', { referrer: str(data.referrer) }),
        icon: 'gift',
        tone: 'gold',
        action: { label: t('referralWelcome.action'), href: '/wallet' },
      };
    case 'cup_draw':
      return {
        title: data.in ? t('cupDraw.inTitle') : t('cupDraw.outTitle'),
        text: data.in
          ? t('cupDraw.inText', {
              team: str(data.team),
              drawRound: num(data.draw_round),
              startRound: num(data.start_round),
            })
          : t('cupDraw.outText', { drawRound: num(data.draw_round) }),
        icon: 'trophy',
        tone: 'gold',
        action: { label: t('cupTie.action'), href: '/cup' },
      };
    case 'cup_reminder':
      return {
        title: t('cupReminder.title', {
          round: num(data.cup_round),
          hours: num(data.hours),
        }),
        text: t('cupReminder.text', {
          opponent: str(data.opponent),
          gameRound: num(data.round),
        }),
        icon: 'trophy',
        tone: 'gold',
        action: { label: t('cupReminder.action'), href: '/' },
      };
    case 'cup_champion':
      return {
        title: t('cupChampion.title', { champion: str(data.champion) }),
        text: t('cupChampion.text', { entrants: num(data.entrants) }),
        icon: 'trophy',
        tone: 'gold',
        action: { label: t('cupTie.action'), href: '/cup' },
      };
    case 'mini_league_drawn':
      return {
        title: t('miniLeagueDrawn.title', { round: num(data.round) }),
        text: t('miniLeagueDrawn.text', {
          rivals: Array.isArray(data.rivals)
            ? data.rivals.filter((name) => typeof name === 'string').join(', ')
            : '',
        }),
        icon: 'grid',
        tone: 'gold',
        action: {
          label: t('miniLeagueDrawn.action'),
          href: `/mini-leagues/${num(data.mini_league)}`,
        },
      };
    case 'mini_league_result':
      return {
        title: t(
          `miniLeagueResult.${data.result === 'win' || data.result === 'loss' ? data.result : 'draw'}`,
          { opponent: str(data.opponent) },
        ),
        text: t('miniLeagueResult.text', {
          score: num(data.score),
          opponentScore: num(data.opponent_score),
          leg: num(data.leg),
          place: num(data.place),
        }),
        icon: 'grid',
        tone: 'gold',
        action: {
          label: t('miniLeagueDrawn.action'),
          href: `/mini-leagues/${num(data.mini_league)}`,
        },
      };
    case 'mini_league_finished':
      return {
        title:
          num(data.place) === 1
            ? t('miniLeagueFinished.champion')
            : t('miniLeagueFinished.title', { place: num(data.place) }),
        text: [
          t(
            num(data.reward) > 0
              ? 'miniLeagueFinished.textReward'
              : 'miniLeagueFinished.text',
            { points: num(data.points), reward: num(data.reward) },
          ),
          data.again ? t('miniLeagueFinished.again') : '',
        ]
          .filter(Boolean)
          .join(' '),
        icon: 'trophy',
        tone: 'gold',
        action: {
          label: t('miniLeagueDrawn.action'),
          href: `/mini-leagues/${num(data.mini_league)}`,
        },
      };
    case 'cup_tie':
      return {
        title: data.opponent
          ? t('cupTie.title', {
              round: num(data.cup_round),
              opponent: str(data.opponent),
            })
          : t('cupTie.byeTitle', { round: num(data.cup_round) }),
        text: data.opponent
          ? t('cupTie.text', {
              gameRound: num(data.round),
              left: num(data.left),
            })
          : t('cupTie.byeText', { left: num(data.left) }),
        icon: 'trophy',
        tone: 'gold',
        action: { label: t('cupTie.action'), href: '/cup' },
      };
    case 'cup_result':
      return {
        title: data.champion
          ? t('cupResult.champion')
          : data.through
            ? t('cupResult.through', { round: num(data.cup_round) })
            : t('cupResult.out', { round: num(data.cup_round) }),
        text: t(
          num(data.reward) > 0 ? 'cupResult.textReward' : 'cupResult.text',
          {
            score: num(data.score),
            opponentScore: num(data.opponent_score),
            opponent: str(data.opponent),
            reward: num(data.reward),
          },
        ),
        icon: 'trophy',
        tone: 'gold',
        action: { label: t('cupTie.action'), href: '/cup' },
      };
    case 'duel_season':
      return {
        title: t('duelSeason.title', {
          division: t(`duelSeason.divisions.${str(data.division) || 'bronze'}`),
        }),
        text: t('duelSeason.text', {
          points: num(data.points),
          reward: num(data.reward),
        }),
        icon: 'swords',
        tone: 'gold',
        action: { label: t('duelMatched.action'), href: '/duels' },
      };
    case 'duel_result':
      return {
        title: t('duelResult.title', {
          result: t(`duelResult.outcomes.${str(data.result) || 'draw'}`),
          round: num(data.round),
        }),
        text: t('duelResult.text', {
          score: num(data.score),
          opponentScore: num(data.opponent_score),
          opponent: str(data.opponent),
          points: `${num(data.points) > 0 ? '+' : ''}${num(data.points)}`,
        }),
        icon: 'swords',
        tone: data.result === 'win' ? 'green' : 'gold',
        action: { label: t('duelResult.action'), href: '/duels' },
      };
    case 'league_join':
      return {
        title: t('leagueJoin.title', {
          manager: str(data.manager),
          league: str(data.league),
        }),
        text: t('leagueJoin.text', { teams: num(data.teams) }),
        icon: 'userPlus',
        tone: 'purple',
        action: {
          label: t('leagueJoin.action'),
          href: `/leagues/${num(data.league_id)}`,
        },
      };
    default:
      return null;
  }
}

// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { Translate } from './match';
import type { NotificationParts } from './view';

const num = (value: unknown) => (typeof value === 'number' ? value : 0);

/**
 * The round's challenges, once counted: how many were done and the Swish
 * (an older one, from one challenge a round, says it was done).
 */
export function challengeParts(
  data: Record<string, unknown>,
  t: Translate,
): NotificationParts {
  const many = typeof data.of === 'number';
  const reward = num(data.reward);
  const bonus = num(data.bonus);
  return {
    title: many
      ? t('challenge.titleMany', {
          round: num(data.round),
          done: num(data.done),
          of: num(data.of),
        })
      : t('challenge.title', { round: num(data.round) }),
    text:
      bonus === 0
        ? t('challenge.text', { reward })
        : many
          ? t('challenge.textExtra', { reward, bonus })
          : t('challenge.textBonus', {
              reward,
              bonus,
              streak: num(data.streak),
            }),
    icon: 'star',
    tone: 'blue',
    action: { label: t('challenge.action'), href: '/profile' },
  };
}

/** A round about to lock with none of the manager's own duels in it. */
export function duelReminderParts(
  data: Record<string, unknown>,
  t: Translate,
): NotificationParts {
  return {
    title: t('duelReminder.title', {
      round: num(data.round),
      hours: num(data.hours) || 1,
    }),
    text: t('duelReminder.text', { limit: num(data.limit) || 3 }),
    icon: 'swords',
    tone: 'gold',
    action: { label: t('duelReminder.action'), href: '/duels' },
  };
}

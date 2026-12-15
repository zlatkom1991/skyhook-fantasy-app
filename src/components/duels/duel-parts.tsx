import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Swish } from '@/components/challenges/challenge-card';
import { AppText } from '@/components/ui';
import type { DuelDivision, DuelManager, DuelTeam } from '@/shared/features/duels/types';
import type { Jersey } from '@/shared/features/teams/types';
import { colors } from '@/lib/theme';

export const GOLD = '#E9CC7A';

const BADGES: Record<DuelDivision, number> = {
  bronze: require('@/assets/divisions/division-bronze.svg'),
  silver: require('@/assets/divisions/division-silver.svg'),
  gold: require('@/assets/divisions/division-gold.svg'),
  platinum: require('@/assets/divisions/division-platinum.svg'),
  diamond: require('@/assets/divisions/division-diamond.svg'),
  legend: require('@/assets/divisions/division-legend.svg'),
};

/** A division's badge (the site's art). */
export function DivisionBadge({ division, size }: { division: DuelDivision; size: number }) {
  return <Image source={BADGES[division]} style={{ width: size, height: size }} contentFit="contain" />;
}

/** A stake: its amount in Swish, or "No stake". */
export function Stake({ stake, size = 13 }: { stake: number; size?: number }) {
  const t = useTranslations('Duels.card');
  return stake > 0 ? (
    <Swish amount={stake} size={size} />
  ) : (
    <AppText weight="bold" size={12} tone="muted">
      {t('noStake')}
    </AppText>
  );
}

/** A manager's face: their avatar, or their initial; a gold ring for VIP. */
export function ManagerFace({ manager, size = 28 }: { manager: Pick<DuelManager, 'username' | 'avatar_url' | 'vip'>; size?: number }) {
  const ring = manager.vip ? { borderWidth: 1.5, borderColor: colors.vip } : null;
  if (manager.avatar_url) {
    return (
      <Image
        source={{ uri: manager.avatar_url }}
        style={[{ width: size, height: size, borderRadius: size / 2 }, ring]}
        contentFit="cover"
      />
    );
  }
  return (
    <View style={[styles.initial, { width: size, height: size, borderRadius: size / 2 }, ring]}>
      <AppText weight="bold" size={size * 0.42}>
        {(manager.username ?? '?').slice(0, 1).toUpperCase()}
      </AppText>
    </View>
  );
}

/** A team's colors, as the home screen's team rows show them. */
export function TeamJersey({ jersey, size = 18 }: { jersey: Jersey; size?: number }) {
  return (
    <View style={[styles.jersey, { width: size, height: size * 1.13, borderRadius: size * 0.23, backgroundColor: jersey.primary_color }]}>
      <View style={{ width: size * 0.2, height: '100%', backgroundColor: jersey.secondary_color ?? jersey.primary_color }} />
    </View>
  );
}

/** A manager with their team under the name (the board's and a duel's rows). */
export function ManagerLine({
  manager,
  team,
  faded = false,
}: {
  manager: DuelManager;
  team: DuelTeam | null;
  faded?: boolean;
}) {
  return (
    <View style={styles.line}>
      <View>
        <ManagerFace manager={manager} />
        {team ? (
          <View style={styles.corner}>
            <TeamJersey jersey={team.jersey} size={14} />
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText weight="bold" size={14} numberOfLines={1} style={faded ? { color: colors.muted } : undefined}>
          {manager.username ?? '?'}
        </AppText>
        {team ? (
          <AppText size={12} tone="muted" numberOfLines={1}>
            {team.name}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  initial: { backgroundColor: colors.highlight, alignItems: 'center', justifyContent: 'center' },
  jersey: { overflow: 'hidden', alignItems: 'center' },
  line: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  corner: { position: 'absolute', right: -6, bottom: -5 },
});

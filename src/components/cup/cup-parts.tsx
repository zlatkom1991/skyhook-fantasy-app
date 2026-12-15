import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ManagerFace, TeamJersey } from '@/components/duels/duel-parts';
import { flag, useOpenTeam } from '@/components/leagues/league-parts';
import { AppText } from '@/components/ui';
import type { CupManager, CupSide } from '@/shared/features/cup/types';
import { colors, radius } from '@/lib/theme';

export type TrophyKind = 'champion' | 'finalist' | 'final_four';

const ART: Record<TrophyKind, number> = {
  champion: require('@/assets/cup/cup-champion.svg'),
  finalist: require('@/assets/cup/cup-finalist.svg'),
  final_four: require('@/assets/cup/cup-final-four.svg'),
};
const CHAMPION_TAG = require('@/assets/cup/cup-champion-tag.svg');

/** A Cup trophy: the champion's gold cup, the finalist's, the Final Four's. */
export function CupTrophy({ kind, size }: { kind: TrophyKind; size: number }) {
  return <Image source={ART[kind]} style={{ width: size, height: size }} contentFit="contain" />;
}

/** The Cup champion's tag, beside their name. */
export function ChampionTag() {
  const t = useTranslations('Cup');
  return (
    <Image
      source={CHAMPION_TAG}
      accessibilityLabel={t('championTag')}
      style={{ width: 56, height: 20 }}
      contentFit="contain"
    />
  );
}

/** A Cup round's name from how many were left in it. */
export function useStageName() {
  const t = useTranslations('Cup.stages');
  return (left: number, cupRound: number) =>
    left === 1
      ? t('champion')
      : left === 2
        ? t('final')
        : left === 4
          ? t('finalFour')
          : left === 8
            ? t('quarter')
            : left === 16
              ? t('last16')
              : t('round', { round: cupRound });
}

export function fmtScore(score: number | null): string {
  return score === null ? '—' : score.toFixed(1);
}

/** A manager in the Cup: their face, name and flag. */
export function CupManagerCell({ manager, size = 13 }: { manager: CupManager; size?: number }) {
  return (
    <View style={styles.manager}>
      <ManagerFace manager={manager} size={22} />
      <AppText weight="bold" size={size} numberOfLines={1} style={{ flexShrink: 1 }}>
        {manager.username ?? '?'}
      </AppText>
      {manager.country ? <AppText size={12}>{flag(manager.country)}</AppText> : null}
    </View>
  );
}

/**
 * One side of a tie: the manager's face and name, their team under it (a
 * tap opens it: yours here, a rival's on the site), the points.
 */
export function TieSide({ side, mine, behind }: { side: CupSide; mine: boolean; behind: boolean }) {
  const openTeam = useOpenTeam();
  const team = side.team;
  return (
    <View style={[styles.side, mine && styles.sideMine]}>
      <ManagerFace manager={side.manager} size={30} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText weight="bold" size={14} numberOfLines={1} style={behind ? { color: colors.muted } : undefined}>
          {side.manager.username ?? '?'}
        </AppText>
        {team ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => openTeam(team.id, mine)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <TeamJersey jersey={team.jersey} size={11} />
            <AppText size={12} tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {team.name}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <AppText weight="bold" size={17} style={[styles.num, behind && { color: colors.muted }]}>
        {fmtScore(side.score)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  num: { fontVariant: ['tabular-nums'] },
  manager: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0, flexShrink: 1 },
  side: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.row,
  },
  sideMine: { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(233,204,122,0.5)' },
});

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { BottomSheet } from '@/components/sheet';
import { AppText, Button } from '@/components/ui';
import { DIVISIONS, DUEL_POINTS, divisionRange } from '@/shared/features/duels/divisions';
import type { DuelDivision, DuelsOverview } from '@/shared/features/duels/types';
import { useOpenSite } from '@/lib/site';
import { colors, radius } from '@/lib/theme';
import { DivisionBadge, GOLD, TeamJersey } from './duel-parts';

/**
 * Before entering a duel: which of your Classic teams plays it, each with
 * its season points and the duels it plays this round already. The best
 * team is picked to start with.
 */
export function DuelTeamSheet({
  teams,
  label,
  busy,
  onConfirm,
  onClose,
}: {
  teams: DuelsOverview['teams'];
  label: string;
  busy: boolean;
  onConfirm: (teamId: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations('Duels.pick');
  const format = useFormatter();
  const [picked, setPicked] = useState<number | null>(teams[0]?.id ?? null);

  return (
    <BottomSheet visible onClose={onClose}>
      <View style={{ gap: 4 }}>
        <AppText weight="bold" size={20}>
          {t('title')}
        </AppText>
        <AppText size={13} tone="muted">
          {label}
        </AppText>
      </View>
      {teams.length === 0 ? (
        <AppText size={14} tone="muted">
          {t('noTeams')}
        </AppText>
      ) : (
        <View accessibilityRole="radiogroup" accessibilityLabel={t('title')} style={{ gap: 8 }}>
          {teams.map((team) => {
            const on = picked === team.id;
            return (
              <Pressable
                key={team.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setPicked(team.id)}
                style={[styles.team, on && styles.teamOn]}>
                <TeamJersey jersey={team.jersey} size={26} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText weight="bold" size={14} numberOfLines={1} style={on ? { color: GOLD } : undefined}>
                    {team.name}
                  </AppText>
                  <AppText size={12} tone="muted">
                    {t('teamLine', { points: format.number(team.season_points, { maximumFractionDigits: 0 }) })}
                  </AppText>
                </View>
                <AppText size={11} tone="faint">
                  {t('duels', { count: team.duels })}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      )}
      <AppText size={12} tone="faint">
        {t('note')}
      </AppText>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          label={t('confirm')}
          disabled={picked === null}
          loading={busy}
          onPress={() => picked !== null && onConfirm(picked)}
          style={{ flex: 1 }}
        />
        <Button label={t('cancel')} variant="secondary" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

/**
 * What duels are, in four steps and the division ladder (yours marked).
 * Behind the (i); on a first visit it opens by itself, as a welcome with
 * the way in.
 */
export function DuelsExplainer({
  first,
  division,
  onClose,
  onFind,
}: {
  first: boolean;
  division?: DuelDivision | null;
  onClose: () => void;
  onFind?: () => void;
}) {
  const t = useTranslations('Duels.explainer');
  const tDivisions = useTranslations('Duels.divisions');
  const openSite = useOpenSite();

  return (
    <BottomSheet visible onClose={onClose}>
      <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 14 }}>
        <View style={{ gap: 4 }}>
          <AppText weight="bold" size={12} style={{ color: GOLD }}>
            {first ? t('welcome') : t('eyebrow')}
          </AppText>
          <AppText weight="bold" size={20}>
            {t('title')}
          </AppText>
          <AppText size={13} tone="muted" style={{ lineHeight: 19 }}>
            {t('lead')}
          </AppText>
        </View>
        <View style={{ gap: 8 }}>
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={styles.step}>
              <AppText weight="bold" size={14}>
                {t(`steps.${index}.title`)}
              </AppText>
              <AppText size={13} tone="muted" style={{ lineHeight: 18 }}>
                {t(`steps.${index}.text`, { win: DUEL_POINTS.win, draw: DUEL_POINTS.draw, loss: DUEL_POINTS.loss })}
              </AppText>
            </View>
          ))}
        </View>
        <View accessibilityLabel={t('ladder')} style={styles.ladder}>
          {DIVISIONS.map((step, index) => {
            const here = step.key === division;
            return (
              <View key={step.key} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                <DivisionBadge division={step.key} size={28} />
                <AppText
                  size={10}
                  weight={here ? 'bold' : 'regular'}
                  numberOfLines={1}
                  style={{ color: here ? GOLD : colors.muted }}>
                  {tDivisions(step.key)}
                </AppText>
                <AppText size={10} tone="faint" style={{ fontVariant: ['tabular-nums'] }}>
                  {step.key === 'legend' ? t('top') : String(divisionRange(index).from)}
                </AppText>
              </View>
            );
          })}
        </View>
      </ScrollView>
      {first ? (
        <AppText size={12} tone="faint">
          {t('once')}
        </AppText>
      ) : (
        <Pressable
          accessibilityRole="link"
          onPress={() => {
            onClose();
            openSite('/playbook#duels');
          }}>
          <AppText weight="semibold" size={12} style={{ color: GOLD }}>
            {t('playbook')}
          </AppText>
        </Pressable>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {first && onFind ? <Button label={t('findFirst')} onPress={onFind} style={{ flex: 1 }} /> : null}
        <Button
          label={first ? t('look') : t('gotIt')}
          variant={first && onFind ? 'secondary' : 'primary'}
          onPress={onClose}
          style={first && onFind ? undefined : { flex: 1 }}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  team: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.row,
  },
  teamOn: { borderColor: GOLD },
  step: { gap: 4, padding: 12, borderRadius: radius.md, backgroundColor: colors.row },
  ladder: {
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
});

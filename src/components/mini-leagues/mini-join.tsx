import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { TeamJersey } from '@/components/duels/duel-parts';
import { BottomSheet } from '@/components/sheet';
import { AppText, Button, Section } from '@/components/ui';
import { duelErrorCode } from '@/features/duels/duelsApi';
import {
  useJoinMiniLeagueMutation,
  useLeaveMiniQueueMutation,
  useUpdateMiniEntryMutation,
} from '@/features/mini-leagues/miniLeaguesApi';
import type { MiniEntry, MiniLeaguesOverview, MiniTeam } from '@/shared/features/mini-leagues/types';
import { useOpenSite } from '@/lib/site';
import { colors, radius } from '@/lib/theme';
import { PRIMARY } from './mini-parts';

const ERRORS = ['none', 'team', 'full', 'playing', 'entry'];

/** A label on the left, its value (or control) on the right. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <AppText size={14} tone="muted">
        {label}
      </AppText>
      {children}
    </View>
  );
}

/** A team's colors and name. */
function TeamName({ team }: { team: MiniTeam | null }) {
  if (!team) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <TeamJersey jersey={team.jersey} size={18} />
      <AppText weight="bold" size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
        {team.name}
      </AppText>
    </View>
  );
}

/** The team to play with: a tap picks another (in a sheet) when there's more than one. */
function TeamPick({
  teams,
  value,
  disabled,
  onChange,
}: {
  teams: MiniTeam[];
  value: number | null;
  disabled?: boolean;
  onChange: (teamId: number) => void;
}) {
  const t = useTranslations('MiniLeagues.join');
  const [open, setOpen] = useState(false);
  const current = teams.find((team) => team.id === value) ?? null;
  const pickable = teams.length > 1 && !disabled;

  return (
    <>
      <Pressable
        accessibilityRole={pickable ? 'button' : undefined}
        accessibilityLabel={t('team')}
        disabled={!pickable}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
        <AppText size={14} tone="muted">
          {t('team')}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
          <TeamName team={current} />
          {pickable ? <Ionicons name="chevron-down" size={14} color={colors.faint} /> : null}
        </View>
      </Pressable>
      {open ? (
        <BottomSheet visible onClose={() => setOpen(false)}>
          <AppText weight="bold" size={20}>
            {t('team')}
          </AppText>
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {teams.map((team) => {
              const on = team.id === value;
              return (
                <Pressable
                  key={team.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    setOpen(false);
                    if (!on) onChange(team.id);
                  }}
                  style={[styles.option, on && styles.optionOn]}>
                  <TeamName team={team} />
                  {on ? <Ionicons name="checkmark" size={18} color={PRIMARY} /> : null}
                </Pressable>
              );
            })}
          </View>
        </BottomSheet>
      ) : null}
    </>
  );
}

/** An on/off switch with its label on the left. */
function Toggle({
  label,
  on,
  disabled,
  onChange,
}: {
  label: string;
  on: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <AppText size={14} tone="muted" style={{ flex: 1 }}>
        {label}
      </AppText>
      <Switch
        accessibilityLabel={label}
        value={on}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: PRIMARY }}
      />
    </View>
  );
}

/** One place in line: waiting for the draw, or playing a mini league. */
function EntryRows({
  entry,
  teams,
  say,
  onError,
}: {
  entry: MiniEntry;
  teams: MiniTeam[];
  say: (text: string) => void;
  onError: (error: unknown) => void;
}) {
  const t = useTranslations('MiniLeagues.join');
  const format = useFormatter();
  const [update, { isLoading: saving }] = useUpdateMiniEntryMutation();
  const [leave, { isLoading: leaving }] = useLeaveMiniQueueMutation();
  const waiting = entry.status === 'waiting';
  const leagueId = entry.mini_league_id;

  return (
    <View style={styles.entry}>
      <Row label={t('status')}>
        {waiting || leagueId === null ? (
          <AppText weight="bold" size={14}>
            {t('waiting')}
          </AppText>
        ) : (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/mini-leagues/[id]', params: { id: leagueId } })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <AppText weight="bold" size={14}>
              {t('playing', { number: format.number(leagueId, { maximumFractionDigits: 0 }) })}
            </AppText>
            <Ionicons name="chevron-forward" size={14} color={colors.faint} />
          </Pressable>
        )}
      </Row>
      <TeamPick
        teams={entry.team && !teams.some((team) => team.id === entry.team?.id) ? [entry.team, ...teams] : teams}
        value={entry.team?.id ?? null}
        disabled={!waiting || saving}
        onChange={(teamId) => update({ id: entry.id, teamId }).unwrap().catch(onError)}
      />
      <Toggle
        label={waiting ? t('playAgainAfter') : t('playAgain')}
        on={entry.play_again}
        disabled={saving}
        onChange={(playAgain) =>
          update({ id: entry.id, playAgain })
            .unwrap()
            .then(() => say(playAgain ? t('againOn') : t('againOff')))
            .catch(onError)
        }
      />
      {waiting ? (
        <Pressable
          accessibilityRole="button"
          disabled={leaving}
          onPress={() =>
            leave(entry.id)
              .unwrap()
              .then(() => say(t('left')))
              .catch(onError)
          }
          style={({ pressed }) => [{ paddingVertical: 10 }, (pressed || leaving) && { opacity: 0.6 }]}>
          <AppText weight="semibold" size={13} tone="muted" style={{ textDecorationLine: 'underline' }}>
            {t('leave')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Playing mini leagues (the site's card): each place in line (waiting,
 * or the mini league it plays, with play again on or off), and getting in
 * line while there's a free one: the team, play again, the button, when
 * the draw is.
 */
export function MiniJoin({ data, say }: { data: MiniLeaguesOverview; say: (text: string) => void }) {
  const t = useTranslations('MiniLeagues.join');
  const format = useFormatter();
  const openSite = useOpenSite();
  const [join, { isLoading: joining }] = useJoinMiniLeagueMutation();
  const [teamId, setTeamId] = useState<number | null>(null);
  const [playAgain, setPlayAgain] = useState(true);
  const { entries, teams, slots, season, waiting } = data;
  const draw = season?.next_draw ?? null;
  const free = entries.length < slots;
  const picked = teamId ?? teams[0]?.id ?? null;

  const onError = (error: unknown) => {
    const code = duelErrorCode(error);
    Alert.alert(t(`errors.${code && ERRORS.includes(code) ? code : 'generic'}`));
  };

  return (
    <Section
      title={entries.length === 0 ? t('title') : t('titleIn')}
      meta={slots > 1 ? t('slots', { used: entries.length, slots }) : undefined}>
      {entries.map((entry) => (
        <EntryRows key={entry.id} entry={entry} teams={teams} say={say} onError={onError} />
      ))}

      {teams.length === 0 ? (
        <View style={{ gap: 10 }}>
          <AppText size={14} tone="muted">
            {t('noTeam')}
          </AppText>
          <Button label={t('makeTeam')} onPress={() => openSite('/')} />
        </View>
      ) : free && draw ? (
        <View>
          {entries.length > 0 ? (
            <AppText weight="semibold" size={13} style={{ paddingBottom: 4 }}>
              {t('another')}
            </AppText>
          ) : null}
          <TeamPick teams={teams} value={picked} onChange={setTeamId} />
          <Toggle label={t('playAgainAfter')} on={playAgain} onChange={setPlayAgain} />
          <Button
            label={t('cta')}
            loading={joining}
            disabled={picked === null}
            style={{ marginTop: 8 }}
            onPress={() =>
              picked !== null &&
              join({ teamId: picked, playAgain })
                .unwrap()
                .then(() => say(t('joined')))
                .catch(onError)
            }
          />
        </View>
      ) : null}

      <AppText size={12} tone="faint">
        {draw
          ? t('drawLine', {
              count: waiting,
              n: format.number(waiting, { maximumFractionDigits: 0 }),
              round: draw.after,
            })
          : t('noDraws')}
      </AppText>
      {slots === 1 ? (
        <AppText size={12} tone="faint">
          {t.rich('vip', {
            link: (chunks) => (
              <AppText weight="semibold" size={12} style={{ color: PRIMARY }} onPress={() => openSite('/wallet')}>
                {chunks}
              </AppText>
            ),
          })}
        </AppText>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 46,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  entry: {
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.row,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  optionOn: { borderColor: 'rgba(96,165,250,0.6)' },
});

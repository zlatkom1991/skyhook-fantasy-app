import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { Draggable, type LineupDrag } from '@/components/lineup/drag';
import { AppText, Button } from '@/components/ui';
import type { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import { ART } from '@/shared/art';
import { COACH_TACTIC_IMAGES, COACH_TACTICS } from '@/shared/features/lineup/coach-tactics';
import { pitchTraitEntry, type PitchTraitKey } from '@/shared/features/lineup/pitch-trait-catalog';
import { canRemoveTrait, heldTrait } from '@/shared/features/lineup/trait-swap';
import { listPlayerName, splitPlayerName } from '@/shared/features/players/player-name';
import type { Coach } from '@/shared/features/roster/types';
import { colors, radius } from '@/lib/theme';

type Editor = ReturnType<typeof useLineupEditor>;

export const PICK_ICON = 44;

/**
 * The picks in play this round (captain, the trait cards, Extra Captain's
 * while it's on), as the site's trait rail: each one dragged onto a
 * player, or tapped for what it does and who may hold it. One still to
 * place is ringed; a placed one names its holder. With a coach, his
 * tactic closes the row, tapped to pick one.
 */
export function TraitRail({
  editor,
  drag,
  coach,
  width,
  readOnly,
  onOpen,
  onOpenTactic,
}: {
  editor: Editor;
  drag: LineupDrag;
  // The team's coach, when its game has one (his tactic's tile).
  coach: Coach | undefined;
  width: number;
  readOnly: boolean;
  onOpen: (key: PitchTraitKey) => void;
  onOpenTactic: () => void;
}) {
  const t = useTranslations('TeamLineup');
  const tApp = useTranslations('App.team');
  const withTactic = editor.hasCoach && coach !== undefined;
  // As many to a row as there are, each as big as that leaves room for.
  const count = editor.traits.length + (withTactic ? 1 : 0);
  const icon = Math.min(PICK_ICON, Math.floor(width / count) - 6);
  const tactic = editor.draft.coachTactic ?? null;
  const item = { width: icon + 4 };
  const art = { width: icon, height: icon, borderRadius: icon / 2 };

  return (
    <View style={styles.rail}>
      {editor.traits.map((entry) => {
        const holder = editor.holderOf(entry.key);
        const lifted = editor.draggingTrait === entry.key;
        return (
          <Draggable
            key={entry.key}
            drag={drag}
            payload={{ kind: 'trait', key: entry.key }}
            size={{ width: icon, height: icon }}
            enabled={!readOnly}
            onTap={() => onOpen(entry.key)}>
            <View style={[styles.pick, item, lifted && { opacity: 0.3 }]}>
              <View style={[styles.pickArt, art, !holder && styles.pickOpen]}>
                <Image source={ART[entry.image]} style={styles.pickImage} contentFit="contain" />
              </View>
              <AppText size={9} weight="semibold" numberOfLines={1} style={styles.pickName}>
                {t(entry.nameKey)}
              </AppText>
              <AppText size={9} tone={holder ? 'muted' : 'faint'} numberOfLines={1} style={styles.pickName}>
                {holder ? lastName(holder.player.player.name) : '—'}
              </AppText>
            </View>
          </Draggable>
        );
      })}
      {withTactic ? (
        <Pressable accessibilityRole="button" onPress={onOpenTactic} style={[styles.pick, item]}>
          <View style={[styles.pickArt, art, !tactic && coach && !coach.locked && styles.pickOpen]}>
            <Image
              source={ART[tactic ? COACH_TACTIC_IMAGES[tactic] : COACH_TACTIC_IMAGES.defensive_clinic]}
              style={[styles.pickImage, !tactic && { opacity: 0.35 }]}
              contentFit="contain"
            />
          </View>
          <AppText size={9} weight="semibold" numberOfLines={1} style={styles.pickName}>
            {tApp('tactic')}
          </AppText>
          <AppText size={9} tone={tactic ? 'muted' : 'faint'} numberOfLines={1} style={styles.pickName}>
            {tactic ? t(`coachTactic.names.${tactic}`) : '—'}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The coach's tactic for his club's game: the six, each with its rule and
 * its season forecast, one picked (or none). Once the game is on, it holds.
 */
export function TacticSheet({
  editor,
  coach,
  open,
  readOnly,
  onClose,
}: {
  editor: Editor;
  coach: Coach | undefined;
  open: boolean;
  readOnly: boolean;
  onClose: () => void;
}) {
  const t = useTranslations('TeamLineup.coachTactic');
  const value = editor.draft.coachTactic ?? null;
  const locked = readOnly || Boolean(coach?.locked);
  const club = coach ? (coach.coach_name ? listPlayerName(coach.coach_name) : coach.name) : '';

  return (
    <Sheet visible={open} onClose={onClose}>
      <View style={{ gap: 4 }}>
        <AppText weight="bold" size={18}>
          {t('title')}
        </AppText>
        <AppText tone="muted" size={14}>
          {!coach ? t('noCoach') : locked ? t('locked', { coach: club }) : t('intro', { coach: club })}
        </AppText>
      </View>
      {coach ? (
        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 6 }}>
          {COACH_TACTICS.map((tactic) => {
            const picked = tactic === value;
            const forecast = coach.tactic_forecast?.[tactic];
            return (
              <Pressable
                key={tactic}
                accessibilityRole="button"
                accessibilityState={{ selected: picked, disabled: locked }}
                disabled={locked}
                onPress={() => {
                  editor.setTactic(tactic);
                  onClose();
                }}
                style={[styles.tactic, picked && styles.tacticPicked, locked && !picked && { opacity: 0.5 }]}>
                <Image source={ART[COACH_TACTIC_IMAGES[tactic]]} style={styles.tacticImage} contentFit="contain" />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText weight="semibold" size={14}>
                    {t(`names.${tactic}`)}
                  </AppText>
                  <AppText tone="muted" size={12}>
                    {t(`rules.${tactic}`)}
                  </AppText>
                  {forecast ? (
                    <AppText tone="faint" size={11}>
                      {t('forecast', forecast)}
                    </AppText>
                  ) : null}
                </View>
                {picked ? (
                  <AppText size={12} weight="semibold" style={{ color: '#4ade80' }}>
                    {t('picked')}
                  </AppText>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      {!locked && coach && !coach.tactic_forecast ? (
        <AppText tone="muted" size={12}>
          {t('noForecast')}
        </AppText>
      ) : null}
      {!locked && value !== null ? (
        <Button
          label={t('clear')}
          variant="secondary"
          onPress={() => {
            editor.setTactic(null);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

/** A pick's art alone, as it follows the finger. */
export function PickArt({ pick }: { pick: PitchTraitKey }) {
  const entry = pitchTraitEntry(pick);
  return entry ? (
    <Image source={ART[entry.image]} style={{ width: PICK_ICON + 12, height: PICK_ICON + 12 }} contentFit="contain" />
  ) : null;
}

/**
 * A pick's sheet: what it does, who holds it (and taking it off him), and
 * everyone it may go to now, given outright or traded for the one he holds.
 */
export function TraitSheet({
  editor,
  pick,
  readOnly,
  onClose,
}: {
  editor: Editor;
  pick: PitchTraitKey | null;
  readOnly: boolean;
  onClose: () => void;
}) {
  const t = useTranslations('TeamLineup');
  const tApp = useTranslations('App.team');
  const entry = pick ? editor.traits.find((item) => item.key === pick) : undefined;
  const holder = pick ? editor.holderOf(pick) : null;
  const candidates = pick
    ? editor.draft.slots.flatMap((slot) => {
        const player = editor.playersById.get(slot.playerId);
        const move = editor.traitMove(pick, slot.playerId);
        if (!player || move === null || slot.playerId === holder?.slot.playerId) return [];
        return [{ player, move, theirs: move === 'swap' ? heldTrait(slot) : null }];
      })
    : [];

  return (
    <Sheet visible={Boolean(entry)} onClose={onClose}>
      {entry && pick ? (
        <>
          <Header entry={entry} title={t(entry.nameKey)} text={t(entry.descriptionKey)} />
          <View style={styles.holder}>
            <AppText size={14} tone={holder ? 'default' : 'muted'} style={{ flex: 1 }}>
              {holder
                ? t('assignedToLabel', { name: listPlayerName(holder.player.player.name) })
                : t('traitNotPlaced')}
            </AppText>
            {holder && !readOnly && canRemoveTrait(pick, holder.player) ? (
              <Button
                label={tApp('removePick')}
                variant="secondary"
                onPress={() => editor.removeTrait(pick, holder.slot.playerId)}
                style={styles.smallButton}
              />
            ) : null}
          </View>
          {readOnly ? null : candidates.length === 0 ? (
            <AppText tone="muted" size={14}>
              {t('noEligiblePlayers')}
            </AppText>
          ) : (
            <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 6 }}>
              {candidates.map(({ player, move, theirs }) => (
                <View key={player.player.id} style={styles.candidate}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText weight="semibold" size={14} numberOfLines={1}>
                      {listPlayerName(player.player.name)}
                    </AppText>
                    <AppText tone="muted" size={12} numberOfLines={1}>
                      {player.player.euroleague_team.code}
                    </AppText>
                  </View>
                  <Button
                    label={
                      move === 'swap' && theirs
                        ? tApp('tradePick', { pick: t(pitchTraitEntry(theirs)?.nameKey ?? 'captain') })
                        : tApp('givePick')
                    }
                    variant="secondary"
                    onPress={() => {
                      if (editor.assignTrait(pick, player.player.id)) onClose();
                    }}
                    style={styles.smallButton}
                  />
                </View>
              ))}
            </ScrollView>
          )}
        </>
      ) : null}
    </Sheet>
  );
}

/** A sheet from the bottom over the screen, closed by a tap outside it. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" />
      <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>{children}</View>
    </Modal>
  );
}

/** A sheet's head: the art, the name, what it does. */
export function Header({
  entry,
  title,
  text,
  children,
}: {
  entry: { image: string };
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.head}>
      <Image source={ART[entry.image]} style={styles.headImage} contentFit="contain" />
      <View style={{ flex: 1, gap: 4 }}>
        <AppText weight="bold" size={18}>
          {title}
        </AppText>
        <AppText tone="muted" size={14}>
          {text}
        </AppText>
        {children}
      </View>
    </View>
  );
}

// "VEZENKOV, SASHA" => "Vezenkov", "Golden Crona" => "Crona": the rail
// has room for little more.
function lastName(name: string): string {
  return name.includes(',') ? splitPlayerName(name).lastName : (name.trim().split(/\s+/).pop() ?? name);
}

const styles = StyleSheet.create({
  rail: { flexDirection: 'row', justifyContent: 'space-between' },
  pick: { alignItems: 'center', gap: 1 },
  pickArt: { padding: 2 },
  pickOpen: { borderWidth: 2, borderColor: colors.vip },
  pickImage: { width: '100%', height: '100%' },
  pickName: { maxWidth: PICK_ICON + 8, textAlign: 'center' },
  tactic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.row,
    borderRadius: radius.md,
    padding: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tacticPicked: { borderColor: '#4ade80' },
  tacticImage: { width: 40, height: 40 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: 16,
    gap: 14,
  },
  head: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  headImage: { width: 64, height: 64 },
  holder: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  candidate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.row,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallButton: { minHeight: 36, paddingHorizontal: 12 },
});

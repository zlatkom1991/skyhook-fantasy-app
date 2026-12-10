import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { EmptyCard, PlayerCard, type CardState } from '@/components/lineup/player-card';
import { AppText } from '@/components/ui';
import { CARD, cardHeight, COURT_RATIO, courtSpots } from '@/features/lineup/court-layout';
import type { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import type { Jersey } from '@/features/teams/types';
import { BENCH_SIZE, type SlotTarget } from '@/shared/features/lineup/draft';
import type { Formation } from '@/shared/features/lineup/types';
import { COURTS, DEFAULT_COURT } from '@/shared/courts';
import { colors, radius } from '@/lib/theme';

type Editor = ReturnType<typeof useLineupEditor>;

const FORMATIONS: Formation[] = ['1-2-2', '1-3-1', '2-1-2', '2-2-1', '3-1-1'];

const STARTER_SIZE = CARD;
const STARTER_HEIGHT = cardHeight(CARD.jersey, CARD.nameRow, CARD.strip);

/** The formation chips: a tap rearranges the starters. */
export function FormationPicker({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  return (
    <View style={styles.formations}>
      {FORMATIONS.map((formation) => {
        const active = editor.draft.formation === formation;
        return (
          <Pressable
            key={formation}
            disabled={disabled || active}
            onPress={() => editor.changeFormation(formation)}
            style={[styles.chip, active && styles.chipActive, disabled && !active && { opacity: 0.5 }]}>
            <AppText weight="semibold" size={13} style={active ? { color: colors.background } : undefined}>
              {formation}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The court with the five starters, edge to edge. */
export function LineupCourt({
  editor,
  jersey,
  court,
  width,
  readOnly,
}: {
  editor: Editor;
  jersey: Jersey;
  court: string;
  width: number;
  readOnly: boolean;
}) {
  const t = useTranslations('TeamLineup');
  const artwork = COURTS[court] ?? COURTS[DEFAULT_COURT];
  const spots = courtSpots(editor.draft.formation, width);

  return (
    <View style={{ width, height: width / COURT_RATIO, backgroundColor: artwork.color }}>
      <Image source={artwork.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      {spots.map((spot) => {
        const target: SlotTarget = { type: 'starter', position: spot.position, index: spot.index };
        return (
          <View key={`${spot.position}${spot.index}`} style={{ position: 'absolute', left: spot.left, top: spot.top }}>
            <Spot
              editor={editor}
              target={target}
              jersey={jersey}
              size={STARTER_SIZE}
              height={STARTER_HEIGHT}
              emptyLabel={t(`positions.${spot.position}`)}
              readOnly={readOnly}
            />
          </View>
        );
      })}
    </View>
  );
}

const BENCH_GAP = 6;
const GROUP_GAP = 12;

/** The 6th man, the bench and (in a Draft Classic league) the reserves. */
export function LineupBench({
  editor,
  jersey,
  width,
  readOnly,
}: {
  editor: Editor;
  jersey: Jersey;
  width: number;
  readOnly: boolean;
}) {
  const t = useTranslations('TeamLineup.benchSection');
  const tApp = useTranslations('App.team');
  const cardWidth = Math.floor((width - GROUP_GAP - BENCH_GAP * 3) / 5);
  const size = { width: cardWidth, jersey: 44, nameRow: 18, strip: 26 };
  const height = cardHeight(size.jersey, size.nameRow, size.strip);
  const reserves = editor.draft.slots.filter((slot) => slot.slot === 'reserve');

  const spot = (target: SlotTarget, key: string) => (
    <Spot
      key={key}
      editor={editor}
      target={target}
      jersey={jersey}
      size={size}
      height={height}
      emptyLabel="+"
      readOnly={readOnly}
    />
  );

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.benchRow}>
        <View style={{ gap: 6 }}>
          <AppText tone="muted" size={11} numberOfLines={1} style={{ width: cardWidth }}>
            {tApp('sixthMan')}
          </AppText>
          {spot({ type: 'sixth_man' }, 'sixth')}
        </View>
        <View style={{ gap: 6, flex: 1 }}>
          <AppText tone="muted" size={11} numberOfLines={1}>
            {tApp('bench')}
          </AppText>
          <View style={[styles.benchRow, { gap: BENCH_GAP }]}>
            {Array.from({ length: BENCH_SIZE }, (_, index) => spot({ type: 'bench', index }, `bench${index}`))}
          </View>
        </View>
      </View>
      {reserves.length > 0 ? (
        <View style={{ gap: 6 }}>
          <AppText tone="muted" size={11}>
            {t('reserves')}
          </AppText>
          <View style={[styles.benchRow, { gap: BENCH_GAP, flexWrap: 'wrap' }]}>
            {reserves.map((slot) => spot({ type: 'reserve', index: slot.slotIndex }, `reserve${slot.slotIndex}`))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** One spot: its player's card, or an empty one. */
function Spot({
  editor,
  target,
  jersey,
  size,
  height,
  emptyLabel,
  readOnly,
}: {
  editor: Editor;
  target: SlotTarget;
  jersey: Jersey;
  size: { width: number; jersey: number; nameRow: number; strip: number };
  height: number;
  emptyLabel: string;
  readOnly: boolean;
}) {
  const occupant = editor.occupantOf(target);
  const player = occupant ? editor.playersById.get(occupant.playerId) : undefined;

  let state: CardState = 'idle';
  if (editor.selected !== null) {
    if (occupant?.playerId === editor.selected) state = 'selected';
    else state = editor.canGo(target) ? 'target' : 'dimmed';
  }
  const onPress = () => {
    if (!readOnly) editor.tap(target);
  };

  if (!occupant || !player) {
    return <EmptyCard size={size} height={height} label={emptyLabel} state={state} onPress={onPress} />;
  }
  return (
    <PlayerCard
      player={player}
      jersey={jersey}
      size={size}
      captain={occupant.isCaptain}
      state={state}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  formations: { flexDirection: 'row', gap: 6 },
  chip: {
    flex: 1,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.row,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.foreground },
  benchRow: { flexDirection: 'row', gap: GROUP_GAP },
});

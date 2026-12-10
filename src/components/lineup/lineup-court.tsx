import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { CoachCard, EmptyCard, PlayerCard, type CardState } from '@/components/lineup/player-card';
import { AppText } from '@/components/ui';
import { CARD, cardHeight, COURT_RATIO, courtSpots } from '@/features/lineup/court-layout';
import { Draggable, type LineupDrag } from '@/components/lineup/drag';
import type { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import type { CoachSuit, Jersey } from '@/features/teams/types';
import type { Coach } from '@/shared/features/roster/types';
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
  drag,
  onBuy,
  jersey,
  court,
  width,
  readOnly,
}: {
  editor: Editor;
  drag: LineupDrag;
  // An empty spot tapped: buying a player into it (a Classic team).
  onBuy?: (target: SlotTarget) => void;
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
              drag={drag}
              spotKey={`${spot.position}${spot.index}`}
              onBuy={onBuy}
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

const GAP = 8;
const PANEL_PADDING = 8;

/**
 * A bench card's size, as the site's on a phone: the starters' own, or
 * narrower when three columns (the 6th man, the bench two by two) don't
 * fit across `width`.
 */
export function benchCardSize(width: number) {
  const fits = Math.floor((width - GAP * 2 - PANEL_PADDING * 2) / 3);
  return { ...CARD, width: Math.min(CARD.width, fits) };
}

/**
 * Under the court, as on the site: the 6th man (full points) with the
 * head coach under him, the bench (half points) two by two in its panel,
 * and (in a Draft Classic league) the reserves in theirs.
 */
export function LineupBench({
  editor,
  drag,
  onBuy,
  jersey,
  coach,
  width,
  readOnly,
}: {
  editor: Editor;
  drag: LineupDrag;
  onBuy?: (target: SlotTarget) => void;
  jersey: Jersey;
  // The head coach, when the team's game has one (null: none picked yet);
  // a tap opens him.
  coach?: { coach: Coach; suit?: CoachSuit | null; onPress: () => void };
  width: number;
  readOnly: boolean;
}) {
  const t = useTranslations('TeamLineup.benchSection');
  const size = benchCardSize(width);
  const height = cardHeight(size.jersey, size.nameRow, size.strip);
  const reserves = editor.draft.slots.filter((slot) => slot.slot === 'reserve');
  const pair = { width: size.width * 2 + GAP };

  const spot = (target: SlotTarget, key: string) => (
    <Spot
      key={key}
      editor={editor}
      drag={drag}
      spotKey={key}
      onBuy={onBuy}
      target={target}
      jersey={jersey}
      size={size}
      height={height}
      emptyLabel="+"
      readOnly={readOnly}
    />
  );

  return (
    <View style={styles.bench}>
      <View style={[styles.column, { width: size.width }]}>
        <GroupLabel>{t('sixthMan')}</GroupLabel>
        {spot({ type: 'sixth_man' }, 'sixth')}
        {coach ? (
          <Pressable
            accessibilityRole="button"
            disabled={editor.dragging !== null || editor.draggingTrait !== null}
            onPress={coach.onPress}
            style={{ marginTop: 4 }}>
            {coach.coach ? (
              <CoachCard coach={coach.coach} jersey={jersey} suit={coach.suit} size={size} />
            ) : (
              <EmptyCard size={size} height={height} label="+" state="idle" />
            )}
          </Pressable>
        ) : null}
      </View>
      <View style={[styles.column, styles.panel]}>
        <GroupLabel>{t('bench')}</GroupLabel>
        <View style={[styles.grid, pair]}>
          {Array.from({ length: BENCH_SIZE }, (_, index) => spot({ type: 'bench', index }, `bench${index}`))}
        </View>
      </View>
      {reserves.length > 0 ? (
        <View style={[styles.column, styles.panel, styles.reserves]}>
          <GroupLabel>{t('reserves')}</GroupLabel>
          <View style={[styles.grid, pair]}>
            {reserves.map((slot) => spot({ type: 'reserve', index: slot.slotIndex }, `reserve${slot.slotIndex}`))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function GroupLabel({ children }: { children: string }) {
  return (
    <AppText weight="semibold" size={11} tone="muted" style={styles.groupLabel}>
      {children}
    </AppText>
  );
}

/**
 * One spot: its player's card (held and dragged to move him, tapped for
 * his actions), or an empty one. While a player is dragged, the spots he
 * may go to light up, the one under the finger the most.
 */
function Spot({
  editor,
  drag,
  spotKey,
  onBuy,
  target,
  jersey,
  size,
  height,
  emptyLabel,
  readOnly,
}: {
  editor: Editor;
  drag: LineupDrag;
  spotKey: string;
  onBuy?: (target: SlotTarget) => void;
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
  if (editor.draggingTrait !== null) {
    // A pick goes to a player who may take it (or trade his own for it).
    const fits = occupant !== undefined && editor.traitMove(editor.draggingTrait, occupant.playerId) !== null;
    state = !fits ? 'dimmed' : drag.hovered === spotKey ? 'hovered' : 'target';
  } else if (editor.dragging !== null) {
    if (occupant?.playerId === editor.dragging) state = 'lifted';
    else if (!editor.canGo(target)) state = 'dimmed';
    else state = drag.hovered === spotKey ? 'hovered' : 'target';
  } else if (occupant && occupant.playerId === editor.focused) {
    state = 'selected';
  }

  return (
    // Measured when a card lifts, to know which spot is under the finger.
    <View ref={drag.register(spotKey, target)} collapsable={false}>
      {!occupant || !player ? (
        <Pressable
          accessibilityRole="button"
          disabled={!onBuy || readOnly || editor.dragging !== null}
          onPress={() => onBuy?.(target)}>
          <EmptyCard size={size} height={height} label={emptyLabel} state={state} />
        </Pressable>
      ) : (
        <Draggable
          drag={drag}
          payload={{ kind: 'player', id: player.player.id }}
          size={{ width: size.width, height }}
          enabled={!readOnly}
          onTap={() => editor.setFocused(editor.focused === player.player.id ? null : player.player.id)}>
          <PlayerCard player={player} jersey={jersey} size={size} slot={occupant} state={state} />
        </Draggable>
      )}
    </View>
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
  bench: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', gap: GAP },
  column: { alignItems: 'center', gap: GAP },
  panel: { borderRadius: radius.md, backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: PANEL_PADDING },
  reserves: { backgroundColor: 'transparent', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255, 255, 255, 0.15)' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  groupLabel: { textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 },
});

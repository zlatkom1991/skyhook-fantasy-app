import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import type { SlotTarget } from '@/shared/features/lineup/draft';
import type { PitchTraitKey } from '@/shared/features/lineup/pitch-trait-catalog';

type Editor = ReturnType<typeof useLineupEditor>;

/** A mounted view, to measure. */
export type ViewHandle = ComponentRef<typeof View>;

/** What's being dragged: a player to another spot, or a pick onto a player. */
export type DragPayload = { kind: 'player'; id: number } | { kind: 'trait'; key: PitchTraitKey };

type Rect = { key: string; target: SlotTarget; x: number; y: number; width: number; height: number };

// How long a finger rests on a card before it lifts: shorter would fight
// the page's scrolling.
const LIFT_AFTER_MS = 220;

/**
 * Dragging players between spots, and picks onto players: each spot
 * registers its view, they're measured when a card lifts, and the spot
 * under the finger when it's let go is where the player (or the pick)
 * goes. The lifted card follows the finger in a
 * layer over the whole editor (`DragLayer`), above the court and the bench.
 */
export function useLineupDrag(editor: Editor, root: RefObject<ViewHandle | null>) {
  const views = useRef(new Map<string, { target: SlotTarget; view: ViewHandle | null }>());
  const rects = useRef<Rect[]>([]);
  const [hovered, setHovered] = useState<string | null>(null);
  const hoveredRef = useRef<string | null>(null);
  // The finger, in the editor's own coordinates, and the lifted card's size.
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const origin = useRef({ x: 0, y: 0 });
  const [card, setCard] = useState({ width: 0, height: 0 });
  const payload = useRef<DragPayload | null>(null);

  const register = useCallback(
    (key: string, target: SlotTarget) => (view: ViewHandle | null) => {
      if (view) views.current.set(key, { target, view });
      else views.current.delete(key);
    },
    [],
  );

  const hit = (absoluteX: number, absoluteY: number) =>
    rects.current.find(
      (rect) =>
        absoluteX >= rect.x &&
        absoluteX <= rect.x + rect.width &&
        absoluteY >= rect.y &&
        absoluteY <= rect.y + rect.height,
    ) ?? null;

  const follow = (absoluteX: number, absoluteY: number) => {
    x.value = absoluteX - origin.current.x;
    y.value = absoluteY - origin.current.y;
  };

  const start = (lifted: DragPayload, size: { width: number; height: number }, absoluteX: number, absoluteY: number) => {
    // Spots are measured once, as the page can't scroll during a drag.
    rects.current = [];
    views.current.forEach(({ target, view }, key) =>
      view?.measureInWindow((rx, ry, width, height) => rects.current.push({ key, target, x: rx, y: ry, width, height })),
    );
    root.current?.measureInWindow((rx, ry) => {
      origin.current = { x: rx, y: ry };
      follow(absoluteX, absoluteY);
    });
    setCard(size);
    payload.current = lifted;
    if (lifted.kind === 'player') editor.startDrag(lifted.id);
    else editor.startTraitDrag(lifted.key);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const move = (absoluteX: number, absoluteY: number) => {
    follow(absoluteX, absoluteY);
    const key = hit(absoluteX, absoluteY)?.key ?? null;
    if (key !== hoveredRef.current) {
      hoveredRef.current = key;
      setHovered(key);
      if (key) Haptics.selectionAsync();
    }
  };

  const end = (absoluteX: number, absoluteY: number) => {
    const target = hit(absoluteX, absoluteY)?.target ?? null;
    if (payload.current?.kind === 'trait') {
      editor.dropTrait(target ? (editor.occupantOf(target)?.playerId ?? null) : null);
    } else {
      editor.drop(target);
    }
    payload.current = null;
    hoveredRef.current = null;
    setHovered(null);
  };

  const cancel = () => {
    editor.cancelDrag();
    editor.cancelTraitDrag();
    payload.current = null;
    hoveredRef.current = null;
    setHovered(null);
  };

  return { register, hovered, x, y, card, start, move, end, cancel };
}

export type LineupDrag = ReturnType<typeof useLineupDrag>;

/**
 * A card (or a pick's icon) that lifts after a short press and follows the
 * finger; a quick tap opens its actions instead.
 */
export function Draggable({
  drag,
  payload,
  size,
  enabled,
  onTap,
  children,
}: {
  drag: LineupDrag;
  payload: DragPayload;
  size: { width: number; height: number };
  enabled: boolean;
  onTap: () => void;
  children: ReactNode;
}) {
  const pan = usePanGesture({
    enabled,
    runOnJS: true,
    activateAfterLongPress: LIFT_AFTER_MS,
    onActivate: (event) => drag.start(payload, size, event.absoluteX, event.absoluteY),
    onUpdate: (event) => drag.move(event.absoluteX, event.absoluteY),
    onDeactivate: (event) => (event.canceled ? drag.cancel() : drag.end(event.absoluteX, event.absoluteY)),
  });
  const tap = useTapGesture({ enabled, runOnJS: true, onActivate: onTap });
  const gesture = useCompetingGestures(pan, tap);

  return (
    <GestureDetector gesture={gesture}>
      <View>{children}</View>
    </GestureDetector>
  );
}

/** The lifted card, over everything, its middle under the finger. */
export function DragLayer({ drag, children }: { drag: LineupDrag; children: ReactNode }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Lifted x={drag.x} y={drag.y} card={drag.card}>
        {children}
      </Lifted>
    </View>
  );
}

function Lifted({
  x,
  y,
  card,
  children,
}: {
  x: SharedValue<number>;
  y: SharedValue<number>;
  card: { width: number; height: number };
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - card.width / 2 },
      // A little above the finger, so the card stays in sight.
      { translateY: y.value - card.height * 0.8 },
      { scale: 1.08 },
    ],
  }));
  return <Animated.View style={[styles.lifted, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  lifted: {
    position: 'absolute',
    left: 0,
    top: 0,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
});

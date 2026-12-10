import { useEffect, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { colors, radius } from '@/lib/theme';

// How far (or how fast) a sheet is pulled down before it lets go and closes.
const CLOSE_DISTANCE = 100;
const CLOSE_VELOCITY = 800;

/** The bar on top of a sheet that says it can be pulled down to close (as the site's phone sheets). */
export function Grabber() {
  return (
    <View style={styles.grabberArea}>
      <View style={styles.grabber} />
    </View>
  );
}

/**
 * A sheet from the bottom over the screen: pulled down by its top (or a
 * tap outside it) it closes.
 */
export function BottomSheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const offset = useSharedValue(0);

  // Every opening starts where it rests.
  useEffect(() => {
    if (visible) offset.set(0);
  }, [visible, offset]);

  const pull = usePanGesture({
    onUpdate: (event) => {
      'worklet';
      offset.set(Math.max(0, event.translationY));
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.translationY > CLOSE_DISTANCE || event.velocityY > CLOSE_VELOCITY) {
        offset.set(withTiming(800, { duration: 180 }, () => scheduleOnRN(onClose)));
      } else {
        offset.set(withSpring(0, { damping: 20, stiffness: 220 }));
      }
    },
  });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" />
        <Animated.View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }, slide]}>
          <GestureDetector gesture={pull}>
            <View>
              <Grabber />
            </View>
          </GestureDetector>
          <View style={{ gap: 14 }}>{children}</View>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: 16,
  },
  grabberArea: { alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.3)' },
});

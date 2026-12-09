import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radius } from '@/lib/theme';

type Tone = 'default' | 'muted' | 'faint';

export function AppText({
  style,
  tone = 'default',
  weight = 'regular',
  size = 15,
  ...props
}: TextProps & { tone?: Tone; weight?: keyof typeof fonts; size?: number }) {
  return (
    <Text
      {...props}
      style={[
        {
          color: tone === 'default' ? colors.foreground : tone === 'muted' ? colors.muted : colors.faint,
          fontFamily: fonts[weight],
          fontSize: size,
        },
        style,
      ]}
    />
  );
}

/** A section box, like the site's home sections: a title, a quiet line, the body. */
export function Section({
  title,
  meta,
  children,
  style,
}: {
  title?: string;
  meta?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      {title ? (
        <View style={styles.sectionHead}>
          <AppText weight="semibold" size={17}>
            {title}
          </AppText>
          {meta ? (
            <AppText tone="muted" size={13}>
              {meta}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  icon,
  style,
  textStyle,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonSecondary,
        (pressed || disabled) && { opacity: 0.7 },
        style,
      ]}>
      {/* The same children while it loads (the spinner takes the icon's
          place): the button's tree doesn't change shape mid-press. */}
      {loading ? <ActivityIndicator color={primary ? colors.background : colors.foreground} /> : icon}
      <AppText
        weight="semibold"
        style={[
          { color: primary ? colors.background : variant === 'danger' ? colors.destructive : colors.foreground },
          textStyle,
        ]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  buttonPrimary: { backgroundColor: colors.foreground },
  buttonSecondary: { backgroundColor: colors.row, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});

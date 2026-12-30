import { Pressable, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';
import { radii, spacing, font } from '../theme';

type Variant = 'primary' | 'outline' | 'light' | 'inverseOutline' | 'success';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  success?: boolean;
  successLabel?: string;
};

export const Button = ({
  label,
  onPress,
  variant = 'primary',
  icon = 'arrow-forward',
  disabled,
  style,
  success = false,
  successLabel = 'Success',
}: Props) => {
  const { colors } = useTheme();
  const resolved: Variant = success ? 'success' : variant;

  const background =
    resolved === 'primary'
      ? colors.primary
      : resolved === 'success'
        ? colors.success
        : resolved === 'light'
          ? colors.surface
          : 'transparent';
  const border =
    resolved === 'outline'
      ? colors.primaryText
      : resolved === 'light'
        ? colors.border
        : resolved === 'inverseOutline'
          ? colors.onPrimary
          : undefined;
  const foreground =
    resolved === 'primary' || resolved === 'inverseOutline'
      ? colors.onPrimary
      : resolved === 'success'
        ? colors.onSuccess
        : resolved === 'outline'
          ? colors.primaryText
          : resolved === 'light'
            ? colors.primaryText
            : colors.onPrimary;
  const pressedBackground =
    resolved === 'primary'
      ? colors.primaryPressed
      : resolved === 'outline'
        ? colors.primarySoft
        : resolved === 'light'
          ? colors.fill
          : resolved === 'success'
            ? colors.success
            : 'transparent';

  const displayLabel = success ? successLabel : label;
  const displayIcon = success ? 'checkmark' : icon;
  const inactive = disabled || success;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={displayLabel}
      accessibilityState={{ disabled: inactive }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: background,
          borderColor: border ?? 'transparent',
          borderWidth: border ? 1 : 0,
        },
        inactive && styles.disabled,
        pressed && !inactive && { backgroundColor: pressedBackground, transform: [{ scale: 0.985 }] },
        pressed && !inactive && resolved !== 'primary' && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.label, { color: foreground }]}>{displayLabel}</Text>
      {displayIcon ? <Icon name={displayIcon} size={18} color={foreground} /> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 13,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
  },
  disabled: { opacity: 0.58 },
  pressed: { opacity: 0.9 },
  label: { fontSize: font.size.md, fontFamily: font.sansBold, letterSpacing: -0.2 },
});

import { View, Text, StyleSheet } from 'react-native';
import { useToast } from '../store/toast';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';

export const ToastHost = () => {
  const message = useToast((s) => s.message);
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <View style={styles.wrap} pointerEvents="none" accessibilityLiveRegion="polite">
      <View
        style={[
          styles.pill,
          { backgroundColor: colors.inverseSurface, shadowColor: colors.shadow },
        ]}
      >
        <Icon name="checkmark-circle" color={colors.onInverse} size={18} />
        <Text style={[styles.text, { color: colors.onInverse }]}>{message}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 100, alignItems: 'center', paddingHorizontal: spacing.lg },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  text: { fontFamily: font.sansSemi, fontSize: font.size.sm, flexShrink: 1 },
});

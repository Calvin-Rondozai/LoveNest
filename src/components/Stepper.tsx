import { Fragment } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';
import { font, spacing } from '../theme';

const STEPS = ['Cart', 'Delivery', 'Confirm', 'Payment'];

export const Stepper = ({ current }: { current: number }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={`Step ${current} of ${STEPS.length}`}>
      <View style={styles.dotsRow}>
        {STEPS.map((label, i) => {
          const step = i + 1;
          const done = step < current;
          const active = step === current;
          const highlighted = done || active;
          return (
            <Fragment key={label}>
              <View
                style={[
                  styles.dot,
                  {
                    borderColor: highlighted ? colors.primary : colors.border,
                    backgroundColor: highlighted ? colors.primary : colors.surface,
                  },
                ]}
              >
                {done ? (
                  <Icon name="checkmark" size={14} color={colors.onPrimary} />
                ) : (
                  <Text style={[styles.dotLabel, { color: active ? colors.onPrimary : colors.textMuted }]}>{step}</Text>
                )}
              </View>
              {step < STEPS.length && (
                <View style={[styles.line, { backgroundColor: done ? colors.primary : colors.border }]} />
              )}
            </Fragment>
          );
        })}
      </View>
      <View style={styles.labelsRow}>
        {STEPS.map((label, i) => {
          const active = i + 1 === current;
          return (
            <Text
              key={label}
              style={[
                styles.label,
                { color: active ? colors.primaryText : colors.textMuted },
                active && styles.labelActive,
              ]}
            >
              {label}
            </Text>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.md, marginBottom: spacing.md },
  dotsRow: { flexDirection: 'row', alignItems: 'center' },
  dot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotLabel: { fontSize: font.size.xs, fontFamily: font.sansBold },
  line: { flex: 1, height: 2, marginHorizontal: 4 },
  labelsRow: { flexDirection: 'row', marginTop: spacing.xs },
  label: { flex: 1, fontSize: 10, fontFamily: font.sansMedium, textAlign: 'center' },
  labelActive: { fontFamily: font.sansSemi },
});

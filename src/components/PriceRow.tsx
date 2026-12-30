import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { font, spacing } from '../theme';

export const PriceRow = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.textMuted }, bold && styles.boldLabel]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }, bold && [styles.bold, { color: colors.primaryText }]]}>
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  label: { fontSize: font.size.sm, fontFamily: font.sans },
  value: { fontSize: font.size.sm, fontFamily: font.sansSemi },
  boldLabel: { fontSize: font.size.md, fontFamily: font.sansSemi },
  bold: { fontSize: font.size.lg, fontFamily: font.sansBold },
});

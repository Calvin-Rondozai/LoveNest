import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';
import { font, radii } from '../theme';

type Props = { quantity: number; onIncrement: () => void; onDecrement: () => void };

export const QuantityControl = ({ quantity, onIncrement, onDecrement }: Props) => {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onDecrement}
        style={({ pressed }) => [
          styles.btn,
          { borderColor: colors.borderStrong, backgroundColor: pressed ? colors.fill : colors.surface },
        ]}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
      >
        <Icon name="remove" size={16} color={colors.primaryText} />
      </Pressable>
      <Text style={[styles.value, { color: colors.text }]} accessibilityLabel={`Quantity ${quantity}`}>
        {quantity}
      </Text>
      <Pressable
        onPress={onIncrement}
        style={({ pressed }) => [
          styles.btn,
          { borderColor: colors.borderStrong, backgroundColor: pressed ? colors.fill : colors.surface },
        ]}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
      >
        <Icon name="add" size={16} color={colors.primaryText} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontSize: font.size.md, fontFamily: font.sansBold, minWidth: 20, textAlign: 'center' },
});

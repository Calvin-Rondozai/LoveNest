import { Pressable, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Category } from '../data/catalog';
import { useTheme } from '../context/ThemeContext';
import { font, radii } from '../theme';

type Props = { category: Category; selected?: boolean; onPress: () => void; style?: StyleProp<ViewStyle> };

export const CategoryTile = ({ category, selected, onPress, style }: Props) => {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={category.name}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[styles.label, { color: selected ? colors.onPrimary : colors.text }]}
        numberOfLines={1}
      >
        {category.name}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    minHeight: 40,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.78, transform: [{ scale: 0.98 }] },
  label: { fontSize: 13, fontFamily: font.sansSemi },
});

import { RefObject } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';

type Props = {
  value: string;
  onChangeText: (v: string) => void;
  /** Fired by the keyboard's search key or tapping the magnifier. */
  onSubmit?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  inputRef?: RefObject<TextInput | null>;
  /** Fully rounded pill shape. */
  pill?: boolean;
  /** Show the leading magnifier button. */
  showIcon?: boolean;
};

export const SearchBar = ({
  value,
  onChangeText,
  onSubmit,
  placeholder = 'Search for gifts, occasions...',
  autoFocus,
  inputRef,
  pill = false,
  showIcon = true,
}: Props) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.wrap, pill && styles.pill, { backgroundColor: colors.fill, borderColor: colors.border }]}>
      {showIcon ? (
        <Pressable
          onPress={onSubmit}
          hitSlop={10}
          disabled={!onSubmit}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Icon name="search" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
      <TextInput
        ref={inputRef}
        autoFocus={autoFocus}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        returnKeyType="search"
        autoCorrect={false}
        maxLength={60}
        selectionColor={colors.primary}
        accessibilityLabel="Search gifts and occasions"
        style={[styles.input, { color: colors.text }]}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Icon name="close-circle" size={18} color={colors.textTertiary} />
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    height: 46,
  },
  pill: {
    borderRadius: radii.pill,
    height: 48,
    paddingHorizontal: 18,
  },
  input: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 15,
    fontFamily: font.sans,
  },
});

import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, TextInputProps } from 'react-native';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';

type Props = {
  label: string;
  value: string;
  onChangeText?: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'phone-pad' | 'email-address';
  multiline?: boolean;
  error?: string | null;
  icon?: string;
  secure?: boolean;
  editable?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
  maxLength?: number;
  onBlur?: () => void;
};

export const FormField = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline,
  error,
  icon,
  secure,
  editable = true,
  autoCapitalize,
  autoComplete,
  maxLength,
  onBlur,
}: Props) => {
  const { colors } = useTheme();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused && editable ? colors.primaryText : colors.border;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: error ? colors.danger : colors.textMuted }]}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          keyboardType={keyboardType}
          multiline={multiline}
          editable={editable}
          secureTextEntry={secure && hidden}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          maxLength={maxLength}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          autoCorrect={secure || keyboardType === 'email-address' ? false : undefined}
          accessibilityLabel={label}
          selectionColor={colors.primary}
          style={[
            styles.input,
            {
              borderColor,
              color: editable ? colors.text : colors.textMuted,
              backgroundColor: editable ? colors.surface : colors.surfaceAlt,
            },
            multiline && styles.multiline,
            icon && styles.withIcon,
            secure && styles.withToggle,
          ]}
        />
        {icon ? (
          <View style={styles.leadingIcon} pointerEvents="none">
            <Icon name={icon} size={18} color={focused ? colors.primaryText : colors.textMuted} />
          </View>
        ) : null}
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
            style={styles.toggle}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={19} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: { fontSize: font.size.xs, fontFamily: font.sansSemi, marginBottom: 6 },
  inputWrap: { justifyContent: 'center' },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    fontSize: 15,
    fontFamily: font.sans,
  },
  multiline: { minHeight: 84, borderRadius: radii.md, textAlignVertical: 'top' },
  withIcon: { paddingLeft: 44 },
  withToggle: { paddingRight: 48 },
  leadingIcon: { position: 'absolute', left: 16 },
  toggle: { position: 'absolute', right: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  error: { fontSize: font.size.xs, fontFamily: font.sansMedium, marginTop: spacing.xs, lineHeight: 17 },
});

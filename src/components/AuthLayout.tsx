import { ReactNode } from 'react';
import { View, Text, Image, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { KeyboardSafe } from './KeyboardSafe';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';

type Props = {
  title: string;
  subtitle?: ReactNode;
  showBack?: boolean;
  /** Large logo header for the entry screens; compact icon badge for recovery steps. */
  headerIcon?: string;
  children: ReactNode;
  /** Optional footer content (e.g., "Don't have an account? Create one") */
  footerContent?: ReactNode;
  /** Legal links content positioned at the very bottom of the screen */
  legalContent?: ReactNode;
};

export const AuthLayout = ({ title, subtitle, showBack, headerIcon, children, footerContent, legalContent }: Props) => {
  const navigation = useNavigation();
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <KeyboardSafe>
        <View style={styles.container}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
            <View style={styles.inner}>
              {showBack ? (
                <Pressable
                  onPress={() => navigation.goBack()}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  style={({ pressed }) => [
                    styles.back,
                    {
                      backgroundColor: pressed ? colors.fill : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Icon name="chevron-back" color={colors.text} size={22} />
                </Pressable>
              ) : null}

              {headerIcon ? (
                <View style={[styles.iconBadge, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
                  <Icon name={headerIcon} color={colors.primaryText} size={30} />
                </View>
              ) : (
                <View style={styles.brand}>
                  <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="LoveNest" />
                  <Text style={[styles.brandName, { color: colors.text }]}>
                    Love<Text style={{ color: colors.primaryText }}>Nest</Text>
                  </Text>
                  <Text style={[styles.brandScript, { color: colors.primaryText }]}>Gifts for Every Moment</Text>
                </View>
              )}

              <Text style={[styles.title, { color: colors.text }, !subtitle && styles.titleSpaced]}>{title}</Text>
              {subtitle ? <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text> : null}

              {children}

              {footerContent && <View style={styles.footerSpacer}>{footerContent}</View>}
            </View>
          </ScrollView>

          {legalContent && (
            <View style={[styles.legalContainer, { borderTopColor: colors.border }]}>
              <View style={styles.legalInner}>{legalContent}</View>
            </View>
          )}
        </View>
      </KeyboardSafe>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  inner: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  back: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brand: { alignItems: 'center', marginTop: spacing.lg, marginBottom: spacing.xl },
  logo: { width: 76, height: 76, borderRadius: radii.lg, marginBottom: spacing.sm },
  brandName: { fontSize: font.size.xl, fontFamily: font.sansBold, letterSpacing: -0.4 },
  brandScript: { fontFamily: font.script, fontSize: font.size.md, marginTop: -2 },
  iconBadge: {
    width: 68,
    height: 68,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  title: { fontSize: font.size.xl, fontFamily: font.sansBold, textAlign: 'center', letterSpacing: -0.4 },
  titleSpaced: { marginBottom: spacing.lg },
  subtitle: {
    fontSize: font.size.sm,
    fontFamily: font.sans,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
    lineHeight: 21,
  },
  footerSpacer: { paddingBottom: spacing.xl },
  legalContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  legalInner: { width: '100%', maxWidth: 480, alignSelf: 'center' },
});

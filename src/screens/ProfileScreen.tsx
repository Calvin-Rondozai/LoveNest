import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../store/auth';
import { openWhatsApp } from '../utils/whatsapp';
import { LegalDocId } from '../legal/content';
import { font, radii, spacing } from '../theme';
import { RootStackParamList } from '../navigation/types';

const MAX_WIDTH = 640;

const LEGAL_LINKS: { doc: LegalDocId; label: string; icon: string }[] = [
  { doc: 'privacy', label: 'Privacy Policy', icon: 'shield-checkmark-outline' },
  { doc: 'terms', label: 'Terms of Use', icon: 'document-text-outline' },
  { doc: 'refunds', label: 'Returns & Refunds', icon: 'refresh-outline' },
];

export const ProfileScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors, mode, setMode } = useTheme();
  const user = useAuth((s) => s.user);
  const signOut = useAuth((s) => s.signOut);

  const contactSupport = () => openWhatsApp('Hi LoveNest, I need some help with my account.');

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, { color: colors.text }]}>Profile</Text>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <Icon name="person" color={colors.primary} size={28} />
          </View>
          <Text style={[styles.guest, { color: colors.text }]}>{user?.name ?? 'Guest'}</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>{user?.email}</Text>
          {user?.phone ? <Text style={[styles.hint, { color: colors.textMuted }]}>{user.phone}</Text> : null}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Account</Text>
        <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Row icon="person-outline" label="Edit My Details" onPress={() => navigation.navigate('EditProfile')} />
          <Row icon="key-outline" label="Change Password" last onPress={() => navigation.navigate('ChangePassword')} />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Appearance</Text>
        <View style={[styles.toggleRow, { backgroundColor: colors.fill, borderColor: colors.border }]}>
          {(['light', 'dark'] as const).map((option) => {
            const selected = mode === option;
            return (
              <Pressable
                key={option}
                onPress={() => setMode(option)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.toggleOption,
                  selected && { backgroundColor: colors.primary },
                  pressed && !selected && { opacity: 0.7 },
                ]}
              >
                <Icon
                  name={option === 'light' ? 'sunny-outline' : 'moon-outline'}
                  size={16}
                  color={selected ? colors.onPrimary : colors.primary}
                />
                <Text
                  style={[styles.toggleLabel, { color: selected ? colors.onPrimary : colors.textMuted }]}
                >
                  {option === 'light' ? 'Light' : 'Dark'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Legal & Account</Text>
        <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {LEGAL_LINKS.map((link) => (
            <Row
              key={link.doc}
              icon={link.icon}
              label={link.label}
              onPress={() => navigation.navigate('Legal', { doc: link.doc })}
            />
          ))}
          <Row
            icon="logo-whatsapp"
            label="Contact Support"
            iconColor={colors.whatsapp}
            onPress={contactSupport}
          />
          <Row
            icon="trash-outline"
            label="Delete Account"
            redText
            last
            onPress={() => navigation.navigate('DeleteAccount')}
          />
        </View>

        <Pressable
          onPress={signOut}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Log out"
          style={({ pressed }) => [styles.logout, pressed && { opacity: 0.6 }]}
        >
          <Icon name="log-out-outline" size={18} color={colors.primary} />
          <Text style={[styles.logoutText, { color: colors.primary }]}>Log Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
};

type RowProps = {
  icon: string;
  label: string;
  onPress: () => void;
  redText?: boolean;
  iconColor?: string;
  last?: boolean;
};

const Row = ({ icon, label, onPress, redText, iconColor, last }: RowProps) => {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
        pressed && { backgroundColor: colors.fill },
      ]}
    >
      <Icon name={icon} size={18} color={iconColor ?? colors.primary} />
      <Text style={[styles.rowLabel, { color: redText ? colors.primary : colors.text }]}>{label}</Text>
      <Icon name="chevron-forward" size={16} color={colors.primary} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl + 100 },
  title: {
    fontSize: font.size.xl,
    fontFamily: font.sansBold,
    letterSpacing: -0.4,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  guest: { fontSize: font.size.lg, fontFamily: font.sansBold },
  hint: { fontSize: font.size.xs, fontFamily: font.sans, textAlign: 'center', marginTop: spacing.xs },
  sectionTitle: {
    fontSize: font.size.xs,
    fontFamily: font.sansSemi,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  toggleRow: {
    flexDirection: 'row',
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 4,
    marginBottom: spacing.xl,
  },
  toggleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  toggleLabel: { fontSize: font.size.sm, fontFamily: font.sansSemi },
  list: { borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth, marginBottom: spacing.xl, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    minHeight: 52,
  },
  rowLabel: { flex: 1, fontSize: font.size.sm, fontFamily: font.sansMedium },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    alignSelf: 'center',
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  logoutText: { fontSize: font.size.md, fontFamily: font.sansBold },
});

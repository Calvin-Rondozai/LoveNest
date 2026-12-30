import { useEffect } from 'react';
import { View, Text, Pressable, FlatList, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { useNotifications, AppNotification } from '../store/notifications';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';
import { RootStackParamList } from '../navigation/types';

const MAX_WIDTH = 640;

const timeAgo = (iso: string) => {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
};

export const NotificationsScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const items = useNotifications((s) => s.items);
  const markRead = useNotifications((s) => s.markRead);
  const markAllRead = useNotifications((s) => s.markAllRead);
  const remove = useNotifications((s) => s.remove);
  const clearAll = useNotifications((s) => s.clearAll);
  const hasUnread = items.some((n) => !n.read);

  // Leaving the screen counts as having seen everything, so the bell badge clears.
  useEffect(() => navigation.addListener('beforeRemove', () => markAllRead()), [navigation, markAllRead]);

  const open = (n: AppNotification) => {
    markRead(n.id);
    if (n.productId) {
      navigation.navigate('ProductDetail', { productId: n.productId });
      return;
    }
    if (n.target === 'orders') navigation.navigate('Tabs', { screen: 'Orders' });
    if (n.target === 'market')
      navigation.navigate('Tabs', { screen: 'Categories', params: { categoryId: 'all', query: '', ts: Date.now() } });
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={styles.inner}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.backButton}
          >
            <Icon name="chevron-back" color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>Notifications</Text>
          {items.length ? (
            <Pressable
              onPress={hasUnread ? markAllRead : clearAll}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={[styles.action, { color: colors.primaryText }]}>
                {hasUnread ? 'Mark all read' : 'Clear all'}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.actionSpacer} />
          )}
        </View>

        <FlatList
          data={items}
          keyExtractor={(n) => n.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => open(item)}
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: item.read ? colors.border : colors.primarySoft,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
                <Icon name={item.icon} size={20} color={colors.primaryText} />
              </View>
              <View style={styles.textCol}>
                <View style={styles.titleRow}>
                  <Text
                    style={[styles.itemTitle, { color: colors.text }, !item.read && styles.itemTitleUnread]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  {!item.read && <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />}
                </View>
                <Text style={[styles.body, { color: colors.textMuted }]}>{item.body}</Text>
                <Text style={[styles.time, { color: colors.textMuted }]}>{timeAgo(item.createdAt)}</Text>
              </View>
              <Pressable
                onPress={() => remove(item.id)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove notification: ${item.title}`}
                style={({ pressed }) => [styles.remove, pressed && { opacity: 0.6 }]}
              >
                <Icon name="close" size={16} color={colors.textTertiary} />
              </Pressable>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
                <Icon name="notifications-off-outline" size={30} color={colors.textTertiary} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No notifications yet</Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Order updates and new gifts will show up here.
              </Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inner: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  title: { flex: 1, fontSize: font.size.lg, fontFamily: font.sansBold, letterSpacing: -0.3 },
  action: { fontSize: font.size.xs, fontFamily: font.sansSemi },
  actionSpacer: { width: 1 },
  list: { padding: spacing.md, gap: spacing.sm, flexGrow: 1 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  iconWrap: { width: 40, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  textCol: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  itemTitle: { flexShrink: 1, fontSize: font.size.sm, fontFamily: font.sansSemi },
  itemTitleUnread: { fontFamily: font.sansBold },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  body: { fontSize: font.size.xs, fontFamily: font.sans, lineHeight: 18, marginTop: 2 },
  time: { fontSize: 11, fontFamily: font.sansMedium, marginTop: spacing.xs },
  remove: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginTop: -4, marginRight: -4 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingBottom: spacing.xxl },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyTitle: { fontSize: font.size.md, fontFamily: font.sansBold },
  emptyText: { fontSize: font.size.sm, fontFamily: font.sans, textAlign: 'center' },
});

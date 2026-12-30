import { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { SearchBar } from '../components/SearchBar';
import { ProductCard } from '../components/ProductCard';
import { PromotionalCarousel } from '../components/PromotionalCarousel';
import { useCatalog } from '../store/catalog';
import { useUnreadCount } from '../store/notifications';
import { useTheme } from '../context/ThemeContext';
import { font, spacing, radii } from '../theme';
import { RootStackParamList } from '../navigation/types';
import { categories, Category, Product } from '../data/catalog';

const CONTENT_MAX_WIDTH = 680;

export const HomeScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const unread = useUnreadCount();
  const products = useCatalog((s) => s.products);
  const synced = useCatalog((s) => s.synced);

  const contentWidth = Math.min(windowWidth, CONTENT_MAX_WIDTH);
  const productCardWidth = Math.min(172, Math.max(156, (contentWidth - spacing.md * 4) / 2));

  const openMarket = (params: { categoryId?: string; query?: string } = {}) =>
    navigation.navigate('Tabs', {
      screen: 'Categories',
      params: { categoryId: 'all', query: '', ...params, ts: Date.now() },
    });

  const search = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    openMarket({ query: trimmed });
    setQuery('');
    Keyboard.dismiss();
  };

  // The API returns products newest first, so the first six are the latest gifts.
  const latestProducts = products.slice(0, 6);

  const renderCategory = ({ item }: { item: Category }) => (
    <Pressable
      onPress={() => openMarket({ categoryId: item.id })}
      accessibilityRole="button"
      accessibilityLabel={`Shop ${item.name}`}
      style={({ pressed }) => [
        styles.categoryCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.cellPressed,
      ]}
      hitSlop={4}
    >
      <View style={styles.categoryIcon}>
        <Icon name={item.icon} iconSet={item.iconSet} size={22} color={colors.primary} />
      </View>
      <Text style={[styles.categoryName, { color: colors.text }]} numberOfLines={2}>
        {item.name}
      </Text>
      <Icon name="chevron-forward" color={colors.textTertiary} size={14} />
    </Pressable>
  );

  const renderProduct = ({ item }: { item: Product }) => (
    <ProductCard
      product={item}
      large
      width={productCardWidth}
      onPress={() => navigation.navigate('ProductDetail', { productId: item.id })}
    />
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.brandGroup}>
              <Image
                source={require('../../assets/logo.png')}
                style={styles.brandMark}
                resizeMode="contain"
                accessibilityLabel="LoveNest"
              />
              <View>
                <Text style={[styles.brandName, { color: colors.text }]} numberOfLines={1}>
                  Love<Text style={{ color: colors.primaryText }}>Nest</Text>
                </Text>
                <Text style={[styles.brandTag, { color: colors.primaryText }]} numberOfLines={1}>
                  Gifts for every moment
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => navigation.navigate('Notifications')}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              style={({ pressed }) => [
                styles.headerButton,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && styles.iconPressed,
              ]}
            >
              <Icon name="notifications-outline" color={colors.text} size={21} />
              {unread > 0 ? (
                <View style={[styles.bellBadge, { borderColor: colors.bg, backgroundColor: colors.primary }]}>
                  <Text style={[styles.bellBadgeText, { color: colors.onPrimary }]}>
                    {unread > 9 ? '9+' : unread}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <SearchBar
              value={query}
              onChangeText={setQuery}
              onSubmit={search}
              placeholder="Search gifts, occasions..."
              pill
              showIcon={false}
            />
          </View>

          <PromotionalCarousel />

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Shop by Occasion</Text>
              <Pressable
                onPress={() => openMarket()}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="See all occasions"
                style={({ pressed }) => [styles.seeAllButton, pressed && styles.pressedText]}
              >
                <Text style={[styles.seeAll, { color: colors.primaryText }]}>See All</Text>
                <Icon name="chevron-forward" color={colors.primaryText} size={14} />
              </Pressable>
            </View>
            <FlatList
              data={categories}
              renderItem={renderCategory}
              keyExtractor={(item) => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryListContent}
              ItemSeparatorComponent={() => <View style={styles.categorySeparator} />}
            />
          </View>

          <View style={[styles.section, styles.lastSection]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Latest Gifts</Text>
              <Pressable
                onPress={() => openMarket()}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="See all gifts"
                style={({ pressed }) => [styles.seeAllButton, pressed && styles.pressedText]}
              >
                <Text style={[styles.seeAll, { color: colors.primaryText }]}>See All</Text>
                <Icon name="chevron-forward" color={colors.primaryText} size={14} />
              </Pressable>
            </View>
            {synced && latestProducts.length > 0 ? (
              <FlatList
                data={latestProducts}
                renderItem={renderProduct}
                keyExtractor={(item) => item.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.productListContent}
                ItemSeparatorComponent={() => <View style={styles.productSeparator} />}
              />
            ) : (
              <View
                style={[
                  styles.stateCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                {synced ? (
                  <Icon name="gift-outline" size={24} color={colors.textTertiary} />
                ) : (
                  <ActivityIndicator color={colors.primary} />
                )}
                <Text style={[styles.stateText, { color: colors.textMuted }]}>
                  {synced ? 'New gifts are on the way.' : 'Loading gifts...'}
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xl + 88 },
  content: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  brandMark: { width: 40, height: 40, borderRadius: 11 },
  brandName: { fontSize: 20, lineHeight: 24, fontFamily: font.sansBold, letterSpacing: -0.4 },
  brandTag: { fontSize: 11, lineHeight: 15, fontFamily: font.script, marginTop: -3 },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: { fontSize: 10, fontFamily: font.sansBold, lineHeight: 12 },
  searchWrap: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  section: { marginBottom: spacing.lg + spacing.xs },
  lastSection: { marginBottom: 0 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm + spacing.xs,
    minHeight: 28,
  },
  sectionTitle: {
    fontSize: 21,
    fontFamily: font.sansBold,
    letterSpacing: -0.4,
  },
  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingVertical: 4,
    paddingLeft: 8,
  },
  seeAll: { fontSize: 13, fontFamily: font.sansSemi },
  pressedText: { opacity: 0.65 },
  categoryListContent: { paddingHorizontal: spacing.md, paddingRight: spacing.md + spacing.sm },
  categorySeparator: { width: 10 },
  categoryCard: {
    width: 158,
    minHeight: 60,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  cellPressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  categoryIcon: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryName: {
    flex: 1,
    fontSize: 13,
    lineHeight: 17,
    fontFamily: font.sansMedium,
  },
  productListContent: { paddingHorizontal: spacing.md, paddingRight: spacing.md + spacing.sm },
  productSeparator: { width: 12 },
  stateCard: {
    marginHorizontal: spacing.md,
    minHeight: 116,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  stateText: { fontSize: font.size.sm, fontFamily: font.sans },
});

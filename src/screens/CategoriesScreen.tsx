import { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  RefreshControl,
  Pressable,
  Animated,
  Easing,
  Keyboard,
  TextInput,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryTile } from '../components/CategoryTile';
import { ProductCard } from '../components/ProductCard';
import { SearchBar } from '../components/SearchBar';
import { Icon } from '../components/Icon';
import { Category, Product } from '../data/catalog';
import { useCatalog } from '../store/catalog';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';
import { RootStackParamList, TabParamList } from '../navigation/types';

export const ALL_ID = 'all';
const MAX_WIDTH = 1280;
const RAIL_WIDTH = 156;
const WIDE_BREAKPOINT = 768;
const SEARCH_MORPH_HEIGHT = 46 + spacing.md;
const GRID_GAP = spacing.md;
const MIN_GRID_CARD_WIDTH = 176;
const allCategory: Category = { id: ALL_ID, name: 'All', icon: 'apps-outline', iconSet: 'ion' };

/** Every search word must appear in the product's name, description or category. */
const matches = (product: Product, query: string, categoryName: Record<string, string>) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = `${product.name} ${product.description} ${categoryName[product.categoryId] ?? ''}`.toLowerCase();
  return words.every((w) => haystack.includes(w));
};

export const CategoriesScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const params = useRoute<RouteProp<TabParamList, 'Categories'>>().params;
  const [selected, setSelected] = useState(params?.categoryId ?? ALL_ID);
  const [query, setQuery] = useState(params?.query ?? '');
  const [searchOpen, setSearchOpen] = useState(Boolean(params?.query?.trim()));
  const searchAnim = useRef(new Animated.Value(params?.query?.trim() ? 1 : 0)).current;
  const searchInputRef = useRef<TextInput>(null);
  const shouldFocusRef = useRef(false);
  const { categories, products, loading, error, load } = useCatalog();
  const tiles = useMemo(() => [allCategory, ...categories], [categories]);
  const categoryName = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name.toLowerCase()])), [categories]);

  const contentWidth = Math.min(windowWidth, MAX_WIDTH);
  const wide = windowWidth >= WIDE_BREAKPOINT;
  const gridWidth = wide
    ? contentWidth - spacing.md * 2 - RAIL_WIDTH - spacing.md
    : contentWidth - spacing.md * 2;
  const numColumns = wide
    ? Math.max(2, Math.min(5, Math.floor((gridWidth + GRID_GAP) / (MIN_GRID_CARD_WIDTH + GRID_GAP))))
    : 2;
  const cardWidth = Math.max(100, Math.floor((gridWidth - GRID_GAP * (numColumns - 1)) / numColumns));

  const animateSearch = (toValue: number) =>
    Animated.timing(searchAnim, {
      toValue,
      duration: toValue ? 240 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

  // Home (search, Shop Now, category tiles) navigates here while the tab may already be mounted;
  // `ts` changes on every navigation so repeat searches still apply.
  useEffect(() => {
    if (!params) return;
    setSelected(params.categoryId ?? ALL_ID);
    const nextQuery = params.query ?? '';
    setQuery(nextQuery);
    const open = Boolean(nextQuery.trim());
    setSearchOpen(open);
    animateSearch(open ? 1 : 0);
  }, [params?.ts, params?.categoryId, params?.query]);

  useEffect(() => {
    if (!searchOpen || !shouldFocusRef.current) return;
    shouldFocusRef.current = false;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 160);
    return () => clearTimeout(timer);
  }, [searchOpen]);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
    Keyboard.dismiss();
    animateSearch(0);
  };

  const toggleSearch = () => {
    if (searchOpen) {
      closeSearch();
      return;
    }
    shouldFocusRef.current = true;
    setSearchOpen(true);
    animateSearch(1);
  };

  const visible = products.filter((p) => (selected === ALL_ID || p.categoryId === selected) && matches(p, query, categoryName));

  const searchHeight = searchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, SEARCH_MORPH_HEIGHT],
  });
  const searchTranslate = searchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-12, 0],
  });

  const meta = (
    <>
      {query.trim() ? (
        <Text
          style={[
            styles.resultCount,
            { color: colors.textMuted },
            wide && styles.resultCountWide,
          ]}
        >
          {visible.length} result{visible.length === 1 ? '' : 's'} for “{query.trim()}”
        </Text>
      ) : null}
      {error && !loading ? (
        <Text
          style={[
            styles.resultCount,
            { color: colors.textMuted },
            wide && styles.resultCountWide,
          ]}
        >
          Showing saved products. Pull down to try again.
        </Text>
      ) : null}
    </>
  );

  const productList = (
    <FlatList
      key={`grid-${numColumns}`}
      data={visible}
      keyExtractor={(p) => p.id}
      numColumns={numColumns}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={() => load({ force: true })}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
      columnWrapperStyle={{ gap: GRID_GAP }}
      contentContainerStyle={[styles.grid, wide && styles.gridWide]}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <ProductCard
          product={item}
          width={cardWidth}
          onPress={() => navigation.navigate('ProductDetail', { productId: item.id })}
        />
      )}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Icon name="search-outline" size={36} color={colors.textTertiary} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No gifts found</Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>Try a different word or category.</Text>
        </View>
      }
    />
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Categories</Text>
          <Pressable
            onPress={toggleSearch}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={searchOpen ? 'Close search' : 'Search'}
            style={({ pressed }) => [
              styles.searchButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && styles.iconPressed,
            ]}
          >
            <Icon name={searchOpen ? 'close' : 'search-outline'} color={colors.text} size={21} />
          </Pressable>
        </View>

        <Animated.View
          pointerEvents={searchOpen ? 'auto' : 'none'}
          style={[
            styles.searchMorph,
            {
              height: searchHeight,
              opacity: searchAnim,
              transform: [{ translateY: searchTranslate }],
            },
          ]}
        >
          <View style={styles.searchInner}>
            <SearchBar
              value={query}
              onChangeText={setQuery}
              placeholder="Search gifts, occasions..."
              inputRef={searchInputRef}
            />
          </View>
        </Animated.View>

        {wide ? (
          <View style={styles.wideBody}>
            <ScrollView style={styles.rail} contentContainerStyle={styles.railContent} showsVerticalScrollIndicator={false}>
              {tiles.map((item) => (
                <CategoryTile
                  key={item.id}
                  category={item}
                  selected={selected === item.id}
                  style={styles.railItem}
                  onPress={() => setSelected(item.id)}
                />
              ))}
            </ScrollView>
            <View style={styles.resultsColumn}>
              {meta}
              {productList}
            </View>
          </View>
        ) : (
          <View style={styles.mobileBody}>
            <View style={styles.pillBar}>
              <FlatList
                horizontal
                data={tiles}
                keyExtractor={(c) => c.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillList}
                renderItem={({ item }) => (
                  <CategoryTile
                    category={item}
                    selected={selected === item.id}
                    onPress={() => setSelected(item.id)}
                  />
                )}
              />
            </View>
            {meta}
            {productList}
          </View>
        )}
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
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: font.size.xl, fontFamily: font.sansBold, letterSpacing: -0.4 },
  searchButton: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  searchMorph: { overflow: 'hidden' },
  searchInner: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  mobileBody: { flex: 1 },
  wideBody: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  pillBar: { flexGrow: 0, marginBottom: spacing.md },
  pillList: { paddingHorizontal: spacing.md, gap: spacing.sm, paddingVertical: 2 },
  rail: { width: RAIL_WIDTH, flexGrow: 0 },
  railContent: { paddingTop: spacing.xs, paddingBottom: spacing.xl + 100, gap: spacing.sm },
  railItem: { alignSelf: 'stretch' },
  resultsColumn: { flex: 1 },
  resultCount: {
    fontSize: font.size.xs,
    fontFamily: font.sansMedium,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  resultCountWide: { paddingHorizontal: 0 },
  grid: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl + 100,
    gap: GRID_GAP,
    flexGrow: 1,
  },
  gridWide: { paddingHorizontal: 0, paddingTop: spacing.xs },
  empty: { alignItems: 'center', paddingTop: spacing.xxl, gap: spacing.xs, flex: 1 },
  emptyTitle: { fontSize: font.size.md, fontFamily: font.sansBold, marginTop: spacing.sm },
  emptyText: { fontSize: font.size.sm, fontFamily: font.sans },
});

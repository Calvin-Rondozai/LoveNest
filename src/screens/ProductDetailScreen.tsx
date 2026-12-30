import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { QuantityControl } from '../components/QuantityControl';
import { ProductImage } from '../components/ProductImage';
import { useCatalog, useProduct } from '../store/catalog';
import { useCart } from '../store/cart';
import { useToast } from '../store/toast';
import { useTheme } from '../context/ThemeContext';
import { stockInfo } from '../utils/stock';
import { font, radii, spacing } from '../theme';
import { RootStackParamList } from '../navigation/types';

const MAX_WIDTH = 640;

export const ProductDetailScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'ProductDetail'>>();
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const product = useProduct(route.params.productId);
  const synced = useCatalog((s) => s.synced);
  const [quantity, setQuantity] = useState(1);
  const add = useCart((s) => s.add);
  const showToast = useToast((s) => s.show);

  const availableWidth = Math.min(windowWidth, MAX_WIDTH) - spacing.md * 2;
  const imageSize = Math.max(220, Math.min(availableWidth, 440));

  if (!product) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.back}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Icon name="chevron-back" color={colors.text} />
        </Pressable>
        <View style={styles.missing}>
          <Icon name="alert-circle-outline" size={36} color={colors.textMuted} />
          <Text style={[styles.description, { color: colors.textMuted }]}>This product is no longer available.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const stock = stockInfo(product, colors);
  const { soldOut } = stock;
  const maxQty = Math.max(1, Math.min(20, product.stock ?? 20));
  // Bundled offline items are only placeholders until the live catalog loads.
  const canBuy = synced && !soldOut;
  const addToCart = () => add(product.id, Math.min(quantity, maxQty));
  const stockLabel = stock.longLabel;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={styles.inner}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.back}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Icon name="chevron-back" color={colors.text} />
        </Pressable>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <ProductImage
            product={product}
            iconSize={84}
            resizeMode="contain"
            style={[styles.image, { height: imageSize, borderColor: colors.border }]}
          />
          <View style={styles.body}>
            <Text style={[styles.name, { color: colors.text }]}>{product.name}</Text>
            <Text style={[styles.price, { color: colors.primaryText }]}>US${product.price.toFixed(2)}</Text>
            <View
              style={[
                styles.stockPill,
                { backgroundColor: stock.background, borderColor: stock.background },
              ]}
            >
              <Icon name="layers-outline" size={14} color={stock.color} />
              <Text style={[styles.stockText, { color: stock.color }]}>{stockLabel}</Text>
            </View>
            <Text style={[styles.description, { color: colors.textMuted }]}>{product.description}</Text>

            <View style={styles.qtyRow}>
              <Text style={[styles.qtyLabel, { color: colors.text }]}>Quantity</Text>
              <QuantityControl
                quantity={quantity}
                onIncrement={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                onDecrement={() => setQuantity((q) => Math.max(1, q - 1))}
              />
            </View>

            {!canBuy ? (
              <Text style={[styles.unavailable, { color: colors.textMuted }]}>
                {soldOut ? 'Sold out for now. Check back soon.' : 'Connect to the internet to shop. Products are loading.'}
              </Text>
            ) : null}

            <View style={styles.actions}>
              <Button
                disabled={!canBuy}
                label="Add to Cart"
                icon="cart-outline"
                variant="outline"
                onPress={() => {
                  addToCart();
                  showToast(`Added ${product.name} to cart`);
                }}
                style={styles.actionBtn}
              />
              <Button
                disabled={!canBuy}
                label="Buy Now"
                onPress={() => {
                  addToCart();
                  navigation.navigate('Cart');
                }}
                style={styles.actionBtn}
              />
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inner: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  back: {
    width: 44,
    height: 44,
    marginLeft: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { paddingBottom: spacing.xl },
  image: {
    marginHorizontal: spacing.md,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  body: { paddingHorizontal: spacing.md },
  name: { fontSize: font.size.xl, fontFamily: font.sansBold, letterSpacing: -0.4 },
  price: { fontSize: font.size.lg, fontFamily: font.sansBold, marginTop: spacing.xs, marginBottom: spacing.sm },
  stockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.md,
  },
  stockText: { fontSize: font.size.xs, fontFamily: font.sansSemi },
  description: { fontSize: font.size.sm, fontFamily: font.sans, lineHeight: 21, marginBottom: spacing.lg },
  qtyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xl },
  qtyLabel: { fontSize: font.size.md, fontFamily: font.sansSemi },
  actions: { flexDirection: 'row', gap: spacing.md },
  unavailable: { fontSize: font.size.sm, fontFamily: font.sansMedium, marginBottom: spacing.md },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  actionBtn: { flex: 1 },
});

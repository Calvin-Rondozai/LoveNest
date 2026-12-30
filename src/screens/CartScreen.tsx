import { View, Text, FlatList, Pressable, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckoutHeader } from '../components/CheckoutHeader';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { QuantityControl } from '../components/QuantityControl';
import { PriceRow } from '../components/PriceRow';
import { ProductImage } from '../components/ProductImage';
import { useCatalog } from '../store/catalog';
import { useCart, cartSubtotal } from '../store/cart';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';
import { RootStackParamList } from '../navigation/types';

const MAX_WIDTH = 640;

export const CartScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { items, increment, decrement, remove } = useCart();
  const products = useCatalog((s) => s.products);
  const subtotal = cartSubtotal(items, products);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={styles.inner}>
        <CheckoutHeader title="Checkout" step={1} />
        <Text style={[styles.cartTitle, { color: colors.text }]}>
          Your Cart ({items.length} {items.length === 1 ? 'item' : 'items'})
        </Text>
        <FlatList
          data={items}
          keyExtractor={(i) => i.productId}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const product = products.find((p) => p.id === item.productId);
            if (!product) return null;
            return (
              <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <ProductImage product={product} iconSize={26} style={styles.thumb} />
                <View style={styles.info}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                    {product.name}
                  </Text>
                  <Text style={[styles.price, { color: colors.primaryText }]}>US${product.price.toFixed(2)}</Text>
                  <QuantityControl
                    quantity={item.quantity}
                    onIncrement={() => increment(item.productId)}
                    onDecrement={() => decrement(item.productId)}
                  />
                </View>
                <Pressable
                  onPress={() => remove(item.productId)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${product.name} from cart`}
                  style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                >
                  <Icon name="trash-outline" color={colors.textMuted} size={20} />
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Icon name="cart-outline" size={34} color={colors.textTertiary} />
              <Text style={[styles.empty, { color: colors.textMuted }]}>Your cart is empty.</Text>
            </View>
          }
        />
        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
          <PriceRow label="Subtotal" value={`US$${subtotal.toFixed(2)}`} bold />
          <Button
            label="Continue to Delivery"
            disabled={items.length === 0}
            onPress={() => navigation.navigate('Delivery')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inner: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  cartTitle: {
    fontSize: font.size.lg,
    fontFamily: font.sansBold,
    letterSpacing: -0.3,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.md,
    padding: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumb: { width: 64, height: 64, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 4 },
  name: { fontSize: font.size.sm, fontFamily: font.sansSemi },
  price: { fontSize: font.size.sm, fontFamily: font.sansSemi },
  remove: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.55 },
  emptyWrap: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xxl },
  empty: { textAlign: 'center', fontSize: font.size.sm, fontFamily: font.sans },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

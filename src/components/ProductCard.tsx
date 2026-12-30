import { Pressable, Text, StyleSheet, View } from 'react-native';
import { ProductImage } from './ProductImage';
import { Product } from '../data/catalog';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';

type Props = {
  product: Product;
  onPress: () => void;
  /** Large variant for the Home screen horizontal list. */
  large?: boolean;
  /** Explicit card width. Grid cards keep a square image to match. */
  width?: number;
};

export const ProductCard = ({ product, onPress, large = false, width }: Props) => {
  const { colors } = useTheme();
  const cardWidth = width ?? (large ? 168 : '100%');
  const imageHeight = width ?? (large ? 168 : 160);
  const soldOut = product.inStock === false || (typeof product.stock === 'number' && product.stock === 0);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, US$${product.price.toFixed(2)}${soldOut ? ', Sold out' : ''}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          width: cardWidth,
          shadowColor: colors.shadow,
        },
        pressed && styles.pressed,
      ]}
      hitSlop={4}
    >
      <View style={[styles.imageWrapper, { height: imageHeight }]}>
        <ProductImage
          product={product}
          iconSize={large ? 50 : 44}
          resizeMode="contain"
          style={styles.image}
        />
        {soldOut ? (
          <View style={[styles.badge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.badgeText, { color: colors.textMuted }]}>Sold out</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={[styles.price, { color: colors.primaryText }]}>
          <Text style={[styles.currency, { color: colors.primaryText }]}>US$</Text>
          {product.price.toFixed(2)}
        </Text>
        {soldOut ? (
          <Text style={[styles.soldOut, { color: colors.danger }]}>
            Sold out
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.md,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  imageWrapper: {
    position: 'relative',
    width: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: font.sansSemi,
  },
  info: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 4,
  },
  name: {
    fontSize: font.size.sm,
    lineHeight: 18,
    minHeight: 36,
    fontFamily: font.sansSemi,
  },
  price: {
    fontSize: font.size.md,
    lineHeight: 22,
    fontFamily: font.sansBold,
    letterSpacing: -0.2,
  },
  currency: {
    fontSize: font.size.xs,
    fontFamily: font.sansSemi,
  },
  stockPill: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: 1,
  },
  stock: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: font.sansSemi,
  },
  soldOut: {
    fontSize: font.size.xs,
    lineHeight: 18,
    fontFamily: font.sansSemi,
    marginTop: 1,
  },
});

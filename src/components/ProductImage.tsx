import { useState } from 'react';
import { View, Image, StyleSheet, StyleProp, ViewStyle, ImageResizeMode } from 'react-native';
import { Icon } from './Icon';
import { Product } from '../data/catalog';
import { useCatalog, productIcon } from '../store/catalog';
import { useTheme } from '../context/ThemeContext';

type Props = {
  product: Product;
  iconSize: number;
  style?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
};

/** Product photo from the server, or the product/category icon when there is none (or it fails). */
export const ProductImage = ({ product, iconSize, style, resizeMode = 'cover' }: Props) => {
  const { colors } = useTheme();
  const categories = useCatalog((s) => s.categories);
  const [failed, setFailed] = useState(false);
  const icon = productIcon(product, categories);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surfaceAlt }, style]}>
      {product.image && !failed ? (
        <Image
          source={{ uri: product.image }}
          style={StyleSheet.absoluteFill}
          resizeMode={resizeMode}
          onError={() => setFailed(true)}
          accessibilityLabel={product.name}
        />
      ) : (
        <Icon name={icon.name} iconSet={icon.set} size={iconSize} color={colors.primaryText} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});

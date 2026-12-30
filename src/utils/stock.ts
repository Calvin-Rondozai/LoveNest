import { Product } from '../data/catalog';
import { Palette } from '../theme';

export type StockInfo = {
  /** Compact label for product cards. */
  label: string;
  /** Longer label for product details. */
  longLabel: string;
  /** Stock status colour and matching soft background. */
  color: string;
  background: string;
  soldOut: boolean;
};

/** Colour-coded stock label: green in stock, amber low stock, red sold out. */
export const stockInfo = (product: Product, colors: Palette): StockInfo => {
  const remaining = typeof product.stock === 'number' ? product.stock : null;
  if (product.inStock === false || remaining === 0) {
    return {
      label: 'Sold out',
      longLabel: 'Sold out',
      color: colors.danger,
      background: colors.dangerSoft,
      soldOut: true,
    };
  }
  if (remaining !== null && remaining <= 3) {
    return {
      label: `${remaining} remaining`,
      longLabel: `${remaining} remaining in stock`,
      color: colors.warning,
      background: colors.warningSoft,
      soldOut: false,
    };
  }
  return {
    label: remaining !== null ? `${remaining} remaining` : 'In stock',
    longLabel: remaining !== null ? `${remaining} remaining in stock` : 'In stock',
    color: colors.success,
    background: colors.successSoft,
    soldOut: false,
  };
};

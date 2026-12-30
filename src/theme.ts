import type { OrderStatus, PaymentStatus } from './data/orderStatus';

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 40 } as const;

export const radii = { xs: 6, sm: 10, md: 16, lg: 22, xl: 28, pill: 999 } as const;

export const font = {
  sans: 'Poppins_400Regular',
  sansMedium: 'Poppins_500Medium',
  sansSemi: 'Poppins_600SemiBold',
  sansBold: 'Poppins_700Bold',
  script: 'Pacifico_400Regular',
  size: { xs: 12, sm: 14, md: 16, lg: 20, xl: 26, xxl: 34 },
} as const;

export type PromoTone = 'rose' | 'plum' | 'amber';

export type PromoToneTokens = {
  bg: string;
  border: string;
  decor: string;
  accent: string;
  text: string;
  muted: string;
  badgeBg: string;
  badgeText: string;
};

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  /** System fill for search fields, icon wells and quiet controls. */
  fill: string;
  fillStrong: string;
  text: string;
  textMuted: string;
  /** Chevrons, inactive tab icons and other quiet glyphs. */
  textTertiary: string;
  /** Empty-field hints. */
  placeholder: string;
  border: string;
  borderStrong: string;
  /** Brand fill for primary buttons, badges and active shapes. */
  primary: string;
  primaryPressed: string;
  /** Accessible brand tint for links, icons and selected labels on neutral surfaces. */
  primaryText: string;
  /** Quiet brand-tinted surface for active pills and icon wells. */
  primarySoft: string;
  onPrimary: string;
  /** WhatsApp brand green for the support row. */
  whatsapp: string;
  /** Distinct colour coding for each order step and payment state. */
  orderStatus: Record<OrderStatus, string>;
  paymentStatus: Record<PaymentStatus, string>;
  /** Text and icons on top of a filled status colour. */
  onStatus: string;
  success: string;
  successSoft: string;
  onSuccess: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  onDanger: string;
  /** High-contrast temporary toast surface that reverses against each theme. */
  inverseSurface: string;
  onInverse: string;
  shadow: string;
  onImage: string;
  onImageMuted: string;
  imageOverlay: string;
  imageGlass: string;
  imageGlassBorder: string;
  imageButton: string;
  imageButtonText: string;
  imageButtonIconBg: string;
  promo: Record<PromoTone, PromoToneTokens>;
};

/** Brand red used for the LoveNest mark and primary actions in both themes. */
export const brandRed = '#E2233F';

const promoLight: Record<PromoTone, PromoToneTokens> = {
  rose: {
    bg: '#FFE4E9',
    border: '#F9C9D2',
    decor: 'rgba(226, 35, 63, 0.11)',
    accent: '#B3172E',
    text: '#2B1418',
    muted: '#7A4B53',
    badgeBg: 'rgba(255, 255, 255, 0.86)',
    badgeText: '#8F1A2E',
  },
  plum: {
    bg: '#F4ECFF',
    border: '#E1D2F7',
    decor: 'rgba(107, 63, 160, 0.11)',
    accent: '#6B3FA0',
    text: '#21172B',
    muted: '#665674',
    badgeBg: 'rgba(255, 255, 255, 0.86)',
    badgeText: '#5B3487',
  },
  amber: {
    bg: '#FFF2D9',
    border: '#F5DEB5',
    decor: 'rgba(154, 91, 0, 0.11)',
    accent: '#8A5200',
    text: '#2A1D0B',
    muted: '#7A6448',
    badgeBg: 'rgba(255, 255, 255, 0.86)',
    badgeText: '#7A4A00',
  },
};

const promoDark: Record<PromoTone, PromoToneTokens> = {
  rose: {
    bg: '#3B1E25',
    border: '#5A2D37',
    decor: 'rgba(255, 77, 103, 0.16)',
    accent: '#FF9FAE',
    text: '#FFF1F4',
    muted: '#E0BFC5',
    badgeBg: 'rgba(255, 255, 255, 0.15)',
    badgeText: '#FFC2CB',
  },
  plum: {
    bg: '#322544',
    border: '#4A3962',
    decor: 'rgba(190, 140, 255, 0.14)',
    accent: '#D6B8FA',
    text: '#F6F0FD',
    muted: '#CBBDE0',
    badgeBg: 'rgba(255, 255, 255, 0.15)',
    badgeText: '#E5D2FA',
  },
  amber: {
    bg: '#3A2C1C',
    border: '#57422A',
    decor: 'rgba(243, 192, 107, 0.16)',
    accent: '#F7C97A',
    text: '#FFF7E9',
    muted: '#DCC8AA',
    badgeBg: 'rgba(255, 255, 255, 0.15)',
    badgeText: '#FADBB0',
  },
};

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    bg: '#F2F2F7',
    surface: '#FFFFFF',
    surfaceAlt: '#F7F7FA',
    fill: '#E9E9EF',
    fillStrong: '#DCDCE2',
    text: '#1C1C1E',
    textMuted: '#636366',
    textTertiary: '#8E8E93',
    placeholder: '#6C6C70',
    border: '#E5E5EA',
    borderStrong: '#D1D1D6',
    primary: brandRed,
    primaryPressed: '#C01C35',
    primaryText: '#C01C35',
    primarySoft: '#FCEBEE',
    onPrimary: '#FFFFFF',
    whatsapp: '#25D366',
    orderStatus: {
      placed: '#C01C35',
      confirmed: '#1D63C7',
      preparing: '#8A5200',
      out_for_delivery: '#6B3FA0',
      delivered: '#1F7A35',
      cancelled: '#636366',
    },
    paymentStatus: {
      pending: '#8A5200',
      pending_verification: '#8A5200',
      paid: '#1F7A35',
      failed: '#C93400',
      refunded: '#636366',
    },
    onStatus: '#FFFFFF',
    success: '#1F7A35',
    successSoft: '#E8F5EC',
    onSuccess: '#FFFFFF',
    warning: '#8A5200',
    warningSoft: '#FFF2D9',
    danger: '#C93400',
    dangerSoft: '#FDEEE7',
    onDanger: '#FFFFFF',
    inverseSurface: '#1C1C1E',
    onInverse: '#FFFFFF',
    shadow: '#000000',
    onImage: '#FFFFFF',
    onImageMuted: 'rgba(255, 255, 255, 0.86)',
    imageOverlay: 'rgba(0, 0, 0, 0.28)',
    imageGlass: 'rgba(255, 255, 255, 0.16)',
    imageGlassBorder: 'rgba(255, 255, 255, 0.28)',
    imageButton: '#FFFFFF',
    imageButtonText: '#1C1C1E',
    imageButtonIconBg: '#FCEBEE',
    promo: promoLight,
  },
  dark: {
    bg: '#121214',
    surface: '#1C1C1E',
    surfaceAlt: '#242426',
    fill: '#2C2C2E',
    fillStrong: '#3A3A3C',
    text: '#F5F5F7',
    textMuted: '#AEAEB2',
    textTertiary: '#8E8E93',
    placeholder: '#8E8E93',
    border: '#333336',
    borderStrong: '#48484A',
    primary: brandRed,
    primaryPressed: '#C01C35',
    primaryText: '#FF8A9A',
    primarySoft: '#2A171B',
    onPrimary: '#FFFFFF',
    whatsapp: '#25D366',
    orderStatus: {
      placed: '#FF8A9A',
      confirmed: '#74B3FF',
      preparing: '#FFB340',
      out_for_delivery: '#D4B0FF',
      delivered: '#30D158',
      cancelled: '#AEAEB2',
    },
    paymentStatus: {
      pending: '#FFB340',
      pending_verification: '#FFB340',
      paid: '#30D158',
      failed: '#FF9F0A',
      refunded: '#AEAEB2',
    },
    onStatus: '#1C1C1E',
    success: '#30D158',
    successSoft: '#14271B',
    onSuccess: '#0B1F12',
    warning: '#FFB340',
    warningSoft: '#3A2C1C',
    danger: '#FF9F0A',
    dangerSoft: '#2E1F0B',
    onDanger: '#1C1203',
    inverseSurface: '#F5F5F7',
    onInverse: '#1C1C1E',
    shadow: '#000000',
    onImage: '#FFFFFF',
    onImageMuted: 'rgba(255, 255, 255, 0.86)',
    imageOverlay: 'rgba(0, 0, 0, 0.28)',
    imageGlass: 'rgba(255, 255, 255, 0.16)',
    imageGlassBorder: 'rgba(255, 255, 255, 0.28)',
    imageButton: '#F5F5F7',
    imageButtonText: '#1C1C1E',
    imageButtonIconBg: '#2A171B',
    promo: promoDark,
  },
};

import { useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckoutHeader } from '../components/CheckoutHeader';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { KeyboardSafe } from '../components/KeyboardSafe';
import { useCheckout } from '../store/checkout';
import { useCart, cartSubtotal } from '../store/cart';
import { useCatalog } from '../store/catalog';
import { useOrders } from '../store/orders';
import { useToast } from '../store/toast';
import { ApiRequestError } from '../lib/api';
import { deliveryFeeFor } from '../utils/deliveryFee';
import { formatMerchant, openEcoCashUssd, ussdCode } from '../utils/ecocash';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';
import { RootStackParamList } from '../navigation/types';

const MAX_WIDTH = 640;

/** Step 4: place the order, open the EcoCash dialer, then upload the screenshot. */
export const PaymentMethodScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const checkout = useCheckout();
  const items = useCart((s) => s.items);
  const clearCart = useCart((s) => s.clear);
  const products = useCatalog((s) => s.products);
  const merchant = useCatalog((s) => s.ecocashMerchant);
  const reloadCatalog = useCatalog((s) => s.load);
  const createOrder = useOrders((s) => s.createOrder);
  const showToast = useToast((s) => s.show);
  const subtotal = cartSubtotal(items, products);
  const deliveryFee = deliveryFeeFor(subtotal);
  const total = subtotal + deliveryFee;

  const [placing, setPlacing] = useState(false);
  const placingRef = useRef(false);

  const pay = async () => {
    if (placingRef.current || items.length === 0) return;
    if (!merchant) {
      showToast('EcoCash number is not set yet. Please try again shortly.', 4000);
      reloadCatalog({ force: true });
      return;
    }
    placingRef.current = true;
    setPlacing(true);
    try {
      const order = await createOrder(
        {
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          recipientName: checkout.recipientName,
          recipientPhone: checkout.recipientPhone,
          address: checkout.address,
          apartment: checkout.apartment,
          city: checkout.city,
          instructions: checkout.instructions,
          giftMessage: checkout.giftMessage,
          paymentMethod: 'ecocash',
        },
        checkout.idempotencyKey,
      );
      clearCart();
      checkout.reset();
      await openEcoCashUssd(merchant, Math.round(order.total * 100));
      navigation.reset({
        index: 0,
        routes: [{ name: 'PaymentPending', params: { orderId: order.id, method: 'ecocash', phone: '' } }],
      });
    } catch (e) {
      placingRef.current = false;
      setPlacing(false);
      if (!(e instanceof ApiRequestError)) {
        showToast('Could not place your order. Please try again.', 4000);
        return;
      }
      if (e.code === 'out_of_stock' || e.code === 'product_unavailable') {
        reloadCatalog({ force: true });
        showToast(e.message, 4000);
        navigation.navigate('Cart');
      } else if (e.fields) {
        showToast(`${Object.values(e.fields)[0]} Please check your delivery details.`, 4000);
        navigation.navigate('Delivery');
      } else if (e.code === 'unauthorized') {
        showToast('Please sign in again to place your order.', 4000);
      } else {
        showToast(e.message, 4000);
      }
    }
  };

  const amount = `US$${total.toFixed(2)}`;
  const code = merchant ? ussdCode(merchant, Math.round(total * 100)) : null;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={styles.inner}>
        <CheckoutHeader title="Payment" step={4} />
        <KeyboardSafe>
          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.eyebrow, { color: colors.textMuted }]}>Amount to send</Text>
              <Text style={[styles.amount, { color: colors.text }]}>{amount}</Text>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>EcoCash number</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>
                  {merchant ? formatMerchant(merchant) : 'Loading…'}
                </Text>
              </View>
              {code ? (
                <>
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <View style={styles.codeBlock}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>USSD code</Text>
                    <Text selectable style={[styles.code, { color: colors.primaryText }]}>
                      {code}
                    </Text>
                  </View>
                </>
              ) : null}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>How it works</Text>

              <View style={styles.stepRow}>
                <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.stepNumberText, { color: colors.primaryText }]}>1</Text>
                </View>
                <View style={styles.stepBody}>
                  <Text style={[styles.stepTitle, { color: colors.text }]}>Send the money</Text>
                  <Text style={[styles.stepText, { color: colors.textMuted }]}>
                    Tap Pay below to place your order and open your phone dialer with the EcoCash code. Follow the
                    prompts on your phone to send {amount}.
                  </Text>
                </View>
              </View>

              <View style={[styles.stepRow, styles.stepRowLast]}>
                <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.stepNumberText, { color: colors.primaryText }]}>2</Text>
                </View>
                <View style={styles.stepBody}>
                  <Text style={[styles.stepTitle, { color: colors.text }]}>Upload your screenshot</Text>
                  <Text style={[styles.stepText, { color: colors.textMuted }]}>
                    After EcoCash confirms the payment, upload the confirmation screenshot on the next screen. The
                    shop checks it before your order is confirmed.
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.noteCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
              <Icon name="information-circle-outline" size={18} color={colors.textMuted} />
              <Text style={[styles.noteText, { color: colors.textMuted }]}>
                Whole-dollar totals include the amount in the code. If your total has cents, the code opens with the
                shop number only, so enter the amount in EcoCash. LoveNest never asks for your EcoCash PIN.
              </Text>
            </View>
          </ScrollView>
          <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bg }]}>
            <Button
              label={placing ? 'Opening dialer…' : `Pay ${amount}`}
              icon="call-outline"
              onPress={pay}
              disabled={placing || items.length === 0}
              style={styles.button}
            />
          </View>
        </KeyboardSafe>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inner: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  body: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  heroCard: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
  eyebrow: {
    fontSize: font.size.xs,
    fontFamily: font.sansMedium,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  amount: {
    fontSize: font.size.xxl,
    fontFamily: font.sansBold,
    letterSpacing: -0.8,
    marginTop: 2,
  },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.md },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  detailLabel: { fontSize: font.size.xs, fontFamily: font.sansMedium },
  detailValue: { flexShrink: 1, fontSize: font.size.md, fontFamily: font.sansBold, textAlign: 'right' },
  codeBlock: { gap: spacing.xs },
  code: {
    fontSize: font.size.md,
    fontFamily: font.sansBold,
    letterSpacing: 0.3,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
  cardTitle: {
    fontSize: font.size.sm,
    fontFamily: font.sansBold,
    marginBottom: spacing.md,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  stepRowLast: { marginBottom: 0 },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontSize: font.size.sm, fontFamily: font.sansBold },
  stepBody: { flex: 1 },
  stepTitle: { fontSize: font.size.sm, fontFamily: font.sansBold, marginBottom: 2 },
  stepText: { fontSize: font.size.xs, fontFamily: font.sans, lineHeight: 19 },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
  noteText: { flex: 1, fontSize: font.size.xs, fontFamily: font.sans, lineHeight: 19 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  button: { width: '100%' },
});

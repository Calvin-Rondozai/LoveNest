import { useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, StyleSheet, Alert } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { PriceRow } from '../components/PriceRow';
import { OrderTimeline, statusColor } from '../components/OrderProgress';
import { useOrders } from '../store/orders';
import { useToast } from '../store/toast';
import { customerStatus } from '../data/orderStatus';
import { ApiRequestError } from '../lib/api';
import { openWhatsApp, WHATSAPP_DISPLAY } from '../utils/whatsapp';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';
import { RootStackParamList } from '../navigation/types';

const MAX_WIDTH = 640;

const PAYMENT_LABEL = { ecocash: 'EcoCash' } as const;
const PAYMENT_STATUS = {
  pending: 'Awaiting payment',
  pending_verification: 'Payment pending verification',
  paid: 'Paid',
  failed: 'Payment failed',
  refunded: 'Refunded',
} as const;

export const OrderDetailScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { orderNumber } = useRoute<RouteProp<RootStackParamList, 'OrderDetail'>>().params;
  const order = useOrders((s) => s.orders.find((o) => o.orderNumber === orderNumber));
  const refresh = useOrders((s) => s.refresh);
  const checkPayment = useOrders((s) => s.checkPayment);
  const cancelOrder = useOrders((s) => s.cancelOrder);
  const showToast = useToast((s) => s.show);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
      if (order && order.paymentStatus === 'pending') await checkPayment(order.id);
    } catch (e) {
      showToast(e instanceof ApiRequestError ? e.message : 'Could not refresh. Please try again.', 3000);
    } finally {
      setRefreshing(false);
    }
  };

  const confirmCancel = () => {
    if (!order) return;
    Alert.alert('Cancel this order?', 'Your order will be cancelled and nothing will be charged.', [
      { text: 'Keep Order', style: 'cancel' },
      {
        text: 'Cancel Order',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelOrder(order.id);
            showToast('Order cancelled', 3000);
          } catch (e) {
            showToast(e instanceof ApiRequestError ? e.message : 'Could not cancel the order.', 4000);
          }
        },
      },
    ]);
  };

  const contact = async () => {
    if (!(await openWhatsApp(`Hi LoveNest, I have a question about my order ${orderNumber}.`))) {
      showToast(`Couldn't open WhatsApp. Message us on ${WHATSAPP_DISPLAY}`, 4000);
    }
  };

  const header = (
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
      <Text style={[styles.headerTitle, { color: colors.text }]}>Order Details</Text>
      <View style={styles.headerSpacer} />
    </View>
  );

  if (!order) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
        <View style={styles.inner}>
          {header}
          <View style={styles.missing}>
            <Icon name="alert-circle-outline" size={36} color={colors.textTertiary} />
            <Text style={[styles.missingText, { color: colors.textMuted }]}>This order could not be found.</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const info = customerStatus(order);
  const tint = statusColor(order, colors);
  const lastNote = [...order.history].reverse().find((h) => h.note)?.note;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={styles.inner}>
        {header}
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.orderNumber, { color: colors.textMuted }]}>{order.orderNumber}</Text>
            <View style={styles.statusRow}>
              <View style={[styles.statusIcon, { backgroundColor: colors.surfaceAlt }]}>
                <Icon name={info.icon} size={22} color={tint} />
              </View>
              <Text style={[styles.statusTitle, { color: colors.text }]}>{info.label}</Text>
            </View>
            <Text style={[styles.statusMessage, { color: colors.textMuted }]}>{info.customerMessage}</Text>
            {lastNote ? <Text style={[styles.note, { color: colors.text, borderLeftColor: tint }]}>{lastNote}</Text> : null}

            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Payment</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{PAYMENT_LABEL[order.paymentMethod]}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Payment status</Text>
              <Text style={[styles.detailValue, { color: colors.paymentStatus[order.paymentStatus] }]}>
                {PAYMENT_STATUS[order.paymentStatus]}
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Delivery Details</Text>
            <Text style={[styles.bold, { color: colors.text }]}>{order.recipientName}</Text>
            <Text style={[styles.muted, { color: colors.textMuted }]}>
              {order.address}
              {order.apartment ? `, ${order.apartment}` : ''}, {order.city}
            </Text>
            <Text style={[styles.muted, { color: colors.textMuted }]}>{order.recipientPhone}</Text>
            {order.instructions ? (
              <Text style={[styles.muted, { color: colors.textMuted }]}>Instructions: {order.instructions}</Text>
            ) : null}
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Progress</Text>
            <OrderTimeline order={order} />
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Items</Text>
            {order.items.map((item) => (
              <View key={item.productId} style={styles.itemRow}>
                <Text style={[styles.itemName, { color: colors.text }]}>
                  {item.name} <Text style={{ color: colors.textMuted }}>x{item.quantity}</Text>
                </Text>
                <Text style={[styles.itemPrice, { color: colors.text }]}>
                  US${(item.price * item.quantity).toFixed(2)}
                </Text>
              </View>
            ))}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <PriceRow label="Subtotal" value={`US$${order.subtotal.toFixed(2)}`} />
            <PriceRow label="Delivery Fee" value={`US$${order.deliveryFee.toFixed(2)}`} />
            <PriceRow label="Total" value={`US$${order.total.toFixed(2)}`} bold />
          </View>

          {order.status !== 'cancelled' &&
          (order.paymentStatus === 'pending' ||
            order.paymentStatus === 'pending_verification' ||
            order.paymentStatus === 'failed') ? (
            <Button
              label="Pay Now"
              icon="lock-closed-outline"
              onPress={() =>
                navigation.navigate('PaymentPending', { orderId: order.id, method: 'ecocash', phone: '' })
              }
            />
          ) : null}

          {order.status === 'placed' && order.paymentStatus === 'pending_verification' ? (
            <Pressable onPress={confirmCancel} style={styles.cancelButton} hitSlop={8}>
              <Text style={[styles.cancelText, { color: colors.primary }]}>Cancel Order</Text>
            </Pressable>
          ) : null}

          <Button label="Ask About This Order" icon="logo-whatsapp" variant="outline" onPress={contact} />
        </ScrollView>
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  headerTitle: { fontSize: font.size.lg, fontFamily: font.sansBold, letterSpacing: -0.3 },
  headerSpacer: { width: 26 },
  body: { padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.md },
  card: { borderRadius: radii.md, borderWidth: StyleSheet.hairlineWidth, padding: spacing.md },
  orderNumber: { fontSize: font.size.xs, fontFamily: font.sansSemi },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  statusIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTitle: { fontSize: font.size.lg, fontFamily: font.sansBold, flexShrink: 1 },
  statusMessage: { fontSize: font.size.sm, fontFamily: font.sans, marginTop: spacing.xs, lineHeight: 20 },
  note: {
    fontSize: font.size.sm,
    fontFamily: font.sans,
    marginTop: spacing.sm,
    paddingLeft: spacing.sm,
    borderLeftWidth: 3,
    lineHeight: 20,
  },
  cardTitle: { fontSize: font.size.sm, fontFamily: font.sansBold, marginBottom: spacing.sm },
  sectionTitle: { fontSize: font.size.sm, fontFamily: font.sansBold, marginBottom: spacing.xs },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
  detailLabel: { fontSize: font.size.sm, fontFamily: font.sans },
  detailValue: { flexShrink: 1, fontSize: font.size.sm, fontFamily: font.sansSemi, textAlign: 'right' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs, gap: spacing.sm },
  itemName: { flex: 1, fontSize: font.size.sm, fontFamily: font.sans },
  itemPrice: { fontSize: font.size.sm, fontFamily: font.sansSemi },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.sm },
  bold: { fontSize: font.size.sm, fontFamily: font.sansBold },
  muted: { fontSize: font.size.xs, fontFamily: font.sans, marginTop: 2, lineHeight: 18 },
  cancelButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
  cancelText: { fontSize: font.size.md, fontFamily: font.sansBold },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  missingText: { fontSize: font.size.sm, fontFamily: font.sans },
});

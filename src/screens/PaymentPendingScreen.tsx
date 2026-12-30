import { useEffect, useRef, useState } from 'react';
import { View, Text, Image, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useNavigation, useRoute, RouteProp, CommonActions } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { KeyboardSafe } from '../components/KeyboardSafe';
import { useOrders } from '../store/orders';
import { useCatalog } from '../store/catalog';
import { useToast } from '../store/toast';
import { ApiRequestError } from '../lib/api';
import { formatMerchant } from '../utils/ecocash';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';
import { RootStackParamList } from '../navigation/types';

const MAX_WIDTH = 560;

/** After EcoCash, the customer uploads a confirmation screenshot. */
export const PaymentPendingScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { orderId } = useRoute<RouteProp<RootStackParamList, 'PaymentPending'>>().params;
  const { colors } = useTheme();
  const order = useOrders((s) => s.orders.find((o) => o.id === orderId));
  const checkPayment = useOrders((s) => s.checkPayment);
  const uploadProof = useOrders((s) => s.uploadProof);
  const merchant = useCatalog((s) => s.ecocashMerchant);
  const showToast = useToast((s) => s.show);

  const [localUri, setLocalUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const mounted = useRef(true);
  const leavingToOrders = useRef(false);
  useEffect(() => () => void (mounted.current = false), []);

  const status = order?.paymentStatus ?? 'pending';

  useEffect(() => {
    if (status === 'paid' && order && !leavingToOrders.current) {
      navigation.reset({ index: 0, routes: [{ name: 'OrderSuccess', params: { orderNumber: order.orderNumber } }] });
    }
  }, [status, order, navigation]);

  const pick = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast('Allow photo access to upload the EcoCash screenshot.', 4000);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.4,
      base64: true,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset?.uri || !asset.base64) {
      if (!result.canceled) showToast('Could not read that screenshot. Please choose it again.', 4000);
      return;
    }
    setLocalUri(asset.uri);
    setImageBase64(asset.base64);
  };

  const submit = async () => {
    if (!imageBase64) {
      showToast('Choose a screenshot of the EcoCash confirmation first.', 4000);
      return;
    }
    setBusy(true);
    try {
      await uploadProof(orderId, imageBase64);
      showToast('Screenshot sent. We will confirm the payment shortly.', 3000);
    } catch (e) {
      showToast(e instanceof ApiRequestError ? e.message : 'Could not upload the screenshot.', 4000);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const openOrders = () =>
    navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Tabs', params: { screen: 'Orders' } }] }));

  const checkStatus = async () => {
    if (checking) return;
    leavingToOrders.current = true;
    setChecking(true);
    try {
      const updated = await checkPayment(orderId);
      if (updated.paymentStatus === 'paid') {
        showToast('Payment confirmed.', 2500);
      } else if (updated.status === 'cancelled') {
        showToast('This order was cancelled.', 3500);
      } else if (updated.paymentStatus === 'failed') {
        showToast('Payment failed. Contact support if you already sent the money.', 4000);
      } else {
        showToast('Still waiting for the shop to confirm your payment.', 3500);
      }
      openOrders();
    } catch (e) {
      leavingToOrders.current = false;
      showToast(e instanceof ApiRequestError ? e.message : 'Could not check payment status. Please try again.', 4000);
    } finally {
      if (mounted.current) setChecking(false);
    }
  };

  const waiting = status === 'pending_verification';
  const amount = order ? `US$${order.total.toFixed(2)}` : '';
  const hasScreenshot = Boolean(localUri);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.inner}>
        <KeyboardSafe>
          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.iconBadge, { backgroundColor: colors.primarySoft }]}>
              <Icon name={waiting ? 'time-outline' : 'image-outline'} size={40} color={colors.primaryText} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>
              {waiting ? 'Payment pending verification' : 'Upload your EcoCash screenshot'}
            </Text>
            <Text style={[styles.message, { color: colors.textMuted }]}>
              {waiting
                ? 'We have your screenshot. The shop will confirm the money arrived, then your order is placed.'
                : 'Send the amount to the EcoCash number below. Then upload a screenshot of the confirmation message.'}
            </Text>

            {order && merchant ? (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.detailRow}>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>Send to</Text>
                  <Text style={[styles.value, { color: colors.text }]}>{formatMerchant(merchant)}</Text>
                </View>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.detailRow}>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>Amount</Text>
                  <Text style={[styles.value, { color: colors.text }]}>{amount}</Text>
                </View>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.detailRow}>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>Reference</Text>
                  <Text style={[styles.value, { color: colors.text }]}>{order.orderNumber}</Text>
                </View>
              </View>
            ) : null}

            {waiting ? (
              <>
                {localUri ? (
                  <Image source={{ uri: localUri }} style={styles.preview} resizeMode="contain" />
                ) : null}
                <Button
                  label={checking ? 'Checking status…' : 'Check status'}
                  icon="refresh"
                  variant="outline"
                  onPress={checkStatus}
                  disabled={checking}
                  style={styles.wide}
                />
              </>
            ) : (
              <>
                <Pressable
                  onPress={pick}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={
                    hasScreenshot ? 'Change EcoCash confirmation screenshot' : 'Choose EcoCash confirmation screenshot'
                  }
                  accessibilityHint="Opens your photo library"
                  accessibilityState={{ disabled: busy }}
                  style={({ pressed }) => [
                    styles.uploadCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: hasScreenshot ? colors.primaryText : colors.borderStrong,
                      borderStyle: hasScreenshot ? 'solid' : 'dashed',
                    },
                    pressed && styles.uploadPressed,
                    busy && styles.uploadBusy,
                  ]}
                >
                  {localUri ? (
                    <>
                      <Image source={{ uri: localUri }} style={styles.uploadPreview} resizeMode="contain" />
                      <View
                        style={[
                          styles.changeTag,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <Icon name="swap-horizontal-outline" size={14} color={colors.primaryText} />
                        <Text style={[styles.changeTagText, { color: colors.primaryText }]}>
                          Change screenshot
                        </Text>
                      </View>
                    </>
                  ) : (
                    <View style={styles.uploadEmpty}>
                      <View style={[styles.uploadIconWell, { backgroundColor: colors.primarySoft }]}>
                        <Icon name="cloud-upload-outline" size={30} color={colors.primaryText} />
                      </View>
                      <Text style={[styles.uploadTitle, { color: colors.text }]}>Tap to choose a screenshot</Text>
                      <Text style={[styles.uploadHint, { color: colors.textMuted }]}>
                        Select your EcoCash confirmation from your photos
                      </Text>
                    </View>
                  )}
                </Pressable>
                <Button
                  label={busy ? 'Uploading screenshot…' : 'Upload the confirmation screenshot'}
                  icon="cloud-upload-outline"
                  onPress={submit}
                  disabled={busy || !imageBase64}
                  style={styles.wide}
                />
              </>
            )}
          </ScrollView>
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
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: font.size.xl,
    fontFamily: font.sansBold,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  message: {
    fontSize: font.size.sm,
    fontFamily: font.sans,
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 360,
  },
  card: {
    alignSelf: 'stretch',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 12,
  },
  divider: { height: StyleSheet.hairlineWidth },
  meta: { fontSize: font.size.xs, fontFamily: font.sansMedium },
  value: { flexShrink: 1, fontSize: font.size.md, fontFamily: font.sansBold, textAlign: 'right' },
  preview: {
    width: '100%',
    height: 240,
    borderRadius: radii.lg,
    marginTop: spacing.md,
  },
  uploadCard: {
    alignSelf: 'stretch',
    minHeight: 218,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    marginTop: spacing.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  uploadBusy: { opacity: 0.6 },
  uploadEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  uploadIconWell: {
    width: 58,
    height: 58,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadTitle: {
    fontSize: font.size.sm,
    fontFamily: font.sansBold,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  uploadHint: {
    fontSize: font.size.xs,
    fontFamily: font.sans,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 250,
  },
  uploadPreview: {
    width: '100%',
    height: 216,
  },
  changeTag: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  changeTagText: { fontSize: 12, fontFamily: font.sansSemi },
  wide: { alignSelf: 'stretch', marginTop: spacing.sm },
});

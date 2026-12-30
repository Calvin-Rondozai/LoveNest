import { View, Text, StyleSheet } from 'react-native';
import { useNavigation, useRoute, RouteProp, CommonActions } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';
import { RootStackParamList } from '../navigation/types';

const formatDate = (date: Date) => date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });

export const OrderSuccessScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { orderNumber } = useRoute<RouteProp<RootStackParamList, 'OrderSuccess'>>().params;
  const today = new Date();
  const estimated = new Date(today);
  estimated.setDate(estimated.getDate() + 2);

  const goToTab = (screen: 'Orders' | 'Home') =>
    navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Tabs', params: { screen } }] }));

  const rows = [
    { label: 'Order Number', value: orderNumber },
    { label: 'Order Date', value: formatDate(today) },
    { label: 'Estimated Delivery', value: formatDate(estimated) },
  ];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.inner}>
        <View style={[styles.check, { backgroundColor: colors.primarySoft }]}>
          <Icon name="checkmark" size={38} color={colors.primaryText} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Order Placed Successfully!</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>Thank you for shopping with LoveNest Gifts.</Text>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {rows.map((row, index) => (
            <View
              key={row.label}
              style={[
                styles.row,
                index < rows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{row.label}</Text>
              <Text style={[styles.rowValue, { color: colors.text }]}>{row.value}</Text>
            </View>
          ))}
        </View>

        <Button label="Track My Order" onPress={() => goToTab('Orders')} style={styles.trackButton} />
        <Button
          label="Continue Shopping"
          icon=""
          variant="outline"
          onPress={() => goToTab('Home')}
          style={styles.shopButton}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  check: {
    width: 84,
    height: 84,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { fontSize: font.size.xl, fontFamily: font.sansBold, textAlign: 'center', letterSpacing: -0.4 },
  subtitle: {
    fontSize: font.size.sm,
    fontFamily: font.sans,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  card: {
    width: '100%',
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 14,
  },
  rowLabel: { fontSize: font.size.xs, fontFamily: font.sans },
  rowValue: { fontSize: font.size.sm, fontFamily: font.sansBold },
  trackButton: { width: '100%', marginBottom: spacing.sm },
  shopButton: { width: '100%' },
});

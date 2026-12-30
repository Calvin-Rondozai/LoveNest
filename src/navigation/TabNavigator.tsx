import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { CommonActions } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { HomeScreen } from '../screens/HomeScreen';
import { CategoriesScreen } from '../screens/CategoriesScreen';
import { OrdersScreen } from '../screens/OrdersScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { useCart } from '../store/cart';
import { useTheme } from '../context/ThemeContext';
import { font } from '../theme';
import { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

const TAB_BAR_MAX_WIDTH = 332;
const TAB_BAR_HORIZONTAL_MARGIN = 24;
const COMPACT_TAB_BAR_HORIZONTAL_MARGIN = 20;
const COMPACT_SCREEN_WIDTH = 375;
const TAB_BAR_HEIGHT = 54;
const TAB_BAR_RADIUS = 27;
const TAB_BAR_BOTTOM_GAP = 10;
const TAB_ROW_PADDING_HORIZONTAL = 2;
const TAB_ROW_PADDING_VERTICAL = 4;
const PILL_RADIUS = 23;
const ICON_SIZE = 21;
const ICON_LABEL_GAP = 2;
const ACTIVE_PILL_HORIZONTAL_PADDING = 7;
const TAB_ANIMATION_DURATION = 280;
const LABEL_ANIMATION_DURATION = 200;
const MIN_INACTIVE_WIDTH = 44;
const COMPACT_MIN_INACTIVE_WIDTH = 38;

type TabInfo = {
  name: keyof TabParamList;
  label: string;
  icon: string;
  activeIcon: string;
};

const TABS: readonly TabInfo[] = [
  { name: 'Home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { name: 'Categories', label: 'Categories', icon: 'grid-outline', activeIcon: 'grid' },
  { name: 'CartTab', label: 'Cart', icon: 'cart-outline', activeIcon: 'cart' },
  { name: 'Orders', label: 'Orders', icon: 'heart-outline', activeIcon: 'heart' },
  { name: 'Profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

// Used only until the hidden measurement row reports the real Poppins widths.
const FALLBACK_LABEL_WIDTHS: Record<string, number> = {
  Home: 33,
  Categories: 61,
  Cart: 26,
  Orders: 39,
  Profile: 39,
};

const getLabelWidth = (labelWidths: Record<string, number>, name: string) =>
  labelWidths[name] ?? FALLBACK_LABEL_WIDTHS[name] ?? 40;

const getTargetWidths = (
  activeIndex: number,
  labelWidths: Record<string, number>,
  rowWidth: number,
) => {
  const activeTab = TABS[activeIndex] ?? TABS[0];
  const labelWidth = getLabelWidth(labelWidths, activeTab.name);
  const contentWidth = ICON_SIZE + ICON_LABEL_GAP + labelWidth;
  const desiredActiveWidth = contentWidth + ACTIVE_PILL_HORIZONTAL_PADDING * 2;
  const minInactiveWidth = rowWidth < 290 ? COMPACT_MIN_INACTIVE_WIDTH : MIN_INACTIVE_WIDTH;
  const maxActiveWidth = rowWidth - minInactiveWidth * (TABS.length - 1);
  const activeWidth = Math.min(desiredActiveWidth, Math.max(contentWidth, maxActiveWidth));
  const inactiveCount = TABS.length - 1;
  const inactiveWidth = Math.max(0, (rowWidth - activeWidth) / inactiveCount);

  return TABS.map((_, index) => (index === activeIndex ? activeWidth : inactiveWidth));
};

const getHorizontalMargin = (windowWidth: number) =>
  windowWidth < COMPACT_SCREEN_WIDTH ? COMPACT_TAB_BAR_HORIZONTAL_MARGIN : TAB_BAR_HORIZONTAL_MARGIN;

const CartIcon = ({
  color,
  size,
  focused,
  dotColor,
}: {
  color: string;
  size: number;
  focused: boolean;
  dotColor: string;
}) => {
  const count = useCart((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  return (
    <View style={styles.iconWrapper}>
      <Icon name={focused ? 'cart' : 'cart-outline'} color={color} size={size} />
      {count > 0 ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
    </View>
  );
};

const NoopScreen = () => null;

type FloatingTabBarProps = BottomTabBarProps & {
  bottomInset: number;
};

const FloatingTabBar = ({
  state,
  descriptors,
  navigation,
  bottomInset,
}: FloatingTabBarProps) => {
  const { colors, mode } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const horizontalMargin = getHorizontalMargin(windowWidth);
  const barWidth = Math.max(0, Math.min(windowWidth - horizontalMargin * 2, TAB_BAR_MAX_WIDTH));
  const barLeft = (windowWidth - barWidth) / 2;
  const rowWidth = Math.max(0, barWidth - TAB_ROW_PADDING_HORIZONTAL * 2);

  const [labelWidths, setLabelWidths] = useState<Record<string, number>>(FALLBACK_LABEL_WIDTHS);
  const targetWidths = getTargetWidths(state.index, labelWidths, rowWidth);
  const measurementKey = TABS.map((tab) => getLabelWidth(labelWidths, tab.name)).join('|');

  const widthValuesRef = useRef<Animated.Value[] | null>(null);
  if (!widthValuesRef.current) {
    widthValuesRef.current = TABS.map((_, index) => new Animated.Value(targetWidths[index]));
  }
  const widthValues = widthValuesRef.current;

  const progressValuesRef = useRef<Animated.Value[] | null>(null);
  if (!progressValuesRef.current) {
    progressValuesRef.current = TABS.map(
      (_, index) => new Animated.Value(index === state.index ? 1 : 0),
    );
  }
  const progressValues = progressValuesRef.current;

  useEffect(() => {
    widthValues.forEach((value, index) => {
      value.stopAnimation();
      Animated.timing(value, {
        toValue: targetWidths[index],
        duration: TAB_ANIMATION_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    });
    progressValues.forEach((value, index) => {
      value.stopAnimation();
      Animated.timing(value, {
        toValue: index === state.index ? 1 : 0,
        duration: LABEL_ANIMATION_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    });
  }, [state.index, rowWidth, measurementKey]);

  const handleLabelLayout = (name: string, width: number) => {
    const measured = Math.ceil(width);
    if (!Number.isFinite(measured) || measured <= 0) return;
    setLabelWidths((prev) =>
      Math.abs((prev[name] ?? 0) - measured) <= 0.5 ? prev : { ...prev, [name]: measured },
    );
  };

  const inactiveTint = colors.textTertiary;
  const shadowOpacity = mode === 'dark' ? 0.35 : 0.1;

  return (
    <View
      style={[
        styles.floatingContainer,
        {
          left: barLeft,
          width: barWidth,
          bottom: bottomInset + TAB_BAR_BOTTOM_GAP,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.shadow,
          shadowOpacity,
        },
      ]}
    >
      <View
        style={styles.measureRow}
        pointerEvents="none"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {TABS.map((tab) => (
          <Text
            key={`measure-${tab.name}`}
            style={styles.tabLabel}
            onLayout={(event) => handleLabelLayout(tab.name, event.nativeEvent.layout.width)}
          >
            {tab.label}
          </Text>
        ))}
      </View>

      <View style={styles.tabRow}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const tabInfo = TABS.find((tab) => tab.name === route.name) ?? TABS[index] ?? TABS[0];
          const options = descriptors[route.key]?.options ?? {};
          const labelWidth = getLabelWidth(labelWidths, tabInfo.name);
          const progress = progressValues[index];
          const labelClipWidth = progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, labelWidth],
          });
          const labelClipMargin = progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, ICON_LABEL_GAP],
          });
          const labelOpacity = progress.interpolate({
            inputRange: [0, 0.35, 1],
            outputRange: [0, 0, 1],
          });
          const iconColor = focused ? colors.primaryText : inactiveTint;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.dispatch({
                ...CommonActions.navigate(route.name, route.params),
                target: state.key,
              });
            }
          };

          const onLongPress = () => {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          };

          return (
            <Animated.View
              key={route.key}
              style={[styles.tabSlot, { width: widthValues[index] }]}
            >
              <Pressable
                onPress={onPress}
                onLongPress={onLongPress}
                style={({ pressed }) => [styles.tabButton, pressed && styles.tabPressed]}
                accessibilityRole="button"
                accessibilityLabel={options.tabBarAccessibilityLabel ?? tabInfo.label}
                accessibilityState={{ selected: focused }}
                hitSlop={6}
              >
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.activePill,
                    { backgroundColor: colors.primarySoft, opacity: progress },
                  ]}
                />
                <View style={styles.tabContent}>
                  <View style={styles.iconWrapper}>
                    {tabInfo.name === 'CartTab' ? (
                      <CartIcon
                        color={iconColor}
                        size={ICON_SIZE}
                        focused={focused}
                        dotColor={colors.primary}
                      />
                    ) : (
                      <Icon
                        name={focused ? tabInfo.activeIcon : tabInfo.icon}
                        color={iconColor}
                        size={ICON_SIZE}
                      />
                    )}
                  </View>
                  <Animated.View
                    style={[
                      styles.labelClip,
                      {
                        width: labelClipWidth,
                        marginLeft: labelClipMargin,
                        opacity: labelOpacity,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.tabLabel, { width: labelWidth, color: iconColor }]}
                    >
                      {tabInfo.label}
                    </Text>
                  </Animated.View>
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_RADIUS,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
    elevation: 12,
  },
  measureRow: {
    position: 'absolute',
    left: 0,
    top: 0,
    flexDirection: 'row',
    opacity: 0,
  },
  tabRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: TAB_ROW_PADDING_HORIZONTAL,
    paddingVertical: TAB_ROW_PADDING_VERTICAL,
  },
  tabSlot: {
    height: '100%',
    borderRadius: PILL_RADIUS,
    overflow: 'hidden',
  },
  tabButton: {
    flex: 1,
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPressed: { opacity: 0.62 },
  activePill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: PILL_RADIUS,
  },
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  iconWrapper: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelClip: {
    height: '100%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tabLabel: {
    fontSize: 11,
    fontFamily: font.sansSemi,
  },
  dot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});

export const TabNavigator = () => {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarLabel: TABS.find((tab) => tab.name === route.name)?.label ?? route.name,
      })}
      tabBar={(props) => <FloatingTabBar {...props} bottomInset={insets.bottom} />}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Categories" component={CategoriesScreen} />
      <Tab.Screen
        name="CartTab"
        component={NoopScreen}
        options={{ title: 'Cart' }}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.getParent()?.navigate('Cart');
          },
        })}
      />
      <Tab.Screen name="Orders" component={OrdersScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

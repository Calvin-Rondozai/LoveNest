import { useRef, useState } from 'react';
import { View, Text, Image, Pressable, Animated, FlatList, StyleSheet, useWindowDimensions, ViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { useOnboarding } from '../store/onboarding';
import { useTheme } from '../context/ThemeContext';
import { font, radii, spacing } from '../theme';

type Slide = { key: string; icon?: string; title: string; script: string; body: string };

const SLIDES: Slide[] = [
  {
    key: 'welcome',
    title: 'Gifts for',
    script: 'Every Moment',
    body: 'Discover thoughtful gifts for birthdays, anniversaries and every special moment in between.',
  },
  {
    key: 'personal',
    icon: 'gift-outline',
    title: 'Made Personal,',
    script: 'Sent with Love',
    body: 'Pick the perfect gift, add a heartfelt message, and we will wrap it with care.',
  },
  {
    key: 'delivery',
    icon: 'car-outline',
    title: 'Fast & Safe',
    script: 'Delivery',
    body: 'Pay with EcoCash, and track every order right to their door.',
  },
];

const MAX_CONTENT_WIDTH = 560;

export const OnboardingScreen = () => {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const slideWidth = Math.min(width, MAX_CONTENT_WIDTH);
  const complete = useOnboarding((s) => s.complete);
  const listRef = useRef<FlatList<Slide>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [index, setIndex] = useState(0);
  const isLast = index === SLIDES.length - 1;

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }).current;

  const next = () => (isLast ? complete() : listRef.current?.scrollToIndex({ index: index + 1, animated: true }));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.topBar}>
        <Text style={[styles.brand, { color: colors.text }]}>
          Love<Text style={{ color: colors.primaryText }}>Nest</Text>
        </Text>
        {!isLast ? (
          <Pressable
            onPress={complete}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
            style={({ pressed }) => [styles.skipButton, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.skip, { color: colors.textMuted }]}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.listWrap}>
        <Animated.FlatList
          ref={listRef}
          data={SLIDES}
          keyExtractor={(s) => s.key}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          style={{ width: slideWidth }}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
          getItemLayout={(_, i) => ({ length: slideWidth, offset: slideWidth * i, index: i })}
          renderItem={({ item }) => (
            <View style={[styles.slide, { width: slideWidth }]}>
              <View style={[styles.artOuter, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                <View style={[styles.artInner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {item.icon ? (
                    <View style={[styles.iconDisc, { backgroundColor: colors.primary }]}>
                      <Icon name={item.icon} size={52} color={colors.onPrimary} />
                    </View>
                  ) : (
                    <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
                  )}
                </View>
                <View style={[styles.floatHeart, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Icon name="heart" size={18} color={colors.primaryText} />
                </View>
              </View>

              <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
              <Text style={[styles.script, { color: colors.primaryText }]}>{item.script}</Text>
              <Text style={[styles.body, { color: colors.textMuted }]}>{item.body}</Text>
            </View>
          )}
        />
      </View>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => {
            const inputRange = [(i - 1) * slideWidth, i * slideWidth, (i + 1) * slideWidth];
            const dotWidth = scrollX.interpolate({ inputRange, outputRange: [8, 24, 8], extrapolate: 'clamp' });
            const opacity = scrollX.interpolate({ inputRange, outputRange: [0.35, 1, 0.35], extrapolate: 'clamp' });
            return <Animated.View key={s.key} style={[styles.dot, { width: dotWidth, opacity, backgroundColor: colors.primary }]} />;
          })}
        </View>
        <Button label={isLast ? 'Get Started' : 'Next'} onPress={next} />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    minHeight: 44,
  },
  brand: { fontSize: font.size.lg, fontFamily: font.sansBold, letterSpacing: -0.3 },
  skipButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  skip: { fontSize: font.size.sm, fontFamily: font.sansSemi },
  listWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  artOuter: {
    width: 232,
    height: 232,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  artInner: {
    width: 168,
    height: 168,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDisc: { width: 108, height: 108, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 116, height: 116 },
  floatHeart: {
    position: 'absolute',
    top: 20,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: font.size.xl, fontFamily: font.sansBold, textAlign: 'center', letterSpacing: -0.4 },
  script: { fontFamily: font.script, fontSize: font.size.xxl, textAlign: 'center', marginTop: -4, marginBottom: spacing.md },
  body: { fontSize: font.size.sm, fontFamily: font.sans, textAlign: 'center', lineHeight: 22, maxWidth: 310 },
  footer: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  dot: { height: 8, borderRadius: radii.pill },
});

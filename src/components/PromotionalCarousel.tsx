import { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  FlatList,
  useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { font, spacing, radii, PromoTone } from '../theme';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';

const BANNER_HEIGHT = 204;
const BANNER_MAX_WIDTH = 680;
const AUTO_SCROLL_INTERVAL = 4500;

// Static image requires - React Native requires static paths
const img1 = require('../../assets/img/1.png');
const img2 = require('../../assets/img/2.png');
const img3 = require('../../assets/img/3.png');

interface Slide {
  id: string;
  image: typeof img1;
  badge: string;
  title: string;
  subtitle?: string;
  categoryId?: string;
  tone: PromoTone;
}

const slides: Slide[] = [
  {
    id: 'first_purchase_offer',
    image: img1,
    badge: 'Limited Offer',
    title: 'First Purchase Enjoy\nSpecial Offer',
    subtitle: 'First Purchase Offer',
    categoryId: 'all',
    tone: 'rose',
  },
  {
    id: 'gift_for_him',
    image: img2,
    badge: 'Gifts for Him',
    title: 'Make His Day\nSpecial',
    subtitle: 'Gifts for Him',
    categoryId: 'romance',
    tone: 'plum',
  },
  {
    id: 'gifts_for_kids',
    image: img3,
    badge: 'Little Surprises',
    title: 'Make Every Moment\na Happy Memory',
    subtitle: 'Gifts for Kids',
    categoryId: 'toys',
    tone: 'amber',
  },
];

export const PromotionalCarousel = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { width: windowWidth } = useWindowDimensions();
  const bannerWidth = Math.max(240, Math.min(windowWidth, BANNER_MAX_WIDTH) - spacing.md * 2);
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollRef = useRef<FlatList<Slide>>(null);
  const compact = bannerWidth < 320;

  const handlePress = (slide: Slide) => {
    if (slide.categoryId) {
      navigation.navigate('Tabs', { screen: 'Categories', params: { categoryId: slide.categoryId, ts: Date.now() } });
    } else {
      navigation.navigate('Tabs', { screen: 'Categories', params: { categoryId: 'all', ts: Date.now() } });
    }
  };

  const goTo = (index: number) => {
    const nextIndex = ((index % slides.length) + slides.length) % slides.length;
    scrollRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    setCurrentIndex(nextIndex);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      goTo(currentIndex + 1);
    }, AUTO_SCROLL_INTERVAL);
    return () => clearInterval(timer);
    // Reset the timer whenever the visible slide changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, bannerWidth]);

  const onMomentumScrollEnd = (event: { nativeEvent: { contentOffset: { x: number } } }) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / bannerWidth);
    setCurrentIndex(Math.max(0, Math.min(slides.length - 1, index)));
  };

  const renderItem = ({ item }: { item: Slide }) => {
    const tone = colors.promo[item.tone];
    return (
      <Pressable
        onPress={() => handlePress(item)}
        accessibilityRole="button"
        accessibilityLabel={`${item.badge}. ${item.title.replace(/\n/g, ' ')}. Shop now.`}
        style={({ pressed }) => [
          { width: bannerWidth },
          pressed && styles.slidePressed,
        ]}
        hitSlop={4}
      >
        <View
          style={[
            styles.banner,
            {
              width: bannerWidth,
              backgroundColor: tone.bg,
              borderColor: tone.border,
              shadowColor: colors.shadow,
            },
          ]}
        >
          <View style={[styles.decorLarge, { backgroundColor: tone.decor }]} />
          <View style={[styles.decorSmall, { backgroundColor: tone.decor }]} />

          <View style={styles.contentWrapper}>
            <View style={[styles.badge, { backgroundColor: tone.badgeBg }]}>
              <Text style={[styles.badgeText, { color: tone.badgeText }]} numberOfLines={1}>
                {item.badge}
              </Text>
            </View>
            <Text
              style={[
                styles.title,
                compact && styles.titleCompact,
                { color: tone.text },
              ]}
              numberOfLines={3}
            >
              {item.title}
            </Text>
            <View style={[styles.button, { backgroundColor: colors.imageButton, shadowColor: colors.shadow }]}>
              <Text style={[styles.buttonText, { color: colors.imageButtonText }]}>Shop Now</Text>
              <View style={[styles.buttonIcon, { backgroundColor: colors.imageButtonIconBg }]}>
                <MaterialCommunityIcons name="arrow-top-right" size={16} color={colors.primaryText} />
              </View>
            </View>
          </View>

          <View style={styles.imageWrapper} pointerEvents="none">
            <Image source={item.image} style={styles.image} resizeMode="contain" />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        ref={scrollRef}
        data={slides}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={bannerWidth}
        decelerationRate="fast"
        disableIntervalMomentum
        bounces={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={(_, index) => ({
          length: bannerWidth,
          offset: bannerWidth * index,
          index,
        })}
        style={styles.list}
      />
      <View style={styles.indicators}>
        {slides.map((slide, index) => {
          const active = index === currentIndex;
          return (
            <Pressable
              key={slide.id}
              onPress={() => goTo(index)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Go to slide ${index + 1} of ${slides.length}`}
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.indicatorHit, pressed && styles.indicatorPressed]}
            >
              <View
                style={[
                  styles.indicator,
                  {
                    width: active ? 20 : 6,
                    backgroundColor: active ? colors.primary : colors.borderStrong,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: BANNER_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  list: {
    width: '100%',
  },
  slidePressed: { opacity: 0.93 },
  banner: {
    height: BANNER_HEIGHT,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
    flexDirection: 'row',
    position: 'relative',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  decorLarge: {
    position: 'absolute',
    top: -46,
    right: -34,
    width: 132,
    height: 132,
    borderRadius: 66,
  },
  decorSmall: {
    position: 'absolute',
    bottom: -34,
    left: 90,
    width: 78,
    height: 78,
    borderRadius: 39,
  },
  contentWrapper: {
    width: '58%',
    paddingLeft: 18,
    paddingRight: 2,
    paddingVertical: 14,
    justifyContent: 'center',
    zIndex: 1,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    paddingVertical: 3,
    borderRadius: radii.pill,
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: font.script,
  },
  title: {
    fontSize: 21,
    lineHeight: 26,
    fontFamily: font.sansBold,
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  titleCompact: {
    fontSize: 18,
    lineHeight: 22,
    marginBottom: 10,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    height: 38,
    borderRadius: 19,
    paddingLeft: 14,
    paddingRight: 5,
    gap: 8,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  buttonText: {
    fontSize: 13,
    fontFamily: font.sansBold,
    letterSpacing: -0.1,
  },
  buttonIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapper: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingTop: 10,
    paddingRight: 6,
    zIndex: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    gap: 0,
  },
  indicatorHit: {
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  indicatorPressed: { opacity: 0.65 },
  indicator: {
    height: 6,
    borderRadius: 3,
  },
});

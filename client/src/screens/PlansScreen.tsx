import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Screen from '../components/Screen';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';



const plans = [
  {
    price: '₹499',
    label: 'PREMIUM PLAN',
    popular: true,
    features: [
      'Unlimited swipes',
      'Higher interest limit',
      'See who liked you',
      'Advanced filters',
      'Rewind swipe',
      'Ad-free experience',
      'Monthly profile boost',
      'Priority discovery',
    ],
    button: 'Upgrade to Premium',
    bg: ['#3B0A4E', '#631C87'],
  },
  {
    price: '₹999',
    label: 'PRO PLAN',
    popular: false,
    features: [
      'Unlimited interests',
      'Featured profile badge',
      'Global discovery',
      'Profile analytics',
      'Revenue visibility',
    ],
    button: 'Upgrade to Pro',
    bg: ['#181829', '#631C87'],
  },
  {
    price: 'Free', label: 'FREE PLAN', popular: false,
    features: ['Profile creation', 'Limited swipes', 'Limited interests', 'Receive interests', 'Accept or reject interests', 'Chat after a match', 'Blurred likes', 'Ads enabled'],
    button: 'Get started', bg: ['#171021', '#35203D'],
  },
];

export default function PlansScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen>
        {/* Header */}
        <View style={styles.headerWrap}>
          <TouchableOpacity
            style={styles.headerBack}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Icon
              name="chevron-left"
              size={28}
              color="#FFFFFF"
            />
          </TouchableOpacity>
          <Text style={styles.header}>
            Choose The Plan That{'\n'}Matches Your Intent
          </Text>
          <Text style={styles.subHeader}>
            Plan preview · Purchases are unavailable.
          </Text>
        </View>
        {/* Plans */}
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ alignItems: 'center', paddingBottom: 42 }}
        >
          {plans.map((plan, idx) => (
            <PlanCard key={idx} plan={plan} />
          ))}
        </ScrollView>
    </Screen>
  );
}

function PlanCard({ plan }: {plan:(typeof plans)[number]}) {
  return (
    <LinearGradient
      colors={plan.bg}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={styles.card}
    >
      {/* Most Popular */}
      {plan.popular && (
        <View style={styles.popularBadge}>
          <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
        </View>
      )}
      {/* Card pattern image overlay */}
      <Image
        source={require('../assets/images/card-patteren.png')}
        style={styles.cardPattern}
        resizeMode="contain"
      />
      {/* Price */}
      <Text style={styles.price}>
        {plan.price}
        {plan.price !== 'Free' && <Text style={styles.perMonth}> /month</Text>}
      </Text>
      {/* Label */}
      <Text style={styles.planLabel}>{plan.label}</Text>
      {/* Description */}
      <Text style={styles.planDesc}>
        {plan.popular
          ? "Designed for users actively looking to build or join startups."
          : plan.price === "Free" ? "Create your profile and discover people." : "Maximum visibility and deeper insights for faster decisions."}
      </Text>
      {/* Features */}
      <View style={{ marginTop: 20, marginBottom: 20 }}>
        {plan.features.map((feature, i) => (
          <View style={styles.featureRow} key={i}>
            <Icon
              name="check-circle"
              size={20}
              color="#B762FE"
              style={{ marginRight: 9 }}
            />
            <Text style={styles.featureText}>{feature}</Text>
          </View>
        ))}
      </View>
      {/* Button */}
      <TouchableOpacity disabled accessibilityRole="button" accessibilityState={{disabled:true}} style={styles.upgradeBtn}>
        <LinearGradient
          colors={['#A23AFF', '#DD39E7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.upgradeBtnGradient}
        >
          <Text style={styles.upgradeBtnText}>{plan.button}</Text>
        </LinearGradient>
      </TouchableOpacity>

    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1
  },
  headerWrap: {
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 8,
    marginBottom: 6,
    position: 'relative',
  },
  headerBack: {
    position: 'absolute',
    left: 18,
    top: 8,
    zIndex: 2,
    padding: 6,
    borderRadius: 18,
  },
  header: {
    color: '#fff',
    fontSize: 22,
    fontFamily: 'ZenDots-Regular',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: 0.3,
    marginTop: 6,
  },
  subHeader: {
    color: '#E0D6FB',
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    opacity: 0.76,
    textAlign: 'center',
    marginBottom: 2,
    letterSpacing: 0.13,
  },
  card: {
    width: '91%', maxWidth: 520,
    borderRadius: 28,
    marginBottom: 26,
    padding: 24,
    shadowColor: '#480057',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.19,
    shadowRadius: 21,
    elevation: 9,
    position: 'relative',
    overflow: 'hidden',
    marginTop: 10,
  },
  popularBadge: {
    position: 'absolute',
    top: 17,
    alignSelf: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 19,
    paddingVertical: 4,
    borderRadius: 15,
    zIndex: 9,
  },
  popularBadgeText: {
    color: '#631C87',
    fontFamily: 'Inter-Bold',
    fontSize: 13.5,
    letterSpacing: 0.8,
  },
  price: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 38,
    marginTop: 30,
    marginBottom: 0,
    letterSpacing: 0.5,
  },
  perMonth: {
    fontFamily: 'Inter-Regular',
    color: '#fff',
    fontSize: 18,
    opacity: 0.74,
  },
  planLabel: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 19,
    letterSpacing: 0.7,
    marginTop: 2,
    marginBottom: 4,
  },
  planDesc: {
    color: '#fff',
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    opacity: 0.8,
    marginBottom: 5,
    marginTop: 1,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 7,
  },
  featureText: {
    color: '#fff',
    fontFamily: 'Inter-Regular',
    fontSize: 15.3,
    letterSpacing: 0.14,
  },
  upgradeBtn: {
    marginTop: 7,
    marginBottom: 9,
    borderRadius: 13,
    overflow: 'hidden',
  },
  upgradeBtnGradient: {
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 13,
  },
  upgradeBtnText: {
    color: '#fff',
    fontSize: 17,
    fontFamily: 'Inter-Bold',
    letterSpacing: 0.8,
  },
  cancelAnytime: {
    color: '#fff',
    textAlign: 'center',
    opacity: 0.62,
    marginTop: 4,
    fontSize: 13.5,
    fontFamily: 'Inter-Regular',
    textDecorationLine: 'underline',
  },
  // Card pattern image overlay (replaces line art)
  cardPattern: {
    position: 'absolute',
    right: -110,
    bottom: 0,
    width: '100%',
    height: '100%',
    opacity: 0.45,
    top: 0,
  },
});

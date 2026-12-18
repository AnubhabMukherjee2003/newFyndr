import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Screen from '../components/Screen';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';



export default function SubscriptionHistoryScreen({ navigation }:NativeStackScreenProps<RootStackParamList,'SubscriptionHistoryScreen'>) {
  // Example data (replace with real API or context data)
  const currentPlan = {
    name: "Premium Founder",
    billingCycle: "Monthly",
    nextBillingDate: "12 Oct 2025",
    amount: "₹499 / month",
    status: "Active",
  };

  const history = [
    {
      planName: "Premium Founder",
      period: "12 Sep 2025 – 12 Oct 2025",
      amount: "₹499",
      paid: true,
      id: 1,
    },
    {
      planName: "Premium Trial",
      period: "7 days",
      amount: "Free",
      paid: true,
      id: 2,
    },
  ];

  return (
    <Screen scroll>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity accessibilityLabel="Back" accessibilityRole="button" onPress={() => navigation.goBack()}>
              <Icon
                name="chevron-left"
                size={28}
                color="#FFFFFF"
              />
            </TouchableOpacity>
            <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1, paddingLeft: 28 }}>
              <Text style={styles.titleCenter}>SUBSCRIPTION</Text>
              <Text style={styles.titleCenter}>HISTORY</Text>
            </View>
            <View style={{ width: 28 }} />
          </View>
          <View style={styles.divider} />

          <Text style={styles.preview}>Design preview · Example billing records</Text>

          <View style={styles.card}>
            <View style={styles.currentPlanBadge}>
              <Text style={styles.currentPlanBadgeText}>Current Plan</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', position: 'absolute', top: 18, right: 18 }}>
              <View style={styles.activeDot} />
              <Text style={styles.activeStatus}>Active</Text>
            </View>
            <Text style={styles.planLabel}>PLAN NAME</Text>
            <Text style={styles.planName}>{currentPlan.name}</Text>
            <View style={{ flexDirection: 'row', marginTop: 8, marginBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>BILLING CYCLE</Text>
                <Text style={styles.infoValue}>{currentPlan.billingCycle}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>NEXT BILLING DATE</Text>
                <Text style={styles.infoValue}>{currentPlan.nextBillingDate}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>AMOUNT</Text>
                <Text style={styles.infoValue}>{currentPlan.amount}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={()=>navigation.navigate('PlansScreen')} accessibilityRole="button" style={{ alignSelf: 'flex-end' }}>
              <Text style={styles.manageText}>View plans</Text>
            </TouchableOpacity>
          </View>

          {/* History */}
          <Text style={styles.sectionTitle}>Subscription History List</Text>
          <View style={{ paddingBottom: 30 }}>
            {history.map(item => (
              <View style={styles.card} key={item.id}>
                <Text style={styles.planLabel}>PLAN NAME</Text>
                <Text style={styles.planName}>{item.planName}</Text>
                <View style={{ flexDirection: 'row', marginTop: 8, marginBottom: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>BILLING PERIOD</Text>
                    <Text style={styles.infoValue}>{item.period}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>AMOUNT</Text>
                    <Text style={styles.infoValue}>{item.amount}</Text>
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'flex-start' }}>
                    <View style={styles.paidBadge}>
                      <Text style={styles.paidText}>PAID</Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity disabled accessibilityRole="button" accessibilityState={{disabled:true}}>
                  <Text style={styles.downloadInvoice}>Download Invoice</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview:{color:'#E8AFDD',fontSize:14,textAlign:'center',marginBottom:16},
  container: {
    flex: 1,
    paddingTop: 34,
    paddingHorizontal: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 8,
  },
  title: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 24,
    textAlign: 'center',
    letterSpacing: 1,
    lineHeight: 30,
    marginLeft: -28, // To visually center title between arrow and placeholder
  },
  titleCenter: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 24,
    textAlign: 'center',
    letterSpacing: 1,
    lineHeight: 30,
  },
  divider: {
    width: '94%',
    height: 1,
    backgroundColor: '#33275D',
    alignSelf: 'center',
    marginVertical: 16,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
    marginLeft: 26,
    marginTop: 0,
  },
  currentPlanBadge: {
    backgroundColor: '#7B21D8',
    paddingHorizontal: 22,
    paddingVertical: 7,
    borderRadius: 18,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    elevation: 4,
    position: 'absolute',
    top: -12,
    left: 18,
  },
  currentPlanBadgeText: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 15,
  },
  activeStatus: {
    color: '#33DD59',
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    marginLeft: 4,

  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#33DD59',
    marginRight: 6,
  },
  card: {
    backgroundColor: 'rgba(34,20,60,0.93)',
    borderRadius: 18,
    marginHorizontal: 18,
    marginVertical: 10,
    padding: 18,
    shadowColor: '#000',
    elevation: 6,
  },
  planLabel: {
    color: '#CFC5E5',
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    marginBottom: 1,
    marginTop: 15,
  },
  planName: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 17,
    marginBottom: 6,
  },
  infoLabel: {
    color: '#8A80A3',
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    marginBottom: 1,
  },
  infoValue: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 15,
    marginBottom: 3,
  },
  manageText: {
    color: '#B44BFF',
    fontFamily: 'Inter-Bold',
    fontSize: 15,
    marginTop: 7,
  },
  paidBadge: {
    backgroundColor: '#19DE76',
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 4,
    alignSelf: 'flex-end',
    marginTop: 1,
  },
  paidText: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 12,
  },
  sectionTitle: {
    color: '#fff',
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    marginTop: 8,
    marginBottom: 0,
    marginLeft: 26,
  },
  downloadInvoice: {
    color: '#CB43FF',
    fontFamily: 'ZenDots-Regular',
    fontSize: 14,
    marginTop: 5,
    textDecorationLine: 'underline',
  },
});

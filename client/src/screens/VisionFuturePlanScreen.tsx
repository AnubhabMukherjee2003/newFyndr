import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ViewStyle, ActivityIndicator, Alert } from 'react-native';
import SelectionModal from '../components/SelectionModal';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Background from '../components/Background';
import AuthHeader from '../components/AuthHeader';
import Screen from '../components/Screen';
import apiService from '../services/api';

const REVENUE_STATUS = ['Pre-revenue', 'Revenue-generating', 'Profitable'];
const REVENUE_RANGE = ['<$10K', '$10K-$100K', '$100K-$1M', '>$1M'];
const PRICING_MODEL = ['Subscription', 'One-time', 'Freemium', 'Other'];
const FUNDING_STATUS = ['Bootstrapped', 'Angel', 'VC', 'Crowdfunded', 'Other'];

export default function VisionFuturePlanScreen({ navigation }: { navigation: any }) {
  // Inputs
  const [vision, setVision] = useState('');
  const [shortTerm, setShortTerm] = useState('');
  const [longTerm, setLongTerm] = useState('');
  // Revenue
  const [revenueStatus, setRevenueStatus] = useState<string | null>(null);
  const [revenueRange, setRevenueRange] = useState<string | null>(null);
  const [pricingModel, setPricingModel] = useState<string | null>(null);
  const [fundingStatus, setFundingStatus] = useState<string | null>(null);

  // Modals
  const [modal, setModal] = useState<null | string>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiService.getMyVisionFuturePlan().then(data => {
      if (data) {
        setVision(data.vision ?? '');
        setShortTerm(data.shortTerm ?? '');
        setLongTerm(data.longTerm ?? '');
        setRevenueStatus(data.revenueStatus ?? null);
        setRevenueRange(data.revenueRange ?? null);
        setPricingModel(data.pricingModel ?? null);
        setFundingStatus(data.fundingStatus ?? null);
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleNext = async () => {
    setSaving(true);
    try {
      await apiService.saveMyVisionFuturePlan({
        vision: vision.trim(),
        shortTerm: shortTerm.trim(),
        longTerm: longTerm.trim(),
        revenueStatus: revenueStatus ?? undefined,
        revenueRange: revenueRange ?? undefined,
        pricingModel: pricingModel ?? undefined,
        fundingStatus: fundingStatus ?? undefined,
      });
      navigation.navigate('WebsiteLinksScreen');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll>
        <ActivityIndicator size="large" color="#A445FF" style={{ marginTop: 80 }} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <AuthHeader showBack />
          <Text style={{
            color: '#fff', fontFamily: 'ZenDots-Regular', fontSize: 28,
            textAlign: 'center', marginBottom: 14,
          }}>
            Vision & Future Plan
          </Text>

          <Text style={labelStyle}>1-2 year vision</Text>
          <TextInput style={inputStyle} placeholder="Where do you want this to go?" placeholderTextColor="#A99ED5" value={vision} onChangeText={setVision} />

          <Text style={labelStyle}>Short-term goal (next 6 months)</Text>
          <TextInput style={inputStyle} placeholder="Describe" placeholderTextColor="#A99ED5" value={shortTerm} onChangeText={setShortTerm} />

          <Text style={labelStyle}>Long-term ambition</Text>
          <TextInput style={inputStyle} placeholder="Describe" placeholderTextColor="#A99ED5" value={longTerm} onChangeText={setLongTerm} />

          {/* Revenue Info */}
          <Text style={{ ...labelStyle, marginTop: 14, fontFamily: 'Inter-Bold' }}>Revenue Info</Text>

          <Text style={labelStyle}>Revenue status</Text>
          <TouchableOpacity onPress={() => setModal('Revenue status')} activeOpacity={0.7}>
            <View style={selectInputStyle}>
              <Text style={{ color: revenueStatus ? '#fff' : '#A99ED5', fontFamily: 'Inter-Regular', fontSize: 15 }}>
                {revenueStatus || 'Select option'}
              </Text>
              <Icon name="chevron-down" size={19} color="#A99ED5" />
            </View>
          </TouchableOpacity>

          <Text style={labelStyle}>Revenue range</Text>
          <TouchableOpacity onPress={() => setModal('Revenue range')} activeOpacity={0.7}>
            <View style={selectInputStyle}>
              <Text style={{ color: revenueRange ? '#fff' : '#A99ED5', fontFamily: 'Inter-Regular', fontSize: 15 }}>
                {revenueRange || 'Select option'}
              </Text>
              <Icon name="chevron-down" size={19} color="#A99ED5" />
            </View>
          </TouchableOpacity>

          <Text style={labelStyle}>Pricing model</Text>
          <TouchableOpacity onPress={() => setModal('Pricing model')} activeOpacity={0.7}>
            <View style={selectInputStyle}>
              <Text style={{ color: pricingModel ? '#fff' : '#A99ED5', fontFamily: 'Inter-Regular', fontSize: 15 }}>
                {pricingModel || 'Select option'}
              </Text>
              <Icon name="chevron-down" size={19} color="#A99ED5" />
            </View>
          </TouchableOpacity>

          <Text style={labelStyle}>Funding status</Text>
          <TouchableOpacity onPress={() => setModal('Funding status')} activeOpacity={0.7}>
            <View style={selectInputStyle}>
              <Text style={{ color: fundingStatus ? '#fff' : '#A99ED5', fontFamily: 'Inter-Regular', fontSize: 15 }}>
                {fundingStatus || 'Select option'}
              </Text>
              <Icon name="chevron-down" size={19} color="#A99ED5" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={nextBtnStyle}
            onPress={handleNext}
            disabled={saving}>
            {saving
              ? <ActivityIndicator color="#fff" />
              : <Text style={nextBtnTextStyle}>Next</Text>
            }
          </TouchableOpacity>

          <Text style={footerNoteStyle}>🔒 Your data is encrypted and never shared.</Text>
        </ScrollView>

        {/* Selection Modals */}
        <SelectionModal
          visible={modal === 'Revenue status'}
          title="Revenue status"
          options={REVENUE_STATUS}
          selected={revenueStatus}
          onSelect={val => { setRevenueStatus(val); setModal(null); }}
          onClose={() => setModal(null)}
        />
        <SelectionModal
          visible={modal === 'Revenue range'}
          title="Revenue range"
          options={REVENUE_RANGE}
          selected={revenueRange}
          onSelect={val => { setRevenueRange(val); setModal(null); }}
          onClose={() => setModal(null)}
        />
        <SelectionModal
          visible={modal === 'Pricing model'}
          title="Pricing model"
          options={PRICING_MODEL}
          selected={pricingModel}
          onSelect={val => { setPricingModel(val); setModal(null); }}
          onClose={() => setModal(null)}
        />
        <SelectionModal
          visible={modal === 'Funding status'}
          title="Funding status"
          options={FUNDING_STATUS}
          selected={fundingStatus}
          onSelect={val => { setFundingStatus(val); setModal(null); }}
          onClose={() => setModal(null)}
        />
    </Screen>
  );
}

const labelStyle = { color: '#fff', fontFamily: 'Inter-Medium', marginBottom: 8, marginTop: 14 };
const inputStyle = {
  backgroundColor: 'rgba(255,255,255,0.05)',
  borderRadius: 13,
  borderWidth: 1,
  borderColor: '#28234A',
  paddingVertical: 13,
  paddingHorizontal: 14,
  color: '#fff',
  fontFamily: 'Inter-Regular',
  fontSize: 16,
  marginBottom: 7,
};
const selectInputStyle = {
  backgroundColor: 'rgba(255,255,255,0.05)',
  borderRadius: 13,
  borderWidth: 1,
  borderColor: '#28234A',
  paddingVertical: 13,
  paddingHorizontal: 14,
  flexDirection: 'row' as const,
  justifyContent: 'space-between' as const,
  alignItems: 'center' as const,
  marginBottom: 7,
};
const nextBtnStyle = {
  width: '96%',
  alignSelf: 'center' as const,
  borderRadius: 16,
  overflow: 'hidden' as const,
  marginTop: 18,
  marginBottom: 12,
  backgroundColor: '#A445FF',
  paddingVertical: 16,
  alignItems: 'center' as const,
  elevation: 2,
} as ViewStyle;
const nextBtnTextStyle = {
  color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold'
};
const footerNoteStyle = {
  color: '#fff', opacity: 0.7, fontFamily: 'Inter-Regular', fontSize: 13,
  textAlign: 'center' as const, marginTop: 4
};

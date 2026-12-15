import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ViewStyle, ActivityIndicator, Alert } from 'react-native';
import SelectionModal from '../components/SelectionModal';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useWindowDimensions } from 'react-native';
import Screen from '../components/Screen';
import AuthHeader from '../components/AuthHeader';
import apiService from '../services/api';

const TARGET_CUSTOMER_OPTIONS = ['B2B', 'B2C', 'Both', 'Other'];
const GEOGRAPHY_OPTIONS = ['India', 'Global', 'Other'];

export default function StartupOverviewScreen({ navigation }: { navigation: any }) {
  // Inputs
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [target, setTarget] = useState<string | null>(null);
  const [geo, setGeo] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [alternatives, setAlternatives] = useState('');
  const [solution, setSolution] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Modals
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [showGeoModal, setShowGeoModal] = useState(false);

  const { width } = useWindowDimensions();
  const contentPadding = width < 360 ? 16 : 20;

  useEffect(() => {
    apiService.getMyStartupOverview().then(data => {
      if (data) {
        setName(data.name ?? '');
        setDesc(data.description ?? '');
        setTarget(data.targetCustomer ?? null);
        setGeo(data.geography ?? null);
        setProblem(data.problemStatement ?? '');
        setAlternatives(data.currentAlternatives ?? '');
        setSolution(data.solution ?? '');
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleNext = async () => {
    setSaving(true);
    try {
      await apiService.saveMyStartupOverview({
        name: name.trim(),
        description: desc.trim(),
        targetCustomer: target ?? undefined,
        geography: geo ?? undefined,
        problemStatement: problem.trim(),
        currentAlternatives: alternatives.trim(),
        solution: solution.trim(),
      });
      navigation.navigate('VisionFuturePlanScreen');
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
        <ScrollView contentContainerStyle={{ padding: contentPadding, paddingBottom: 40 }}>
          {/* Header */}
          <AuthHeader showBack />
          <Text style={{
            color: '#fff', fontFamily: 'ZenDots-Regular', fontSize: 28,
            textAlign: 'center', marginBottom: 14,
          }}>
            Startup Overview
          </Text>

          <Text style={labelStyle}>Startup name</Text>
          <TextInput style={inputStyle} placeholder="Enter your company name..." placeholderTextColor="#A99ED5" value={name} onChangeText={setName} />

          <Text style={labelStyle}>One-line description</Text>
          <TextInput style={inputStyle} placeholder="What are you building?" placeholderTextColor="#A99ED5" value={desc} onChangeText={setDesc} />

          <Text style={labelStyle}>Target customer</Text>
          <TouchableOpacity onPress={() => setShowTargetModal(true)} activeOpacity={0.7}>
            <View style={selectInputStyle}>
              <Text style={{ color: target ? '#fff' : '#A99ED5', fontFamily: 'Inter-Regular', fontSize: 15 }}>
                {target || 'Select option'}
              </Text>
              <Icon name="chevron-down" size={19} color="#A99ED5" />
            </View>
          </TouchableOpacity>

          <Text style={labelStyle}>Geography</Text>
          <TouchableOpacity onPress={() => setShowGeoModal(true)} activeOpacity={0.7}>
            <View style={selectInputStyle}>
              <Text style={{ color: geo ? '#fff' : '#A99ED5', fontFamily: 'Inter-Regular', fontSize: 15 }}>
                {geo || 'Select'}
              </Text>
              <Icon name="chevron-down" size={19} color="#A99ED5" />
            </View>
          </TouchableOpacity>

          {/* Problem & Solution */}
          <Text style={{ ...labelStyle, marginTop: 10, fontFamily: 'Inter-Bold' }}>Problem & Solution</Text>
          <Text style={labelStyle}>Problem statement</Text>
          <TextInput style={inputStyle} placeholder="What pain are you solving?" placeholderTextColor="#A99ED5" value={problem} onChangeText={setProblem} multiline />
          <Text style={labelStyle}>Current alternatives</Text>
          <TextInput style={inputStyle} placeholder="How is this solved today?" placeholderTextColor="#A99ED5" value={alternatives} onChangeText={setAlternatives} multiline />
          <Text style={labelStyle}>Your solution</Text>
          <TextInput style={inputStyle} placeholder="What's different or better?" placeholderTextColor="#A99ED5" value={solution} onChangeText={setSolution} multiline />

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
        <SelectionModal
          visible={showTargetModal}
          title="Target Customer"
          options={TARGET_CUSTOMER_OPTIONS}
          selected={target}
          onSelect={val => { setTarget(val); setShowTargetModal(false); }}
          onClose={() => setShowTargetModal(false)}
        />
        <SelectionModal
          visible={showGeoModal}
          title="Geography"
          options={GEOGRAPHY_OPTIONS}
          selected={geo}
          onSelect={val => { setGeo(val); setShowGeoModal(false); }}
          onClose={() => setShowGeoModal(false)}
        />
    </Screen>
  );
}

// -- Styles (or move to StyleSheet if you prefer)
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

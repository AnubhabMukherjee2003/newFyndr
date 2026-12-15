import React, {useEffect, useState} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Switch,
} from 'react-native';
import Screen from '../components/Screen';
import Background from '../components/Background';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import apiService, {InvestorProfileData} from '../services/api';

const INVESTOR_TYPES = ['Angel', 'VC', 'Family Office', 'Syndicate', 'Corporate VC', 'Micro VC', 'Other'];
const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Other'];

interface StageCategory {id: number; name: string}

export default function InvestorProfileScreen({navigation}: {navigation: any}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [investorType, setInvestorType] = useState<string | null>(null);
  const [preferredEquityPercentage, setPreferredEquityPercentage] = useState('');
  const [portfolioSize, setPortfolioSize] = useState('');
  const [minTicketSize, setMinTicketSize] = useState('');
  const [maxTicketSize, setMaxTicketSize] = useState('');
  const [city, setCity] = useState('');

  const [followOnCapability, setFollowOnCapability] = useState(false);
  const [lookingForRevenue, setLookingForRevenue] = useState(false);
  const [lookingForTraction, setLookingForTraction] = useState(false);
  const [lookingForMvp, setLookingForMvp] = useState(false);

  const [stages, setStages] = useState<StageCategory[]>([]);
  const [categories, setCategories] = useState<StageCategory[]>([]);
  const [selectedStages, setSelectedStages] = useState<number[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<number[]>([]);

  useEffect(() => {
    apiService.getToken().then(token => {
      Promise.all([
        apiService.getMyInvestorProfile(),
        fetch(`${apiService.baseUrl}/startup-stages`, {headers: {Authorization: `Bearer ${token}`}}).then(r => r.json()).catch(() => []),
        fetch(`${apiService.baseUrl}/startup-categories`, {headers: {Authorization: `Bearer ${token}`}}).then(r => r.json()).catch(() => []),
      ]).then(([profile, stagesRes, catsRes]) => {
      if (profile && Object.keys(profile).length > 0) {
        const p = profile as InvestorProfileData;
        setInvestorType(p.investorType ?? null);
        setPreferredEquityPercentage(p.preferredEquityPercentage?.toString() ?? '');
        setPortfolioSize(p.portfolioSize?.toString() ?? '');
        setMinTicketSize(p.minTicketSize?.toString() ?? '');
        setMaxTicketSize(p.maxTicketSize?.toString() ?? '');
        setCity(p.city ?? '');
        setFollowOnCapability(!!p.followOnCapability);
        setLookingForRevenue(!!p.lookingForRevenue);
        setLookingForTraction(!!p.lookingForTraction);
        setLookingForMvp(!!p.lookingForMvp);
        setSelectedStages(p.preferredStages ?? []);
        setSelectedIndustries(p.preferredIndustries ?? []);
      }
      setStages(Array.isArray(stagesRes) ? stagesRes : stagesRes?.data ?? []);
      setCategories(Array.isArray(catsRes) ? catsRes : catsRes?.data ?? []);
    }).catch(() => {}).finally(() => setLoading(false));
    });
  }, []);

  const toggleStage = (id: number) =>
    setSelectedStages(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);

  const toggleIndustry = (id: number) =>
    setSelectedIndustries(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiService.saveMyInvestorProfile({
        investorType: investorType ?? undefined,
        preferredStages: selectedStages,
        preferredIndustries: selectedIndustries,
        preferredEquityPercentage: preferredEquityPercentage ? parseFloat(preferredEquityPercentage) : undefined,
        portfolioSize: portfolioSize ? parseInt(portfolioSize) : undefined,
        minTicketSize: minTicketSize ? parseFloat(minTicketSize) : undefined,
        maxTicketSize: maxTicketSize ? parseFloat(maxTicketSize) : undefined,
        followOnCapability,
        lookingForRevenue,
        lookingForTraction,
        lookingForMvp,
        city: city.trim() || undefined,
      });
      Alert.alert('Saved!', 'Your investor profile has been updated.', [
        {text: 'OK', onPress: () => navigation.navigate('VerifyIdentityScreen')},
      ]);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Background><Screen>
        <ActivityIndicator color="#B44BFF" size="large" style={{marginTop: 80}} />
      </Screen></Background>
    );
  }

  return (
    <Background>
      <Screen>
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Icon name="arrow-left" size={24} color="#fff" />
          </TouchableOpacity>

          <Text style={styles.title}>Investor Profile</Text>
          <Text style={styles.subtitle}>Tell builders what you're looking for</Text>

          <View style={styles.form}>
            {/* Investor Type */}
            <Text style={styles.label}>Investor Type</Text>
            <View style={styles.chipRow}>
              {INVESTOR_TYPES.map(t => (
                <TouchableOpacity key={t} style={[styles.chip, investorType === t && styles.chipActive]}
                  onPress={() => setInvestorType(t)}>
                  <Text style={[styles.chipText, investorType === t && styles.chipTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Ticket Size */}
            <Text style={styles.label}>Min Ticket Size (₹ Lakhs)</Text>
            <TextInput style={styles.input} value={minTicketSize} onChangeText={setMinTicketSize}
              keyboardType="numeric" placeholder="e.g. 10" placeholderTextColor="#9B93B6" />

            <Text style={styles.label}>Max Ticket Size (₹ Lakhs)</Text>
            <TextInput style={styles.input} value={maxTicketSize} onChangeText={setMaxTicketSize}
              keyboardType="numeric" placeholder="e.g. 200" placeholderTextColor="#9B93B6" />

            <Text style={styles.label}>Preferred Equity % (per deal)</Text>
            <TextInput style={styles.input} value={preferredEquityPercentage} onChangeText={setPreferredEquityPercentage}
              keyboardType="numeric" placeholder="e.g. 10" placeholderTextColor="#9B93B6" />

            <Text style={styles.label}>Portfolio Size (# companies)</Text>
            <TextInput style={styles.input} value={portfolioSize} onChangeText={setPortfolioSize}
              keyboardType="numeric" placeholder="e.g. 12" placeholderTextColor="#9B93B6" />

            <Text style={styles.label}>City</Text>
            <TextInput style={styles.input} value={city} onChangeText={setCity}
              placeholder="e.g. Mumbai" placeholderTextColor="#9B93B6" />

            {/* Preferred Stages */}
            <Text style={styles.label}>Preferred Startup Stages</Text>
            <View style={styles.chipRow}>
              {stages.map(s => (
                <TouchableOpacity key={s.id} style={[styles.chip, selectedStages.includes(s.id) && styles.chipActive]}
                  onPress={() => toggleStage(s.id)}>
                  <Text style={[styles.chipText, selectedStages.includes(s.id) && styles.chipTextActive]}>{s.name}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Preferred Industries */}
            <Text style={styles.label}>Preferred Industries</Text>
            <View style={styles.chipRow}>
              {categories.map(c => (
                <TouchableOpacity key={c.id} style={[styles.chip, selectedIndustries.includes(c.id) && styles.chipActive]}
                  onPress={() => toggleIndustry(c.id)}>
                  <Text style={[styles.chipText, selectedIndustries.includes(c.id) && styles.chipTextActive]}>{c.name}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Toggles */}
            <Text style={styles.label}>Investment Criteria</Text>
            <View style={styles.togglesCard}>
              {[
                {label: 'Follow-on Capability', value: followOnCapability, setter: setFollowOnCapability},
                {label: 'Looking for Revenue', value: lookingForRevenue, setter: setLookingForRevenue},
                {label: 'Looking for Traction', value: lookingForTraction, setter: setLookingForTraction},
                {label: 'Looking for MVP', value: lookingForMvp, setter: setLookingForMvp},
              ].map(({label, value, setter}) => (
                <View key={label} style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>{label}</Text>
                  <Switch
                    value={value}
                    onValueChange={setter}
                    trackColor={{false: '#28234A', true: '#B44BFF'}}
                    thumbColor={value ? '#fff' : '#9B93B6'}
                  />
                </View>
              ))}
            </View>
          </View>

          <TouchableOpacity style={[styles.saveBtn, saving && {opacity: 0.6}]}
            onPress={handleSave} disabled={saving}>
            {saving
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.saveBtnText}>Save Profile</Text>
            }
          </TouchableOpacity>
        </ScrollView>
      </Screen>
    </Background>
  );
}

const styles = StyleSheet.create({
  container: {paddingHorizontal: 20, paddingBottom: 50, paddingTop: 60},
  backBtn: {position: 'absolute', top: 16, left: 16, zIndex: 10},
  title: {color: '#fff', fontSize: 26, fontFamily: 'ZenDots-Regular', textAlign: 'center', marginBottom: 4},
  subtitle: {color: 'rgba(255,255,255,0.5)', fontSize: 14, fontFamily: 'Inter-Regular', textAlign: 'center', marginBottom: 24},
  form: {width: '100%'},
  label: {color: '#fff', fontFamily: 'Inter-Medium', fontSize: 15, marginBottom: 8, marginLeft: 4},
  input: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12, borderWidth: 1,
    borderColor: '#28234A', paddingVertical: 14, paddingHorizontal: 14,
    color: '#fff', fontFamily: 'Inter-Regular', fontSize: 16, marginBottom: 18,
  },
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 18, gap: 8},
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: '#28234A', backgroundColor: 'rgba(255,255,255,0.05)',
  },
  chipActive: {backgroundColor: '#B44BFF', borderColor: '#B44BFF'},
  chipText: {color: 'rgba(255,255,255,0.6)', fontFamily: 'Inter-Regular', fontSize: 13},
  chipTextActive: {color: '#fff', fontFamily: 'Inter-Medium'},
  togglesCard: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14, borderWidth: 1,
    borderColor: '#28234A', padding: 10, marginBottom: 20,
  },
  toggleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, paddingHorizontal: 8,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  toggleLabel: {color: 'rgba(255,255,255,0.85)', fontFamily: 'Inter-Regular', fontSize: 15},
  saveBtn: {
    width: '96%', alignSelf: 'center', borderRadius: 16, marginTop: 10,
    backgroundColor: '#A445FF', paddingVertical: 16, alignItems: 'center',
  },
  saveBtnText: {color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold'},
});

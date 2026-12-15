import React, {useEffect, useState} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Modal, FlatList,
} from 'react-native';
import Screen from '../components/Screen';
import Background from '../components/Background';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import apiService, {BuilderProfileData} from '../services/api';

const TARGET_CUSTOMERS = ['B2B', 'B2C', 'Both', 'Other'];
const GEOGRAPHIES = ['India', 'Global', 'South-East Asia', 'Other'];
const REVENUE_STATUSES = ['Pre-revenue', 'Revenue-generating', 'Profitable'];
const FUNDING_STATUSES = ['Bootstrapped', 'Angel', 'VC', 'Crowdfunded', 'Other'];
const PRICING_MODELS = ['Subscription', 'One-time', 'Freemium', 'Other'];

interface PickerModalProps {
  visible: boolean;
  title: string;
  options: string[];
  selected: string | null;
  onSelect: (v: string) => void;
  onClose: () => void;
}

function PickerModal({visible, title, options, selected, onSelect, onClose}: PickerModalProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>{title}</Text>
          <FlatList
            data={options}
            keyExtractor={i => i}
            renderItem={({item}) => (
              <TouchableOpacity style={styles.modalOption} onPress={() => {onSelect(item); onClose();}}>
                <Text style={styles.modalOptionText}>{item}</Text>
                {selected === item && <Icon name="check" size={18} color="#B44BFF" />}
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

interface StageCategory {id: number; name: string}

export default function BuilderProfileScreen({navigation}: {navigation: any}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [startupName, setStartupName] = useState('');
  const [description, setDescription] = useState('');
  const [targetCustomer, setTargetCustomer] = useState<string | null>(null);
  const [geography, setGeography] = useState<string | null>(null);
  const [problemStatement, setProblemStatement] = useState('');
  const [solution, setSolution] = useState('');
  const [vision, setVision] = useState('');
  const [fundingStatus, setFundingStatus] = useState<string | null>(null);
  const [revenueStatus, setRevenueStatus] = useState<string | null>(null);
  const [pricingModel, setPricingModel] = useState<string | null>(null);
  const [website, setWebsite] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [githubLink, setGithubLink] = useState('');
  const [city, setCity] = useState('');
  const [fundingRequired, setFundingRequired] = useState('');

  const [stages, setStages] = useState<StageCategory[]>([]);
  const [categories, setCategories] = useState<StageCategory[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<number | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  const [activeModal, setActiveModal] = useState<string | null>(null);

  useEffect(() => {
    apiService.getToken().then(token => {
      Promise.all([
        apiService.getMyBuilderProfile(),
        fetch(`${apiService.baseUrl}/startup-stages`, {
          headers: {Authorization: `Bearer ${token}`},
        }).then(r => r.json()).catch(() => ({data: []})),
        fetch(`${apiService.baseUrl}/startup-categories`, {
          headers: {Authorization: `Bearer ${token}`},
        }).then(r => r.json()).catch(() => ({data: []})),
      ]).then(([profile, stagesRes, catsRes]) => {
      if (profile && Object.keys(profile).length > 0) {
        const p = profile as BuilderProfileData;
        setStartupName(p.startupName ?? '');
        setDescription(p.description ?? '');
        setTargetCustomer(p.targetCustomer ?? null);
        setGeography(p.geography ?? null);
        setProblemStatement(p.problemStatement ?? '');
        setSolution(p.solution ?? '');
        setVision(p.vision ?? '');
        setFundingStatus(p.fundingStatus ?? null);
        setRevenueStatus(p.revenueStatus ?? null);
        setPricingModel(p.pricingModel ?? null);
        setWebsite(p.website ?? '');
        setLinkedin(p.linkedin ?? '');
        setGithubLink(p.githubLink ?? '');
        setCity(p.city ?? '');
        setFundingRequired(p.fundingRequired?.toString() ?? '');
        setSelectedStageId(p.startupStageId ?? null);
        setSelectedCategoryId(p.startupCategoryId ?? null);
      }
      if (Array.isArray(stagesRes)) setStages(stagesRes);
      else if (Array.isArray(stagesRes?.data)) setStages(stagesRes.data);

      if (Array.isArray(catsRes)) setCategories(catsRes);
      else if (Array.isArray(catsRes?.data)) setCategories(catsRes.data);
      }).catch(() => {}).finally(() => setLoading(false));
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiService.saveMyBuilderProfile({
        startupName: startupName.trim(),
        description: description.trim(),
        targetCustomer: targetCustomer ?? undefined,
        geography: geography ?? undefined,
        problemStatement: problemStatement.trim(),
        solution: solution.trim(),
        vision: vision.trim(),
        fundingStatus: fundingStatus ?? undefined,
        revenueStatus: revenueStatus ?? undefined,
        pricingModel: pricingModel ?? undefined,
        website: website.trim(),
        linkedin: linkedin.trim(),
        githubLink: githubLink.trim(),
        city: city.trim(),
        fundingRequired: fundingRequired ? parseFloat(fundingRequired) : undefined,
        startupStageId: selectedStageId ?? undefined,
        startupCategoryId: selectedCategoryId ?? undefined,
      });
      Alert.alert('Saved!', 'Your builder profile has been updated.', [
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
      <Background>
        <Screen>
          <ActivityIndicator color="#B44BFF" size="large" style={{marginTop: 80}} />
        </Screen>
      </Background>
    );
  }

  const selectedStage = stages.find(s => s.id === selectedStageId);
  const selectedCategory = categories.find(c => c.id === selectedCategoryId);

  return (
    <Background>
      <Screen>
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Icon name="arrow-left" size={24} color="#fff" />
          </TouchableOpacity>

          <Text style={styles.title}>Builder Profile</Text>
          <Text style={styles.subtitle}>Tell the world about your startup</Text>

          <View style={styles.form}>
            {/* Startup Name */}
            <Text style={styles.label}>Startup Name</Text>
            <TextInput style={styles.input} value={startupName} onChangeText={setStartupName}
              placeholder="e.g. Fyndr" placeholderTextColor="#9B93B6" />

            {/* One-line description */}
            <Text style={styles.label}>One-line Description</Text>
            <TextInput style={styles.input} value={description} onChangeText={setDescription}
              placeholder="What does your startup do?" placeholderTextColor="#9B93B6" />

            {/* Category */}
            <Text style={styles.label}>Category / Industry</Text>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setActiveModal('category')}>
              <Text style={selectedCategoryId ? styles.dropdownText : styles.dropdownPlaceholder}>
                {selectedCategory?.name ?? 'Select category'}
              </Text>
              <Icon name="chevron-down" size={20} color="#9B93B6" />
            </TouchableOpacity>

            {/* Stage */}
            <Text style={styles.label}>Startup Stage</Text>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setActiveModal('stage')}>
              <Text style={selectedStageId ? styles.dropdownText : styles.dropdownPlaceholder}>
                {selectedStage?.name ?? 'Select stage'}
              </Text>
              <Icon name="chevron-down" size={20} color="#9B93B6" />
            </TouchableOpacity>

            {/* Target Customer */}
            <Text style={styles.label}>Target Customer</Text>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setActiveModal('targetCustomer')}>
              <Text style={targetCustomer ? styles.dropdownText : styles.dropdownPlaceholder}>
                {targetCustomer ?? 'Select type'}
              </Text>
              <Icon name="chevron-down" size={20} color="#9B93B6" />
            </TouchableOpacity>

            {/* Geography */}
            <Text style={styles.label}>Geography</Text>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setActiveModal('geography')}>
              <Text style={geography ? styles.dropdownText : styles.dropdownPlaceholder}>
                {geography ?? 'Select geography'}
              </Text>
              <Icon name="chevron-down" size={20} color="#9B93B6" />
            </TouchableOpacity>

            {/* Problem */}
            <Text style={styles.label}>Problem Statement</Text>
            <TextInput style={[styles.input, styles.multiline]} value={problemStatement}
              onChangeText={setProblemStatement} multiline numberOfLines={3}
              placeholder="What problem are you solving?" placeholderTextColor="#9B93B6" />

            {/* Solution */}
            <Text style={styles.label}>Your Solution</Text>
            <TextInput style={[styles.input, styles.multiline]} value={solution}
              onChangeText={setSolution} multiline numberOfLines={3}
              placeholder="How do you solve it?" placeholderTextColor="#9B93B6" />

            {/* Vision */}
            <Text style={styles.label}>Vision</Text>
            <TextInput style={[styles.input, styles.multiline]} value={vision}
              onChangeText={setVision} multiline numberOfLines={3}
              placeholder="Long-term vision for the company" placeholderTextColor="#9B93B6" />

            {/* Revenue Status */}
            <Text style={styles.label}>Revenue Status</Text>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setActiveModal('revenueStatus')}>
              <Text style={revenueStatus ? styles.dropdownText : styles.dropdownPlaceholder}>
                {revenueStatus ?? 'Select status'}
              </Text>
              <Icon name="chevron-down" size={20} color="#9B93B6" />
            </TouchableOpacity>

            {/* Pricing Model */}
            <Text style={styles.label}>Pricing Model</Text>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setActiveModal('pricingModel')}>
              <Text style={pricingModel ? styles.dropdownText : styles.dropdownPlaceholder}>
                {pricingModel ?? 'Select model'}
              </Text>
              <Icon name="chevron-down" size={20} color="#9B93B6" />
            </TouchableOpacity>

            {/* Funding Status */}
            <Text style={styles.label}>Funding Status</Text>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setActiveModal('fundingStatus')}>
              <Text style={fundingStatus ? styles.dropdownText : styles.dropdownPlaceholder}>
                {fundingStatus ?? 'Select status'}
              </Text>
              <Icon name="chevron-down" size={20} color="#9B93B6" />
            </TouchableOpacity>

            {/* Funding Required */}
            <Text style={styles.label}>Funding Required (₹ / $)</Text>
            <TextInput style={styles.input} value={fundingRequired} onChangeText={setFundingRequired}
              keyboardType="numeric" placeholder="e.g. 500000" placeholderTextColor="#9B93B6" />

            {/* City */}
            <Text style={styles.label}>City</Text>
            <TextInput style={styles.input} value={city} onChangeText={setCity}
              placeholder="e.g. Bengaluru" placeholderTextColor="#9B93B6" />

            {/* Links */}
            <Text style={styles.label}>Website</Text>
            <TextInput style={styles.input} value={website} onChangeText={setWebsite}
              placeholder="https://..." placeholderTextColor="#9B93B6" autoCapitalize="none" />

            <Text style={styles.label}>LinkedIn</Text>
            <TextInput style={styles.input} value={linkedin} onChangeText={setLinkedin}
              placeholder="https://linkedin.com/in/..." placeholderTextColor="#9B93B6" autoCapitalize="none" />

            <Text style={styles.label}>GitHub</Text>
            <TextInput style={styles.input} value={githubLink} onChangeText={setGithubLink}
              placeholder="https://github.com/..." placeholderTextColor="#9B93B6" autoCapitalize="none" />
          </View>

          <TouchableOpacity style={[styles.saveBtn, saving && {opacity: 0.6}]}
            onPress={handleSave} disabled={saving}>
            {saving
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.saveBtnText}>Save Profile</Text>
            }
          </TouchableOpacity>
        </ScrollView>

        {/* Pickers */}
        <PickerModal visible={activeModal === 'targetCustomer'} title="Target Customer"
          options={TARGET_CUSTOMERS} selected={targetCustomer}
          onSelect={setTargetCustomer} onClose={() => setActiveModal(null)} />
        <PickerModal visible={activeModal === 'geography'} title="Geography"
          options={GEOGRAPHIES} selected={geography}
          onSelect={setGeography} onClose={() => setActiveModal(null)} />
        <PickerModal visible={activeModal === 'revenueStatus'} title="Revenue Status"
          options={REVENUE_STATUSES} selected={revenueStatus}
          onSelect={setRevenueStatus} onClose={() => setActiveModal(null)} />
        <PickerModal visible={activeModal === 'fundingStatus'} title="Funding Status"
          options={FUNDING_STATUSES} selected={fundingStatus}
          onSelect={setFundingStatus} onClose={() => setActiveModal(null)} />
        <PickerModal visible={activeModal === 'pricingModel'} title="Pricing Model"
          options={PRICING_MODELS} selected={pricingModel}
          onSelect={setPricingModel} onClose={() => setActiveModal(null)} />

        {/* Stage picker (ID-based) */}
        <Modal visible={activeModal === 'stage'} transparent animationType="slide"
          onRequestClose={() => setActiveModal(null)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Startup Stage</Text>
              <FlatList data={stages} keyExtractor={s => String(s.id)}
                renderItem={({item}) => (
                  <TouchableOpacity style={styles.modalOption}
                    onPress={() => {setSelectedStageId(item.id); setActiveModal(null);}}>
                    <Text style={styles.modalOptionText}>{item.name}</Text>
                    {selectedStageId === item.id && <Icon name="check" size={18} color="#B44BFF" />}
                  </TouchableOpacity>
                )} />
            </View>
          </View>
        </Modal>

        {/* Category picker (ID-based) */}
        <Modal visible={activeModal === 'category'} transparent animationType="slide"
          onRequestClose={() => setActiveModal(null)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Industry / Category</Text>
              <FlatList data={categories} keyExtractor={c => String(c.id)}
                renderItem={({item}) => (
                  <TouchableOpacity style={styles.modalOption}
                    onPress={() => {setSelectedCategoryId(item.id); setActiveModal(null);}}>
                    <Text style={styles.modalOptionText}>{item.name}</Text>
                    {selectedCategoryId === item.id && <Icon name="check" size={18} color="#B44BFF" />}
                  </TouchableOpacity>
                )} />
            </View>
          </View>
        </Modal>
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
  multiline: {height: 90, textAlignVertical: 'top'},
  dropdownInput: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12, borderWidth: 1,
    borderColor: '#28234A', paddingVertical: 14, paddingHorizontal: 14,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18,
  },
  dropdownText: {color: '#fff', fontFamily: 'Inter-Regular', fontSize: 16},
  dropdownPlaceholder: {color: '#9B93B6', fontFamily: 'Inter-Regular', fontSize: 16},
  saveBtn: {
    width: '96%', alignSelf: 'center', borderRadius: 16, marginTop: 10,
    backgroundColor: '#A445FF', paddingVertical: 16, alignItems: 'center',
  },
  saveBtnText: {color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold'},
  modalOverlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end'},
  modalSheet: {
    backgroundColor: '#1A1A2E', borderTopLeftRadius: 22, borderTopRightRadius: 22,
    padding: 20, paddingBottom: 36, maxHeight: '60%',
  },
  modalTitle: {color: '#fff', fontFamily: 'Inter-Bold', fontSize: 17, marginBottom: 14, textAlign: 'center'},
  modalOption: {
    paddingVertical: 14, paddingHorizontal: 10, borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)', flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center',
  },
  modalOptionText: {color: 'rgba(255,255,255,0.85)', fontFamily: 'Inter-Regular', fontSize: 16},
});

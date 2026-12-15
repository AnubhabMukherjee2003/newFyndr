import React, {useEffect, useState} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Modal, FlatList,
} from 'react-native';
import Screen from '../components/Screen';
import Background from '../components/Background';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import apiService, {JoinerProfileData, JoinerSkillEntry} from '../services/api';

const AVAILABILITIES = ['full-time', 'part-time', 'advisor'] as const;
const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Other'];

interface StageCategory {id: number; name: string}
interface SkillOption {id: number; name: string}

export default function JoinerProfileScreen({navigation}: {navigation: any}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [currentRole, setCurrentRole] = useState('');
  const [designation, setDesignation] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState('');
  const [availability, setAvailability] = useState<typeof AVAILABILITIES[number] | null>(null);
  const [city, setCity] = useState<string | null>(null);

  const [stages, setStages] = useState<StageCategory[]>([]);
  const [categories, setCategories] = useState<StageCategory[]>([]);
  const [allSkills, setAllSkills] = useState<SkillOption[]>([]);

  const [selectedStages, setSelectedStages] = useState<number[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<number[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<JoinerSkillEntry[]>([]);

  const [activeModal, setActiveModal] = useState<string | null>(null);

  useEffect(() => {
    apiService.getToken().then(token => {
      Promise.all([
        apiService.getMyJoinerProfile(),
        fetch(`${apiService.baseUrl}/startup-stages`, {headers: {Authorization: `Bearer ${token}`}}).then(r => r.json()).catch(() => []),
        fetch(`${apiService.baseUrl}/startup-categories`, {headers: {Authorization: `Bearer ${token}`}}).then(r => r.json()).catch(() => []),
        fetch(`${apiService.baseUrl}/skills`, {headers: {Authorization: `Bearer ${token}`}}).then(r => r.json()).catch(() => []),
      ]).then(([profile, stagesRes, catsRes, skillsRes]) => {
      if (profile && Object.keys(profile).length > 0) {
        const p = profile as JoinerProfileData;
        setCurrentRole(p.currentRole ?? '');
        setDesignation(p.designation ?? '');
        setYearsOfExperience(p.yearsOfExperience?.toString() ?? '');
        setAvailability((p.availability ?? null) as any);
        setCity(p.city ?? null);
        setSelectedStages(p.preferredStages ?? []);
        setSelectedIndustries(p.preferredIndustries ?? []);
        setSelectedSkills(p.skills ?? []);
      }
      setStages(Array.isArray(stagesRes) ? stagesRes : stagesRes?.data ?? []);
      setCategories(Array.isArray(catsRes) ? catsRes : catsRes?.data ?? []);
      setAllSkills(Array.isArray(skillsRes) ? skillsRes : skillsRes?.data ?? []);
    }).catch(() => {}).finally(() => setLoading(false));
    });
  }, []);

  const toggleStage = (id: number) =>
    setSelectedStages(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);

  const toggleIndustry = (id: number) =>
    setSelectedIndustries(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);

  const toggleSkill = (id: number) => {
    setSelectedSkills(prev => {
      const existing = prev.find(s => s.skillId === id);
      if (existing) return prev.filter(s => s.skillId !== id);
      return [...prev, {skillId: id, proficiencyLevel: 'intermediate'}];
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiService.saveMyJoinerProfile({
        currentRole: currentRole.trim(),
        designation: designation.trim(),
        yearsOfExperience: yearsOfExperience ? parseInt(yearsOfExperience) : undefined,
        availability: availability ?? undefined,
        city: city ?? undefined,
        preferredStages: selectedStages,
        preferredIndustries: selectedIndustries,
        skills: selectedSkills,
      });
      Alert.alert('Saved!', 'Your joiner profile has been updated.', [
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

          <Text style={styles.title}>Joiner Profile</Text>
          <Text style={styles.subtitle}>Tell builders what you bring to the table</Text>

          <View style={styles.form}>
            <Text style={styles.label}>Current Role (e.g. Full-Stack Developer)</Text>
            <TextInput style={styles.input} value={currentRole} onChangeText={setCurrentRole}
              placeholder="e.g. Backend Engineer" placeholderTextColor="#9B93B6" />

            <Text style={styles.label}>Designation</Text>
            <TextInput style={styles.input} value={designation} onChangeText={setDesignation}
              placeholder="e.g. Senior SDE" placeholderTextColor="#9B93B6" />

            <Text style={styles.label}>Years of Experience</Text>
            <TextInput style={styles.input} value={yearsOfExperience} onChangeText={setYearsOfExperience}
              keyboardType="numeric" placeholder="e.g. 5" placeholderTextColor="#9B93B6" />

            {/* Availability */}
            <Text style={styles.label}>Availability</Text>
            <View style={styles.chipRow}>
              {AVAILABILITIES.map(a => (
                <TouchableOpacity key={a} style={[styles.chip, availability === a && styles.chipActive]}
                  onPress={() => setAvailability(a)}>
                  <Text style={[styles.chipText, availability === a && styles.chipTextActive]}>{a}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* City */}
            <Text style={styles.label}>City</Text>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setActiveModal('city')}>
              <Text style={city ? styles.dropdownText : styles.dropdownPlaceholder}>
                {city ?? 'Select city'}
              </Text>
              <Icon name="chevron-down" size={20} color="#9B93B6" />
            </TouchableOpacity>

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

            {/* Skills */}
            <Text style={styles.label}>Skills</Text>
            <View style={styles.chipRow}>
              {allSkills.map(s => {
                const selected = selectedSkills.find(sk => sk.skillId === s.id);
                return (
                  <TouchableOpacity key={s.id} style={[styles.chip, !!selected && styles.chipActive]}
                    onPress={() => toggleSkill(s.id)}>
                    <Text style={[styles.chipText, !!selected && styles.chipTextActive]}>{s.name}</Text>
                  </TouchableOpacity>
                );
              })}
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

        {/* City modal */}
        <Modal visible={activeModal === 'city'} transparent animationType="slide"
          onRequestClose={() => setActiveModal(null)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Select City</Text>
              <FlatList data={CITIES} keyExtractor={c => c}
                renderItem={({item}) => (
                  <TouchableOpacity style={styles.modalOption}
                    onPress={() => {setCity(item); setActiveModal(null);}}>
                    <Text style={styles.modalOptionText}>{item}</Text>
                    {city === item && <Icon name="check" size={18} color="#B44BFF" />}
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
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 18, gap: 8},
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: '#28234A', backgroundColor: 'rgba(255,255,255,0.05)',
  },
  chipActive: {backgroundColor: '#B44BFF', borderColor: '#B44BFF'},
  chipText: {color: 'rgba(255,255,255,0.6)', fontFamily: 'Inter-Regular', fontSize: 13},
  chipTextActive: {color: '#fff', fontFamily: 'Inter-Medium'},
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

import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ScrollView, Switch, TextInput, KeyboardAvoidingView, Platform, useWindowDimensions, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors, typography } from '../styles/tokens';

type Props = {
  visible: boolean;
  onClose: () => void;
  roles: string[];
  industries: string[];
  selectedRoles: string[];
  selectedIndustries: string[];
  newOnly: boolean;
  minExpYr?: number;
  onApply: (payload: { roles: string[]; industries: string[]; newOnly: boolean; minExpYr?: number }) => void;
  onReset: () => void;
};

export default function DiscoverFilterModal({ visible, onClose, roles, industries, selectedRoles, selectedIndustries, newOnly, minExpYr, onApply, onReset }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [localRoles, setLocalRoles] = useState<string[]>(selectedRoles);
  const [localIndustries, setLocalIndustries] = useState<string[]>(selectedIndustries);
  const [localNewOnly, setLocalNewOnly] = useState<boolean>(newOnly);
  const [localMinExpYr, setLocalMinExpYr] = useState<string>(minExpYr !== undefined ? String(minExpYr) : '');
  const [roleQuery, setRoleQuery] = useState('');
  const [industryQuery, setIndustryQuery] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const EXTRA_PAD = Platform.OS === 'android' ? 2 : 0;
  const ACTIONS_BAR_HEIGHT = 22; // approx row height + margins

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: any) => {
      // Robust keyboard height detection (Android may not provide height)
      const end = e?.endCoordinates;
      const h = end?.height ?? (end?.screenY ? Math.max(0, height - end.screenY) : 0);
      setKeyboardHeight(h);
    };
    const onHide = () => setKeyboardHeight(0);

    const subShow = Keyboard.addListener(showEvt as any, onShow);
    const subHide = Keyboard.addListener(hideEvt as any, onHide);
    return () => { subShow.remove(); subHide.remove(); };
  }, []);

  React.useEffect(() => {
    setLocalRoles(selectedRoles);
    setLocalIndustries(selectedIndustries);
    setLocalNewOnly(newOnly);
    setLocalMinExpYr(minExpYr !== undefined ? String(minExpYr) : '');
  }, [visible]);

  const toggleFromList = (value: string, list: string[], setList: (v: string[]) => void) => {
    if (list.includes(value)) setList(list.filter(v => v !== value));
    else setList([...list, value]);
  };

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ width: '100%' }}
          keyboardVerticalOffset={insets.top}
        >
          <View style={[
            styles.sheet,
            {
              paddingTop: 2 + insets.top * 0.9,
              paddingBottom: 2 + insets.bottom,
              maxHeight: Math.min(height * 0.9, 720),
            },
          ]}>
            <Text style={styles.title}>Filters</Text>
            <ScrollView
              contentContainerStyle={{ paddingBottom: ACTIONS_BAR_HEIGHT + 24 }}
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
            <View style={{ marginBottom: 16 }}>
              <Text style={styles.sectionLabel}>Role</Text>
              <TextInput
                value={roleQuery}
                onChangeText={setRoleQuery}
                placeholder="Search roles"
                placeholderTextColor={colors.textSecondary}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              <View style={styles.chipsWrap}>
                {roles.filter(r => r.toLowerCase().includes(roleQuery.trim().toLowerCase())).map(r => (
                  <TouchableOpacity key={r} style={[styles.chip, localRoles.includes(r) && styles.chipActive]} onPress={() => toggleFromList(r, localRoles, setLocalRoles)}>
                    <Text style={[styles.chipText, localRoles.includes(r) && styles.chipTextActive]}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.subActions}>
                <TouchableOpacity style={styles.subActionBtn} onPress={() => setLocalRoles([])}>
                  <Text style={styles.subActionTextClear}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.subActionBtn, styles.subActionBtnRight]} onPress={() => setLocalRoles([...roles])}>
                  <Text style={styles.subActionTextSelect}>Select all</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={{ marginBottom: 16 }}>
              <Text style={styles.sectionLabel}>Industry</Text>
              <TextInput
                value={industryQuery}
                onChangeText={setIndustryQuery}
                placeholder="Search industries"
                placeholderTextColor={colors.textSecondary}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              <View style={styles.chipsWrap}>
                {industries.filter(ind => ind.toLowerCase().includes(industryQuery.trim().toLowerCase())).map(ind => (
                  <TouchableOpacity key={ind} style={[styles.chip, localIndustries.includes(ind) && styles.chipActive]} onPress={() => toggleFromList(ind, localIndustries, setLocalIndustries)}>
                    <Text style={[styles.chipText, localIndustries.includes(ind) && styles.chipTextActive]}>{ind}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.subActions}>
                <TouchableOpacity style={styles.subActionBtn} onPress={() => setLocalIndustries([])}>
                  <Text style={styles.subActionTextClear}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.subActionBtn, styles.subActionBtnRight]} onPress={() => setLocalIndustries([...industries])}>
                  <Text style={styles.subActionTextSelect}>Select all</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={{ marginBottom: 8 }}>
              <Text style={styles.sectionLabel}>Min Experience (years)</Text>
              <View style={styles.row}>
                <Text style={styles.rowText}>Minimum years of experience</Text>
                <TextInput
                  value={localMinExpYr}
                  onChangeText={v => setLocalMinExpYr(v.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 3"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="numeric"
                  returnKeyType="done"
                  onSubmitEditing={() => Keyboard.dismiss()}
                  style={[styles.input, { width: 80, marginBottom: 0, textAlign: 'center' }]}
                />
              </View>
            </View>
            <View style={{ marginBottom: 8 }}>
              <Text style={styles.sectionLabel}>New Only</Text>
              <View style={styles.row}>
                <Text style={styles.rowText}>Show only NEW profiles</Text>
                <Switch value={localNewOnly} onValueChange={setLocalNewOnly} />
              </View>
            </View>
            </ScrollView>
            <View style={{ position: 'absolute', left: 18, right: 18, backgroundColor: '#181829', bottom: insets.bottom + (Platform.OS === 'android' ? EXTRA_PAD : 0) }}>
              <View style={styles.actions}>
                <TouchableOpacity style={[styles.btn, styles.resetBtn]} onPress={onReset}>
                  <Text style={[styles.btnText, { color: colors.textSecondary }]}>Reset</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btn, styles.applyBtn]}
                  onPress={() => onApply({ roles: localRoles, industries: localIndustries, newOnly: localNewOnly, minExpYr: localMinExpYr ? parseInt(localMinExpYr, 10) : undefined })}
                >
                  <Text style={[styles.btnText, { color: colors.textPrimary }]}>Apply</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={onClose} style={{ marginTop: 8, alignItems: 'center', paddingVertical: 6 }}>
                <Text style={{ color: colors.accentPink, fontFamily: typography.fonts.medium, fontSize: 16 }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: '#181829',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
    minHeight: 280,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 16,
  },
  title: { color: colors.accentPink, fontFamily: typography.fonts.bold, fontSize: 18, textAlign: 'center', marginBottom: 10 },
  sectionLabel: { color: colors.textSecondary, fontFamily: typography.fonts.medium, fontSize: 14, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', borderRadius: 12, height: 40, paddingHorizontal: 12, color: colors.textPrimary, marginBottom: 10 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, marginRight: 8, marginBottom: 8 },
  chipActive: { backgroundColor: colors.accentPurple, borderColor: colors.accentPurple },
  chipText: { color: colors.textSecondary, fontFamily: typography.fonts.medium },
  chipTextActive: { color: colors.textPrimary },
  subActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 4 },
  subActionBtn: { paddingHorizontal: 4, paddingVertical: 2 },
  subActionBtnRight: { marginLeft: 12 },
  subActionTextClear: { color: colors.textSecondary, fontFamily: typography.fonts.medium },
  subActionTextSelect: { color: colors.accentPink, fontFamily: typography.fonts.medium },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  rowText: { color: colors.textPrimary, fontFamily: typography.fonts.medium },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  btn: { flex: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  resetBtn: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', marginRight: 10 },
  applyBtn: { backgroundColor: colors.accentPurple, marginLeft: 10 },
  btnText: { fontFamily: typography.fonts.bold, fontSize: 15 },
});

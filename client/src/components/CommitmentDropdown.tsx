import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {BrowseRow} from './BrowseControls';
import {form} from './MatchingForm';

const levels = ['Full time', 'Part time', 'Hourly'] as const;

export default function CommitmentDropdown({value, onChange, initiallyOpen = false, disabled = false, menuRow = false}: {
  value: string; onChange: (level: string) => void; initiallyOpen?: boolean; disabled?: boolean; menuRow?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const selected = levels.find(level => level.toLowerCase() === value.trim().toLowerCase().replace(/-/g, ' '));
  return <View style={s.group}>
    {menuRow ? <BrowseRow icon="medal-outline" accent="#E09BE5" title="Commitment level" label="Commitment level"
      detail={selected || value || 'Select a level'} expanded={open} onPress={disabled ? undefined : () => setOpen(!open)}/> : <>
    <Text style={form.label}>Commitment level</Text>
    <Pressable accessibilityRole="combobox" accessibilityLabel="Commitment level"
      accessibilityValue={{text: selected || value || 'Select a level'}} accessibilityState={{expanded: open, disabled}}
      disabled={disabled} onPress={() => setOpen(!open)} style={[form.input, s.row]}>
      <Text style={[form.body, s.value]}>{selected || value || 'Select a level'}</Text>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={22} color="#DECAE9"/>
    </Pressable></>}
    {open && <View style={s.menu}>{levels.map(level => <Pressable key={level} accessibilityRole="radio"
      accessibilityLabel={level} accessibilityState={{checked:selected === level, disabled}} disabled={disabled}
      onPress={() => {onChange(level); setOpen(false);}} style={s.row}>
      <Text style={[form.body, s.value]}>{level}</Text>
      {selected === level && <Icon name="check" size={18} color="#E5AFF4"/>}
    </Pressable>)}</View>}
  </View>;
}

const s = StyleSheet.create({
  group:{gap:6}, row:{minHeight:44,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:8},
  value:{flex:1}, menu:{backgroundColor:'#251D33',borderWidth:1,borderColor:'#63587E',borderRadius:10},
});

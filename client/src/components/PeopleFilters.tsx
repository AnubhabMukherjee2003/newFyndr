import React, { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Action, form } from './MatchingForm';
import { SearchBox, ToolButton } from './BrowseControls';
import { matching } from '../services/matching';
import { colors } from '../styles/tokens';
import { activeFilterCount, type PeopleQuery, type FilterOptions } from '../services/peopleQuery';

export function PeopleFilters({
  value,
  options,
  onApply,
  searchInputRef,
}: {
  value: PeopleQuery;
  options: FilterOptions;
  onApply: (value: PeopleQuery) => void;
  searchInputRef?: React.Ref<TextInput>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PeopleQuery>({});
  const [roles, setRoles] = useState<string[]>([]);
  React.useEffect(() => {
    if (!open) return;
    let current = true;
    matching.roles().then(list => {
      if (current) setRoles(list.map(role => role.roleName));
    }).catch(() => {
      // Loaded profiles still supply choices when the catalogue is unavailable.
    });
    return () => { current = false; };
  }, [open]);
  const count = activeFilterCount(value);
  function close() {
    Keyboard.dismiss();
    setOpen(false);
  }
  return (
    <View style={s.bar}>
      <View style={{ flex: 1 }}>
        <SearchBox
          inputRef={searchInputRef}
          value={value.search || ''}
          onChange={search => onApply({ ...value, search })}
          placeholder="Search by name or role"
        />
      </View>
      <ToolButton
        icon={count ? 'filter' : 'filter-outline'}
        label={count ? 'Filters, ' + count + ' active' : 'Filters'}
        active={count > 0}
        caption={count ? String(count) : undefined}
        onPress={() => {
          Keyboard.dismiss();
          setDraft(value);
          setOpen(true);
        }}
      />
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={close}
      >
        <KeyboardAvoidingView
          style={s.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={close}
          />
          <SafeAreaView
            edges={['bottom', 'left', 'right']}
            style={s.sheet}
            accessibilityViewIsModal
          >
            <View style={s.heading}>
              <Text style={form.title}>Filters</Text>
              <ToolButton icon="close" label="Close filters" onPress={close} />
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={s.fields}
            >
              {(
                [
                  ['role', 'Role'],
                  ['industry', 'Industry'],
                  ['city', 'City'],
                  ['years', 'Years of experience'],
                ] as const
              ).map(([key, label]) => {
                const selected = draft[key] || [];
                const available = key === 'role' ? [...roles, ...options.role] : options[key];
                const choices = Array.from(new Map([...available, ...selected].map(item => [item.toLowerCase(), item])).values());
                return <View key={key} style={s.field}>
                  <Text style={form.label}>{label}</Text>
                  <View style={s.choices}>
                    {choices.length === 0 && <Text style={form.body}>No options in the loaded profiles</Text>}
                    {choices.map(choice => {
                      const checked = selected.some(v => v.toLowerCase() === choice.toLowerCase());
                      return <Pressable key={choice} accessibilityRole="checkbox" accessibilityState={{checked}}
                        onPress={() => setDraft(previous => {
                          const current = previous[key] || [];
                          const remaining = current.filter(v => v.toLowerCase() !== choice.toLowerCase());
                          return {...previous, [key]: remaining.length < current.length ? remaining : [...current, choice]};
                        })}
                        style={[s.chip, checked && s.checked]}>
                        <Text style={s.choiceText}>{checked ? '✓  ' : ''}{choice}</Text>
                      </Pressable>;
                    })}
                  </View>
                </View>;
              })}
              <View style={form.row}>
                <ToolButton
                  icon="calendar-week"
                  label="Past 7 days"
                  caption="Past 7 days"
                  active={!!draft.recent}
                  onPress={() => setDraft({ ...draft, recent: !draft.recent })}
                />
                <ToolButton
                  icon="image-outline"
                  label="Has photo"
                  caption="Has photo"
                  active={!!draft.photo}
                  onPress={() => setDraft({ ...draft, photo: !draft.photo })}
                />
              </View>
            </ScrollView>
            <View style={s.footer}>
              <ToolButton
                icon="filter-remove-outline"
                label="Reset filters"
                caption="Reset"
                onPress={() => setDraft({ search: value.search })}
              />
              <Action
                title="Apply filters"
                active
                onPress={() => {
                  onApply({ ...draft, search: value.search });
                  close();
                }}
              />
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(9,5,18,0.72)',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingHorizontal: 20,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  fields: { gap: 12, paddingBottom: 12 },
  field: { gap: 8 },
  choices: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chip: {minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 18,
    borderWidth: 1, borderColor: '#554866', backgroundColor: '#251D35'},
  checked: {borderColor: '#BE8AF1', backgroundColor: '#513466'},
  choiceText: {color: '#F5EDFF', fontSize: 14},
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
});

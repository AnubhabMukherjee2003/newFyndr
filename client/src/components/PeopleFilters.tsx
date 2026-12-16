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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Action, Field, form } from './MatchingForm';
import { SearchBox, ToolButton } from './BrowseControls';
import { colors } from '../styles/tokens';
import type { PeopleQuery } from '../services/peopleQuery';

export function PeopleFilters({
  value,
  onApply,
}: {
  value: PeopleQuery;
  onApply: (value: PeopleQuery) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PeopleQuery>({});
  const count = Object.entries(value).filter(
    ([k, v]) => k !== 'search' && !!v,
  ).length;
  function close() {
    Keyboard.dismiss();
    setOpen(false);
  }
  return (
    <View style={s.bar}>
      <View style={{ flex: 1 }}>
        <SearchBox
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
                  ['years', 'Minimum years of experience'],
                ] as const
              ).map(([key, label]) => (
                <View key={key} style={s.field}>
                  <Text style={form.body}>{label}</Text>
                  <Field
                    accessibilityLabel={label}
                    value={draft[key] || ''}
                    maxLength={100}
                    keyboardType={key === 'years' ? 'number-pad' : 'default'}
                    onChangeText={text =>
                      setDraft({
                        ...draft,
                        [key]: key === 'years' ? text.replace(/\D/g, '') : text,
                      })
                    }
                  />
                </View>
              ))}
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
  field: { gap: 4 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
});

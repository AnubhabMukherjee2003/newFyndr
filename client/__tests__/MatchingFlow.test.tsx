import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Modal} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../src/services/api';
import {beginSetup, entryScreen, finishSetup, matching} from '../src/services/matching';
import ProfileField, {fieldValue} from '../src/components/ProfileField';
import CreateProfileScreen from '../src/screens/CreateProfileScreen';
import {Action} from '../src/components/MatchingForm';
import OnboardingReason from '../src/screens/OnboardingReason';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../src/components/Screen', () => 'Screen');
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: 'SafeAreaView'}));

const role = {id: 'role-builder', roleName: 'Builder'};
const user = {id: 'user-abc', fullName: 'Tester', email: '', roleSchema: role};
afterEach(() => { jest.restoreAllMocks(); });

test('setup resumes for the selected account and role until saved', async () => {
  await AsyncStorage.clear();
  expect(await entryScreen({...user, roleSchema: null})).toBe('OnboardingReason');
  await beginSetup(user, role.id);
  expect(await entryScreen(user)).toBe('CreateProfileScreen');
  expect(await entryScreen({...user, id: 'another-user'})).toBe('MainTabNavigator');
  await finishSetup(user);
  expect(await entryScreen(user)).toBe('MainTabNavigator');
});

test('role selection never reassigns the current role and erases its answers', async () => {
  jest.spyOn(matching, 'roles').mockResolvedValue([role]);
  jest.spyOn(api, 'refreshUser').mockResolvedValue(user);
  const assign = jest.spyOn(matching, 'assign').mockResolvedValue({});
  const navigation = {canGoBack: () => false, replace: jest.fn()};
  let tree: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<OnboardingReason navigation={navigation as any} route={{} as any}/>); });
  const button = tree!.root.findAllByType(Action).find(action => action.props.title === 'Continue with current role');
  await act(async () => { await button!.props.onPress(); });
  expect(assign).not.toHaveBeenCalled();
  expect(navigation.replace).toHaveBeenCalledWith('CreateProfileScreen');
  await act(async () => tree!.unmount());
});

test('profile values retain false, zero, arrays and numeric ranges', () => {
  expect(fieldValue('NUMBER', '0', 'Experience')).toBe(0);
  expect(fieldValue('BOOLEAN', false, 'Available')).toBe(false);
  expect(fieldValue('MULTI_SELECT', ['build'], 'Skills')).toEqual(['build']);
  expect(fieldValue('RANGE', {min: '0', max: '8'}, 'Budget')).toEqual({min: 0, max: 8});
  expect(() => fieldValue('RANGE', {min: '10', max: '8'}, 'Budget')).toThrow();
  expect(fieldValue('NUMBER', '', 'Experience')).toBeUndefined();
});


test('profile form validates both fields inline before writing and clears errors on correction', async () => {
  jest.spyOn(api, 'refreshUser').mockResolvedValue(user);
  jest.spyOn(matching, 'schema').mockResolvedValue({
    ...role, profileTemplate: {'Startup name': 'string', 'Team size': 'number'}, roleModules: [],
  });
  const profile = jest.spyOn(matching, 'profile').mockResolvedValue({});
  const navigation = {reset: jest.fn()};
  let tree: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<CreateProfileScreen navigation={navigation as any} route={{name: 'CreateProfileScreen'} as any}/>);
  });
  const field = (label: string) => tree!.root.findAllByType(ProfileField).find(f => f.props.label === label)!;
  const save = () => tree!.root.findAllByType(Action).find(a => a.props.title === 'Save profile')!.props.onPress();
  await act(async () => {
    field('Startup name').props.onChange('!!!');
    field('Team size').props.onChange('0');
  });
  expect(field('Startup name').props.error).toMatch(/letter or digit/);
  for (const invalid of ['0', '-1', '1.5', '1e2', 'two']) {
    await act(async () => field('Team size').props.onChange(invalid));
    expect(field('Team size').props.error).toMatch(/whole number/);
    await act(async () => save());
    expect(profile).not.toHaveBeenCalled();
  }
  await act(async () => {
    field('Startup name').props.onChange('R&D Labs');
    field('Team size').props.onChange('1');
  });
  expect(field('Startup name').props.error).toBeUndefined();
  expect(field('Team size').props.error).toBeUndefined();
  await act(async () => save());
  expect(profile).toHaveBeenCalledWith('Tester', {'Startup name': 'R&D Labs', 'Team size': 1});
  await act(async () => tree!.unmount());
});


test('role-change dialog requires explicit confirmation before clearing role data', async () => {
  const investor = {id: 'role-investor', roleName: 'Investor'};
  jest.spyOn(matching, 'roles').mockResolvedValue([role, investor]);
  jest.spyOn(api, 'refreshUser').mockResolvedValue(user);
  const assign = jest.spyOn(matching, 'assign').mockResolvedValue({});
  const navigation = {canGoBack: () => false, replace: jest.fn()};
  let tree: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<OnboardingReason navigation={navigation as any} route={{} as any}/>); });
  const open = () => tree!.root.findAllByType(Action).find(a => a.props.title === 'Select Investor')!.props.onPress();
  const press = (label: string) => tree!.root.findByType(Modal).findByProps({accessibilityLabel: label}).props.onPress();
  await act(async () => open());
  await act(async () => tree!.root.findByType(Modal).props.onRequestClose());
  expect(tree!.root.findAllByType(Modal)).toHaveLength(0);
  await act(async () => open());
  await act(async () => press('Cancel'));
  expect(tree!.root.findAllByType(Modal)).toHaveLength(0);
  expect(assign).not.toHaveBeenCalled();
  await act(async () => open());
  await act(async () => press('Change role'));
  expect(assign).toHaveBeenCalledWith(investor.id);
  await act(async () => tree!.unmount());
});

import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {ActivityIndicator, TextInput} from 'react-native';
import {Action} from '../src/components/MatchingForm';
import LoginScreen from '../src/screens/LoginScreen';
import SignupScreen from '../src/screens/SignupScreen';
import {activeFilterCount, filterOptions, includesPerson} from '../src/services/peopleQuery';

jest.mock('@react-navigation/native', () => ({useNavigation: () => ({canGoBack: () => false})}));
jest.mock('../src/components/Screen', () => ({children}: {children: React.ReactNode}) => children);

it.each([['login', LoginScreen], ['signup', SignupScreen]] as const)(
  '%s masks its password and exposes a working visibility button', async (_screen, Form) => {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<Form/>); });
  const input = () => tree.root.findAllByType(TextInput).find(field => field.props.accessibilityLabel === 'Password')!.props;
  await act(async () => input().onChangeText('example'));
  const toggle = () => tree.root.find(node =>
    ['Show password', 'Hide password'].includes(node.props.accessibilityLabel) && typeof node.props.onPress === 'function').props;
  expect(input().secureTextEntry).toBe(true);
  expect(toggle().accessibilityLabel).toBe('Show password');
  await act(async () => toggle().onPress());
  expect(input().secureTextEntry).toBe(false);
  expect(input().value).toBe('example');
  expect(toggle().accessibilityLabel).toBe('Hide password');
  await act(async () => toggle().onPress());
  expect(input().secureTextEntry).toBe(true);
  await act(async () => tree.unmount());
});

it('disables a busy save action and keeps its accessible label', async () => {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<Action title="Save profile" busy onPress={jest.fn()}/>); });
  const button = tree.root.find(node => node.props.accessibilityLabel === 'Save profile' && typeof node.props.onPress === 'function');
  expect(button.props.disabled).toBe(true);
  expect(button.props.accessibilityLabel).toBe('Save profile');
  expect(tree.root.findByType(ActivityIndicator)).toBeTruthy();
  await act(async () => tree.unmount());
});

it('matches any selection within each group and every selected group', () => {
  const person = {name: 'Sam', profileData: {City: 'Pune', industries: ['Design', 'Media'], yearsOfExperience: 3}};
  const options = filterOptions([{person, role: 'Founder'}]);
  expect(options.industry).toEqual(['Design', 'Media']);
  const q = {role: ['Investor','Founder'], city: ['pune'], industry: ['Media','Tech'], years: ['3–5 years']};
  expect(includesPerson(person, 'Founder', undefined, q)).toBe(true);
  expect(includesPerson(person, 'Founder', undefined, {...q, city: ['Mumbai']})).toBe(false);
  expect(includesPerson(person, 'Founder', undefined, {...q, years: ['1–2 years']})).toBe(false);
  expect(activeFilterCount({city: [], role: [], search: 'Sam'})).toBe(0);
});


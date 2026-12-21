import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {ActivityIndicator, TextInput} from 'react-native';
import {Action} from '../src/components/MatchingForm';
import {content,defaultAuthNotice} from '../src/services/content';
import LoginScreen from '../src/screens/LoginScreen';
import SignupScreen from '../src/screens/SignupScreen';
import api,{HttpError} from '../src/services/api';
import {isPlanRestriction} from '../src/services/planAccess';
import {isIdentityReturn} from '../src/navigation/identityReturn';
import {activeFilterCount, filterOptions, includesPerson} from '../src/services/peopleQuery';

const mockReset=jest.fn();
const mockNavigate=jest.fn();
jest.mock('../src/services/content',()=>({
  ...jest.requireActual('../src/services/content'),
  content:{page:async()=>({slug:'auth-notice',title:'Notice',content:'Admin-managed notice',updatedAt:'2026-12-20'})},
}));
jest.mock('@react-navigation/native', () => ({useNavigation: () => ({canGoBack: () => false,reset:mockReset,navigate:mockNavigate})}));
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
  expect(includesPerson(person,'Founder',undefined,{search:'sam'})).toBe(true);
  expect(includesPerson(person,'Founder',undefined,{search:'FOUND'})).toBe(true);
  expect(includesPerson(person,'Founder',undefined,{search:'Investor'})).toBe(false);
});

it('lets a member choose email OTP and sign in using the same email',async()=>{
  const send=jest.spyOn(api,'requestLoginEmailOtp').mockResolvedValue();
  const login=jest.spyOn(api,'loginWithEmailOtp').mockResolvedValue();
  const getUser=jest.spyOn(api,'getUser').mockResolvedValue({id:'otp-member',email:'member@example.test',fullName:'Member'});
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<LoginScreen/>);});
    const button=(label:string)=>tree.root.findAll(node=>typeof node.props.onPress==='function' && node.findAll(child=>child.props.children===label).length>0)
      .find(node=>node.props.disabled!==undefined)!;
    await act(async()=>button('Log in with email OTP').props.onPress());
    const email=()=>tree.root.findAllByType(TextInput).find(node=>node.props.placeholder==='Enter your email')!;
    await act(async()=>email().props.onChangeText('Member@Example.test'));
    await act(async()=>button('Send code').props.onPress());
    expect(send).toHaveBeenCalledWith('member@example.test');
    const code=tree.root.findAllByType(TextInput).find(node=>node.props.accessibilityLabel==='Email sign-in code')!;
    await act(async()=>code.props.onChangeText('123456'));
    await act(async()=>button('Log in').props.onPress());
    expect(login).toHaveBeenCalledWith('member@example.test','123456');
    expect(mockReset).toHaveBeenCalledWith({index:0,routes:[{name:'OnboardingReason'}]});
  }finally{if(tree)await act(async()=>tree.unmount());send.mockRestore();login.mockRestore();getUser.mockRestore();}
});

it('recognizes only plan entitlement errors as upgrade prompts',()=>{
  expect(isPlanRestriction(new HttpError(429,'Limit reached','SWIPE_LIMIT'))).toBe(true);
  expect(isPlanRestriction(new HttpError(403,'See who liked you is not included in your plan.'))).toBe(true);
  expect(isPlanRestriction(new HttpError(429,'Too many messages.'))).toBe(false);
  expect(isPlanRestriction(new HttpError(403,'Access denied.'))).toBe(false);
});

it('accepts only the fixed verification return link',()=>{
  expect(isIdentityReturn('match://identity-verification')).toBe(true);
  expect(isIdentityReturn('match://identity-verification/')).toBe(true);
  expect(isIdentityReturn('match://identity-verification?verified=true')).toBe(false);
  expect(isIdentityReturn('match://identity-verification/other')).toBe(false);
  expect(isIdentityReturn('https://example.invalid/identity-verification')).toBe(false);
});


it.each([LoginScreen,SignupScreen])('opens published policy pages before authentication',async(Form)=>{
  let tree!:renderer.ReactTestRenderer;
  mockNavigate.mockClear();
  await act(async()=>{tree=renderer.create(<Form/>);});
  const terms=tree.root.findAll(node=>node.props.accessibilityRole==='link' && typeof node.props.onPress==='function')[0];
  expect(terms).toBeDefined();
  await act(async()=>terms.props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith('ContentScreen',{kind:'terms',fromAuth:true});
  expect(tree.root.findAll(node=>node.props.children==='Admin-managed notice').length).toBeGreaterThan(0);
  await act(async()=>tree.unmount());
});

it('recognizes the existing Employee Past Experience field in Discover and Matches filters',()=>{
  const person={name:'Employee',profileData:{'Past Experience':4}};
  expect(includesPerson(person,'Employee',undefined,{years:['3–5 years']})).toBe(true);
  expect(includesPerson(person,'Employee',undefined,{years:['6–9 years']})).toBe(false);
});

it.each([LoginScreen,SignupScreen])('hides the default policy reminder and retains the policy links',async(Form)=>{
  const page=jest.spyOn(content,'page').mockResolvedValue({slug:'auth-notice',title:'Notice',content:defaultAuthNotice,updatedAt:'2026-12-20'});
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<Form/>);});
    expect(tree.root.findAll(node=>node.props.children===defaultAuthNotice)).toHaveLength(0);
    expect(tree.root.findAll(node=>node.props.accessibilityRole==='link' && typeof node.props.onPress==='function').length).toBeGreaterThanOrEqual(2);
  }finally{if(tree)await act(async()=>tree.unmount());page.mockRestore();}
});

import React from 'react';
import renderer, {act} from 'react-test-renderer';
import SettingsScreen from '../src/screens/SettingsScreen';
import {Action, PasswordField} from '../src/components/MatchingForm';
import {BrowseRow} from '../src/components/BrowseControls';
import api from '../src/services/api';

jest.mock('../src/components/Screen', () => ({children}: {children: React.ReactNode}) => children);
jest.mock('../src/components/MainHeader', () => 'MainHeader');

it('requires confirmation and resets the session only after successful deletion', async () => {
  const request = jest.spyOn(api,'request').mockRejectedValueOnce(Error('Incorrect password.')).mockResolvedValue({deleted:true});
  const clear = jest.spyOn(api,'clearAuth').mockResolvedValue(undefined);
  const navigation = {reset:jest.fn()};
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {tree=renderer.create(<SettingsScreen navigation={navigation as never} route={{} as never}/>);});
  const button = (label:string) => tree.root.find(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function');
  const submit = () => tree.root.findAllByType(Action).find(a=>a.props.title === 'Delete permanently')!;
  try {
    await act(async () => tree.root.findAllByType(BrowseRow).find(row=>row.props.title==='Delete my account')!.props.onPress!());
    expect(submit().props.disabled).toBe(true);
    await act(async () => tree.root.findByType(PasswordField).props.onChangeText!('first password'));
    await act(async () => submit().props.onPress());
    await act(async () => button('Cancel').props.onPress());
    expect(request).not.toHaveBeenCalled();
    await act(async () => submit().props.onPress());
    await act(async () => button('Delete my account').props.onPress());
    expect(clear).not.toHaveBeenCalled();
    await act(async () => tree.root.findByType(PasswordField).props.onChangeText!('current password'));
    await act(async () => submit().props.onPress());
    await act(async () => button('Delete my account').props.onPress());
    expect(request).toHaveBeenLastCalledWith('/api/community/me',{method:'DELETE',body:JSON.stringify({password:'current password'})});
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigation.reset).toHaveBeenCalledWith({index:0,routes:[{name:'LoginScreen'}]});
  } finally {
    await act(async () => tree.unmount());
    jest.restoreAllMocks();
  }
});

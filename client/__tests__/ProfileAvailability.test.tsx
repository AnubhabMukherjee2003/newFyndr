import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {TouchableOpacity} from 'react-native';
import ProfileScreen from '../src/screens/ProfileScreen';
import TrustProfileScreen from '../src/screens/TrustProfileScreen';
import api from '../src/services/api';
import {useCommunityAvailable} from '../src/services/capabilities';
import {BrowseRow} from '../src/components/BrowseControls';

jest.mock('../src/components/Screen', () => 'Screen');
jest.mock('../src/services/capabilities', () => ({useCommunityAvailable: jest.fn()}));
jest.mock('@react-navigation/native', () => ({useNavigation: () => ({}), useFocusEffect: jest.fn()}));
afterEach(() => jest.restoreAllMocks());

it.each([false, true])('shows both community profile actions with server support %s', async supported => {
  jest.mocked(useCommunityAvailable).mockReturnValue(supported);
  let tree!: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<ProfileScreen/>); });
  for (const title of ['Record intro video', 'Identity verification']) {
    expect(tree.root.findAll(node => node.props.children === title)).toHaveLength(0);
  }
  for (const title of ['Deactivate account', 'Trust profile & documents']) {
    const text = tree.root.findAll(node => node.props.children === title)[0];
    expect(text).toBeDefined();
    let row: renderer.ReactTestInstance | null = text;
    while (row && row.type !== TouchableOpacity) row = row.parent;
    expect(row?.props.disabled).toBe(!supported);
  }
  await act(async () => tree.unmount());
});

it.each(['me', 'another-member'])('omits previously uploaded pitch decks on profile %s', async personId => {
  jest.spyOn(api, 'request').mockResolvedValue({assets: [
    {id:'p',slot:'pitch',filename:'previous-deck.pdf'},
    {id:'d',slot:'document2',filename:'profile.pdf'},
    {id:'i',slot:'intro',filename:'intro.mp4'},
  ]});
  let tree!: renderer.ReactTestRenderer;
  const navigation = {navigate: jest.fn()};
  await act(async () => { tree = renderer.create(<TrustProfileScreen navigation={navigation as never} route={{params:{personId}} as never}/>); });
  expect(tree.root.findAllByType(BrowseRow).map(row=>row.props.title).sort()).toEqual(personId === 'me' ? ['Add document','Commitment level','Document 2','Identity verification','Intro video','LinkedIn profile','Record yourself'] : ['Document 2','Intro video']);
  const intro = tree.root.findAllByType(BrowseRow).find(row => row.props.title === 'Intro video')!;
  await act(async () => intro.props.onPress!());
  expect(navigation.navigate).toHaveBeenCalledWith('SavedIntroVideoScreen',{personId});
  if (personId === 'me') {
    const record = tree.root.findAllByType(BrowseRow).find(row => row.props.title === 'Record yourself')!;
    await act(async () => record.props.onPress!());
    expect(navigation.navigate).toHaveBeenCalledWith('RecordIntroVideoScreen');
  }
  await act(async () => tree.unmount());
});
import React from 'react';
import renderer,{act} from 'react-test-renderer';
import RecordIntroVideoScreen from '../src/screens/RecordIntroVideoScreen';
import SavedIntroVideoScreen from '../src/screens/SavedIntroVideoScreen';
import IntroVideoPlayer from '../src/components/IntroVideoPlayer';
import {pickIntroVideo,saveIntroVideo,getSavedIntroVideo} from '../src/services/introVideo';

jest.mock('../src/components/Screen',()=>({children}: {children:React.ReactNode})=>children);
jest.mock('../src/components/AuthHeader',()=> 'AuthHeader');
jest.mock('../src/components/IntroVideoPlayer',()=>({
  __esModule:true,default:'IntroVideoPlayer',videoTime:()=> '00:12',
}));
jest.mock('../src/services/introVideo',()=>({
  pickIntroVideo:jest.fn(),saveIntroVideo:jest.fn(),getSavedIntroVideo:jest.fn(),
}));
jest.mock('@react-navigation/native',()=>({
  useFocusEffect:(effect:()=>void)=>require('react').useEffect(effect,[effect]),
}));

const recording={uri:'file:///cache/intro.mp4',fileName:'intro.mp4',type:'video/mp4',duration:12};

beforeEach(()=>jest.clearAllMocks());

it.each([true,false])('reviews a camera or library video before saving (camera: %s)',async camera=>{
  jest.mocked(pickIntroVideo).mockResolvedValue(recording);
  jest.mocked(saveIntroVideo).mockResolvedValue(undefined);
  const navigation={isFocused:()=>true,replace:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  await act(async()=>{tree=renderer.create(<RecordIntroVideoScreen navigation={navigation as never} route={{params:undefined} as never}/>);});
  const press=(label:string)=>tree.root.find(node=>node.props.accessibilityLabel===label&&typeof node.props.onPress==='function').props.onPress();
  await act(async()=>press(camera?'Record intro video':'Choose saved video'));
  expect(pickIntroVideo).toHaveBeenCalledWith(camera);
  expect(tree.root.findByType(IntroVideoPlayer).props.uri).toBe(recording.uri);
  expect(saveIntroVideo).not.toHaveBeenCalled();
  await act(async()=>press('Save intro video'));
  expect(saveIntroVideo).toHaveBeenCalledWith(recording);
  expect(navigation.replace).toHaveBeenCalledWith('SavedIntroVideoScreen',{personId:'me'});
  await act(async()=>tree.unmount());
});

it.each(['me','peer'])('opens a saved introduction and refreshes the media link for %s',async personId=>{
  const video={id:'intro',filename:'intro.mp4',uri:'https://api.example.test/api/media/asset/intro?ticket=first'};
  const fresh={...video,uri:'https://api.example.test/api/media/asset/intro?ticket=second'};
  jest.mocked(getSavedIntroVideo).mockResolvedValueOnce(video).mockResolvedValueOnce(fresh);
  const navigation={replace:jest.fn(),goBack:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  await act(async()=>{tree=renderer.create(<SavedIntroVideoScreen navigation={navigation as never} route={{params:{personId}} as never}/>);});
  expect(getSavedIntroVideo).toHaveBeenCalledWith(personId);
  expect(tree.root.findByType(IntroVideoPlayer).props.uri).toBe(video.uri);
  await act(async()=>tree.root.findByType(IntroVideoPlayer).props.onRetry());
  expect(tree.root.findByType(IntroVideoPlayer).props.uri).toBe(fresh.uri);
  expect(getSavedIntroVideo).toHaveBeenCalledTimes(2);
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Choose saved video').length>0).toBe(personId==='me');
  await act(async()=>tree.unmount());
});

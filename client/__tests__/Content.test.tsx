import React from 'react';
import renderer,{act} from 'react-test-renderer';
import {Text} from 'react-native';
import api from '../src/services/api';
import {content} from '../src/services/content';
import ContentScreen from '../src/screens/ContentScreen';
import {browseCache} from '../src/services/browseCache';

jest.mock('../src/components/Screen',()=> 'Screen');
const originalFetch=global.fetch;
afterEach(async()=>{
  global.fetch=originalFetch;
  jest.restoreAllMocks();
  await api.clearAuth();
});

test('public content is readable without sending the member bearer token', async()=>{
  await api.saveToken('private-member-token');
  global.fetch=jest.fn().mockResolvedValue(new Response(JSON.stringify({slug:'privacy',title:'Privacy Policy',content:'Published text',updatedAt:'2026-12-20'}),{status:200}));
  const page=await content.page('privacy',true);
  expect(page.content).toBe('Published text');
  const [url,options]=(global.fetch as jest.Mock).mock.calls[0];
  expect(url).toContain('/api/cms/pages/privacy');
  expect(options.headers.has('Authorization')).toBe(false);
});

test('FAQ answers expand using the content returned by the server',async()=>{
  jest.spyOn(content,'faqs').mockResolvedValue([{id:1,question:'How do I chat?',answer:'Mutual matches can chat.',displayOrder:1}]);
  let tree!:renderer.ReactTestRenderer;
  await act(async()=>{tree=renderer.create(<ContentScreen navigation={{goBack:jest.fn()} as never}
    route={{key:'faq',name:'ContentScreen',params:{kind:'faq'}}}/>);});
  const has=(value:string)=>tree.root.findAllByType(Text).some(node=>node.props.children===value);
  expect(has('How do I chat?')).toBe(true);
  expect(has('Mutual matches can chat.')).toBe(false);
  const row=tree.root.findAll(node=>node.props.accessibilityState?.expanded===false && node.props.onPress)[0];
  await act(async()=>row.props.onPress());
  expect(has('Mutual matches can chat.')).toBe(true);
  await act(async()=>tree.unmount());
  browseCache.invalidate('cms/faq');
});

test('an unpublished policy has an explicit empty state',async()=>{
  jest.spyOn(content,'page').mockResolvedValue({slug:'terms',title:'Terms of Service',content:'',updatedAt:'2026-12-20'});
  let tree!:renderer.ReactTestRenderer;
  await act(async()=>{tree=renderer.create(<ContentScreen navigation={{goBack:jest.fn()} as never}
    route={{key:'terms',name:'ContentScreen',params:{kind:'terms',fromAuth:true}}}/>);});
  expect(tree.root.findAllByType(Text).some(node=>node.props.children==='This policy has not been published yet.')).toBe(true);
  await act(async()=>tree.unmount());
});

test('formatted policy and FAQ text render native text styles without exposing markup',async()=>{
  const document={type:'doc',content:[{type:'paragraph',content:[
    {type:'text',text:'Read '},{type:'text',text:'carefully',marks:[{type:'bold'},{type:'underline'}]},
  ]}]};
  jest.spyOn(content,'page').mockResolvedValue({slug:'terms',title:'Terms of Service',content:'Read carefully',richContent:document,updatedAt:'2026-12-20'});
  let tree!:renderer.ReactTestRenderer;
  await act(async()=>{tree=renderer.create(<ContentScreen navigation={{goBack:jest.fn()} as never}
    route={{key:'terms',name:'ContentScreen',params:{kind:'terms'}}}/>);});
  const bold=tree.root.findAllByType(Text).find(node=>node.props.children==='carefully');
  expect(bold?.props.style).toEqual(expect.objectContaining({fontWeight:'bold',textDecorationLine:'underline'}));
  await act(async()=>tree.unmount());
});

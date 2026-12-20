import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import NotificationCenter, {useNotifications} from '../src/components/NotificationCenter';
import api from '../src/services/api';
import {loadNoticeSnapshot, markConversationNoticesRead, noticeBadge, noticeTitle, type Notice} from '../src/services/notices';

let mockRefresh: () => Promise<void>;
jest.mock('../src/services/chatSocket', () => ({watchChat: (refresh:()=>Promise<void>) => {
  mockRefresh = refresh;
  void refresh();
  return Object.assign(()=>{}, {refresh});
}}));
jest.mock('../src/services/capabilities', () => ({useCommunityAvailable: () => true}));
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0})}));
const notice = (id:string, createdAt:string, kind='message', actorId='peer'): Notice =>
  ({id,actorId,name:'Member',kind,readAt:null,available:true,createdAt});
afterEach(()=>jest.restoreAllMocks());

test.each([[0,''],[1,'1'],[9,'9'],[10,'9+'],[100,'9+']])('caps the bell count %s', (n,label)=>{
  expect(noticeBadge(n)).toBe(label);
});

test('uses server count or counts older pages on the current hosted API', async ()=>{
  const row = notice('a','2026-01-01');
  const request = jest.spyOn(api,'request').mockResolvedValueOnce({items:[row],next:'older',unreadCount:12})
    .mockResolvedValueOnce({items:[{...row,readAt:'2026-01-02'}],next:'older'})
    .mockResolvedValueOnce({items:[notice('b','2025-12-31')],next:null});
  expect((await loadNoticeSnapshot()).count).toBe(12);
  expect((await loadNoticeSnapshot()).count).toBe(1);
  expect(request).toHaveBeenCalledTimes(3);
  expect(noticeTitle({...row,kind:'like',name:'Someone',actorId:'',available:false})).toBe('Someone liked your profile');
});

function Badge() {
  const {count} = useNotifications();
  return <Text>{noticeBadge(count)}</Text>;
}
test('updates badge, shows new notice once, and suppresses a banner for the active conversation',async()=>{
  const first = notice('first','2026-01-01');
  const second = notice('second','2026-01-02');
  const third = notice('third','2026-01-03');
  const request = jest.spyOn(api,'request').mockResolvedValue({items:[first],count:1,next:null,unreadCount:1});
  const open=jest.fn();
  let tree!:renderer.ReactTestRenderer;
  const render = (peer?:string) => <NotificationCenter active peer={peer} viewingInbox={false} onOpen={open}><Badge/></NotificationCenter>;
  const has = (value:string) => tree.root.findAllByType(Text).some(node=>node.props.children===value);
  try {
    await act(async()=>{tree=renderer.create(render());});
    expect(has('1')).toBe(true);
    expect(has('New message')).toBe(false);
    request.mockResolvedValue({items:[second,first],next:null,unreadCount:2});
    await act(async()=>{await mockRefresh();});
    expect(has('2')).toBe(true);
    expect(has('New message')).toBe(true);
    const close = tree.root.findAll(node=>node.props.accessibilityLabel==='Dismiss notification' && node.props.onPress)[0];
    await act(async()=>close.props.onPress());
    await act(async()=>{await mockRefresh();});
    expect(has('New message')).toBe(false);
    await act(async()=>tree.update(render('peer')));
    request.mockResolvedValue({items:[third,second,first],next:null,unreadCount:3});
    await act(async()=>{await mockRefresh();});
    expect(has('3')).toBe(true);
    expect(has('New message')).toBe(false);
    request.mockResolvedValue({items:[{...third,readAt:'2026-01-04'},second,first],next:null,unreadCount:2});
    await act(async()=>{await mockRefresh();});
    expect(has('2')).toBe(true);
  } finally {
    if(tree)await act(async()=>tree.unmount());
  }
});


test('clears only message notices for a fully read conversation, including older pages',async()=>{
  jest.spyOn(api,'getUser').mockResolvedValue({id:'viewer',email:'viewer@example.test',fullName:'Viewer'});
  const request=jest.spyOn(api,'request')
    .mockResolvedValueOnce({items:[notice('first','2026-01-02'),notice('like','2026-01-02','like'),notice('other','2026-01-02','message','other')],next:'older'})
    .mockResolvedValueOnce({items:[notice('second','2026-01-01')],next:null})
    .mockResolvedValueOnce([{id:'peer',unread:0},{id:'other',unread:1}])
    .mockResolvedValueOnce({count:2});
  await markConversationNoticesRead('peer');
  expect(request).toHaveBeenLastCalledWith('/api/community/notices/read',
    {method:'POST',body:JSON.stringify({ids:['first','second']})});
});

test('leaves notices unread if another message arrived before the conversation check',async()=>{
  jest.spyOn(api,'getUser').mockResolvedValue({id:'viewer',email:'viewer@example.test',fullName:'Viewer'});
  const request=jest.spyOn(api,'request').mockResolvedValueOnce({items:[notice('first','2026-01-01')],next:null})
    .mockResolvedValueOnce([{id:'peer',unread:1}]);
  await markConversationNoticesRead('peer');
  expect(request).toHaveBeenCalledTimes(2);
});

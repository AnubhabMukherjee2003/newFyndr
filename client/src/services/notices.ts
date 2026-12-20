import api from './api';

export type Notice = {id:string; actorId:string; name:string; kind:string; readAt:string|null; available:boolean; createdAt:string};
export type NoticePage = {items:Notice[]; next:string|null; unreadCount?:number};

export function noticeBadge(count: number) {
  return count > 9 ? '9+' : count > 0 ? String(count) : '';
}

export async function loadNoticeSnapshot() {
  const first = await api.request<NoticePage>('/api/community/notices');
  if (typeof first.unreadCount === 'number') return {items:first.items, count:first.unreadCount};
  // Older deployments return paginated notices. Count until the badge is capped.
  let count = first.items.filter(item => !item.readAt).length;
  let cursor = first.next;
  const seen = new Set<string>();
  while (count < 10 && cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const page = await api.request<NoticePage>('/api/community/notices?before=' + encodeURIComponent(cursor));
    count += page.items.filter(item => !item.readAt).length;
    cursor = page.next;
  }
  return {items:first.items, count};
}

// Older servers store chat notices separately from messages. Capture the
// notice IDs first, then confirm that the conversation is caught up, so a
// message arriving during this check cannot accidentally be marked read.
export async function markConversationNoticesRead(peer: string) {
  const owner = (await api.getUser())?.id;
  if (!owner) return;
  const ids: string[] = [];
  let cursor: string | null = null;
  const seen = new Set<string>();
  do {
    const page: NoticePage = await api.request<NoticePage>('/api/community/notices' +
      (cursor ? '?before=' + encodeURIComponent(cursor) : ''));
    ids.push(...page.items.filter(row=>row.kind==='message' && row.actorId===peer && !row.readAt).map(row=>row.id));
    cursor = page.next;
    if (cursor && seen.has(cursor)) break;
    if (cursor) seen.add(cursor);
  } while (cursor);
  if (!ids.length) return;
  const conversations = await api.request<{id:string;unread:number}[]>('/api/community/conversations');
  if (!conversations.some(row=>row.id===peer && row.unread===0)) return;
  for (let start=0; start<ids.length; start+=100) {
    if ((await api.getUser())?.id !== owner) return;
    await api.request('/api/community/notices/read',{
      method:'POST',body:JSON.stringify({ids:ids.slice(start,start+100)}),
    });
  }
}

export function noticeTitle(notice: Notice) {
  switch (notice.kind) {
    case 'message': return notice.name + ' sent you a message';
    case 'match': return 'You matched with ' + notice.name;
    case 'like': return notice.name + ' liked your profile';
    case 'super_like': return notice.name + ' sent you a Super Like';
    default: return 'Profile activity from ' + notice.name;
  }
}

export function newUnreadNotices(items: Notice[], previous: Notice[] | undefined) {
  if (!previous) return [];
  const known = new Set(previous.map(item => item.id));
  const newest = previous.reduce((stamp, item) => item.createdAt > stamp ? item.createdAt : stamp, '');
  return items.filter(item => !item.readAt && !known.has(item.id) && item.createdAt >= newest);
}

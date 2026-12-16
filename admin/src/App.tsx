import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import ModuleCatalogue from './ModuleCatalogue';
import OnboardingPreview from './OnboardingPreview';
import RoleMatching from './RoleMatching';
import {accountId, errorMessage, request, rolePath, sessionEvent} from './roleApi';
import type {Role, Preview} from './roleApi';
import './App.css';

type Draft = {original: Role | null; id: string; name: string; description: string; active: boolean; fields: {key: string; type: string}[]};
const makeDraft = (role: Role | null): Draft => ({
  original: role, id: role?.id || '', name: role?.roleName || '', description: role?.description || '', active: role?.isActive ?? true,
  fields: Object.entries(role?.profileTemplate || {}).map(([key,type]) => ({key,type})),
});

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('admin_token'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editorError, setEditorError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [configure, setConfigure] = useState<Role | null>(null);
  const [tab, setTab] = useState<'roles'|'modules'|'preview'>('roles');
  const [previewId, setPreviewId] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [draftOwner, setDraftOwner] = useState<string>();
  useEffect(() => {
    function syncSession() {
      const next = localStorage.getItem('admin_token');
      setToken(next);
      if (!next) {
        setLoading(true);
        setRoles([]); setConfigure(null); setPreview(null); setNotice('');
        setLoginError('Your session expired. Sign in again to continue.');
        setEditorError('');
      }
    }
    window.addEventListener(sessionEvent, syncSession);
    return () => window.removeEventListener(sessionEvent, syncSession);
  }, []);
  function signOut() {
    localStorage.removeItem('admin_token');
    setLoading(true); setToken(null); setRoles([]); setDraft(null); setConfigure(null);
    setTab('roles'); setPreviewId(''); setNotice(''); setLoginError('');
  }
  useEffect(() => {
    if (!token) return;
    let live = true;
    async function load() {
      setError('');
      try {
        const account = await request<{role: string}>('/users/me', token);
        if (!live) return;
        if (account.role !== 'ADMIN') throw new Error('This account needs administrator access to manage roles.');
        const list = await request<Role[]>('/admin/roles?includeInactive=true', token);
        if (live) setRoles(list);
      } catch (e) {
        if (live) setError(errorMessage(e));
      } finally {if (live) setLoading(false);}
    }
    void load();
    return () => {live = false;};
  }, [token, revision]);
  useEffect(() => {
    if (!token || tab !== 'preview' || !previewId) return;
    let live = true;
    request<Preview>(rolePath(previewId) + '/propagation-preview', token)
      .then(data => {if (live) setPreview(data);}).catch(e => {if (live) setPreviewError(errorMessage(e));});
    return () => {live = false;};
  }, [token, tab, previewId, revision]);
  async function login(e: FormEvent) {
    e.preventDefault(); setBusy(true); setLoginError('');
    try {
      const data = await request<{accessToken: string}>('/auth/login', null, 'POST', {email: email.trim(), password});
      if (!data.accessToken) throw new Error('The login response is missing the access token.');
      if (draft && (!draftOwner || draftOwner !== accountId(data.accessToken))) setDraft(null);
      setEditorError(''); setLoginError('');
      localStorage.setItem('admin_token', data.accessToken); setToken(data.accessToken); setPassword('');
    } catch (e) {setLoginError(errorMessage(e));}
    finally {setBusy(false);}
  }
  function open(role: Role | null) {
    setDraftOwner(accountId(token)); setEditorError(''); setNotice(''); setDraft(makeDraft(role));
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || busy) return;
    setBusy(true); setEditorError('');
    try {
      const id = draft.id.trim();
      const roleName = draft.name.trim();
      if (!roleName) throw new Error('Enter a display name.');
      if (!draft.original && id && roles.some(r => r.id === id)) throw new Error('This ID is already in use.');
      const fields = draft.fields.map(f => [f.key.trim(), f.type]);
      if (fields.some(([key]) => !key) || new Set(fields.map(([key]) => key)).size !== fields.length) throw new Error('Give each profile field a unique name.');
      const body = {roleName, description: draft.description.trim() || null, isActive: draft.active, profileTemplate: Object.fromEntries(fields)};
      const saved = draft.original
        ? await request<Role>(rolePath(draft.original.id), token, 'PATCH', body)
        : await request<Role>('/admin/roles', token, 'POST', {...body, ...(id ? {id} : {})});
      setRoles(list => [...list.filter(r => r.id !== saved.id), saved]);
      setNotice(saved.roleName + (saved.isActive ? ' saved. Tap Check again on the phone.' : ' saved as inactive.'));
      setDraft(null);
    } catch (e) {setEditorError(errorMessage(e));}
    finally {setBusy(false);}
  }
  async function remove(role: Role) {
    if (!window.confirm('Delete ' + role.roleName + '?')) return;
    setBusy(true); setNotice('');
    try {
      await request(rolePath(role.id), token, 'DELETE');
      setRoles(list => list.filter(r => r.id !== role.id));
      if (previewId === role.id) setPreviewId('');
    } catch (e) {setNotice(errorMessage(e));}
    finally {setBusy(false);}
  }
  if (!token) return <div className="login-screen"><div className="login-card glass-panel">
    <h2 className="neon-text">ADMIN PORTAL</h2><p>Sign in to manage role schemas.</p>
    {loginError && <p role="alert">{loginError}</p>}
    <form onSubmit={login}>
      <label className="field">Email address<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)}/></label>
      <label className="field">Password<input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}/></label>
      <button className="neon-btn login-btn" disabled={busy}>Sign In</button>
    </form></div></div>;
  return <div className="admin-container">
    <header className="dashboard-header"><h1>Matchmaking Engine <span className="neon-text">Admin</span></h1>
      <button className="secondary-btn" onClick={signOut}>Sign out</button></header>
    <nav className="tabs"><button className={'tab-btn ' + (tab === 'roles' ? 'active' : '')} onClick={() => setTab('roles')}>Role Schemas</button>
      <button className={'tab-btn ' + (tab === 'modules' ? 'active' : '')} onClick={() => setTab('modules')}>Module catalogue</button>
      <button className={'tab-btn ' + (tab === 'preview' ? 'active' : '')} onClick={() => {setPreview(null); setPreviewError(''); setTab('preview'); if (tab === 'preview') setRevision(n => n + 1);}}>Propagation Hints</button></nav>
    <main className="glass-panel panel-container">
      {loading ? <p>Loading roles…</p> : error ? <><p role="alert">{error}</p><button className="secondary-btn" onClick={() => setRevision(n => n+1)}>Try again</button></> :
        tab === 'modules' ? <ModuleCatalogue token={token}/> : tab === 'roles' ? <>
          <div className="panel-header"><h2>Configured Role Schemas</h2><button className="neon-btn" onClick={() => open(null)}>+ Add Role Schema</button></div>
          {notice && <p role="status">{notice}</p>}
          {roles.length === 0 ? <p>No role schemas created yet.</p> : <div className="table-scroll"><table className="custom-table"><thead><tr>
            <th>ID</th><th>Role name</th><th>Status</th><th>Actions</th></tr></thead><tbody>{roles.map(r => <tr key={r.id}>
              <td>{r.id}</td><td>{r.roleName}</td><td>{r.isActive ? 'Active' : 'Inactive'}</td><td><div className="action-links">
                <button className="edit-link" onClick={() => open(r)}>Edit</button>
                <button className="edit-link" onClick={() => setConfigure(r)}>Matching settings</button>
                <button className="delete-link" disabled={busy} onClick={() => remove(r)}>Delete</button></div></td>
            </tr>)}</tbody></table></div>}
        </> : <>
          <h2>Propagation preview</h2>
          {roles.length ? <label className="field preview-field">Source role<select value={previewId} onChange={e => {setPreview(null); setPreviewError(''); setPreviewId(e.target.value);}}>
            <option value="">Choose a role</option>{roles.map(r => <option key={r.id} value={r.id}>{r.roleName}</option>)}</select></label> : <p>Create a role to preview its matching configuration.</p>}
          {roles.some(r => r.id === previewId && r.isActive) && <OnboardingPreview key={previewId} roleId={previewId} token={token}/>}
          {previewError && <p role="alert">{previewError}</p>}
          {previewId && !preview && !previewError && <p>Loading preview…</p>}
          {preview && (preview.assignedTargets.length ? preview.assignedTargets.map(t => <p key={t.targetRoleId}>{t.targetRoleName} · {t.provideModules.join(', ') || 'No provider modules'}</p>) : <p>No assigned roles.</p>)}
        </>}
    </main>
    {configure && <RoleMatching key={configure.id} token={token} role={configure} roles={roles} onClose={() => setConfigure(null)}/>}
    {draft && <div className="modal-overlay"><form className="modal-content glass-panel" role="dialog" aria-label="Role schema" onSubmit={save}>
      <h2 className="modal-title neon-text">{draft.original ? 'Edit Role' : 'Create New Role Schema'}</h2>
      {editorError && <p role="alert">{editorError}</p>}
      <label className="field">Unique ID (optional)<input disabled={!!draft.original} value={draft.id} placeholder="Generated if empty" onChange={e => setDraft({...draft, id: e.target.value})}/></label>
      <label className="field">Display Name<input required value={draft.name} onChange={e => setDraft({...draft, name: e.target.value})}/></label>
      <label className="field">Description<input value={draft.description} onChange={e => setDraft({...draft, description: e.target.value})}/></label>
      <label className="check-field"><input type="checkbox" checked={draft.active} onChange={e => setDraft({...draft, active: e.target.checked})}/> Active in mobile onboarding</label>
      <h3>Profile fields</h3>
      {draft.fields.map((field, index) => <div className="kv-row" key={index}>
        <label className="field">Field name<input required value={field.key} onChange={e => setDraft({...draft, fields: draft.fields.map((f,i) => i === index ? {...f,key:e.target.value} : f)})}/></label>
        <label className="field">Field type<select value={field.type} onChange={e => setDraft({...draft, fields: draft.fields.map((f,i) => i === index ? {...f,type:e.target.value} : f)})}>
          <option value="string">Text</option><option value="number">Number</option><option value="url">URL</option>
        </select></label><button type="button" className="remove-btn" onClick={() => setDraft({...draft, fields: draft.fields.filter((_,i) => i !== index)})}>Remove</button></div>)}
      <button type="button" className="secondary-btn" onClick={() => setDraft({...draft,fields:[...draft.fields,{key:'',type:'string'}]})}>+ Add Profile Field</button>
      <div className="modal-buttons"><button disabled={busy} type="button" className="secondary-btn" onClick={() => setDraft(null)}>Cancel</button>
        <button disabled={busy} className="neon-btn">{busy ? 'Saving…' : 'Save Role Schema'}</button></div>
    </form></div>}
  </div>;
}
export default App;

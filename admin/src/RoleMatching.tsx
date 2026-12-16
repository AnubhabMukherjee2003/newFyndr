import {useEffect, useState} from 'react';
import {errorMessage, request, rolePath} from './roleApi';
import {strategies, valueTypes} from './moduleContract';
import type {CatalogueModule} from './moduleContract';
import type {Role, RoleDetails} from './roleApi';

export default function RoleMatching({token, role, roles, onClose}: {token: string; role: Role; roles: Role[]; onClose: () => void}) {
  const [details, setDetails] = useState<RoleDetails>();
  const [targets, setTargets] = useState<string[]>([]);
  const [modules, setModules] = useState<CatalogueModule[]>([]);
  const [target, setTarget] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [question, setQuestion] = useState('');
  const [editing, setEditing] = useState<RoleDetails['roleModules'][number] | null>(null);
  const [strategy, setStrategy] = useState('');
  const [weight, setWeight] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const path = rolePath(role.id);
  useEffect(() => {
    let live = true;
    Promise.all([request<RoleDetails>(path, token), request<CatalogueModule[]>('/modules', token)])
      .then(([data, catalogue]) => {
        if (!live) return;
        setDetails(data); setTargets(data.assignedRoleLinks.map(link => link.targetRoleId)); setModules(catalogue);
      }).catch(e => {if (live) setError(errorMessage(e));});
    return () => {live = false;};
  }, [path, token]);
  async function change(action: () => Promise<unknown>) {
    setBusy(true); setError('');
    try {
      await action();
      const data = await request<RoleDetails>(path, token);
      setDetails(data); setTargets(data.assignedRoleLinks.map(link => link.targetRoleId));
    } catch (e) {setError(errorMessage(e));}
    finally {setBusy(false);}
  }
  function resetRequirement() {
    setEditing(null); setTarget(''); setModuleId(''); setQuestion(''); setWeight('1'); setStrategy('');
  }
  const selected = editing?.module ?? modules.find(m => m.id === moduleId);
  const assigned = details?.assignedRoleLinks.map(link => link.targetRoleId) || [];
  return <div className="modal-overlay"><div className="modal-content glass-panel" role="dialog" aria-label="Matching settings">
    <h2 className="modal-title">{role.roleName} matching settings</h2>
    {error && <p role="alert">{error}</p>}
    {!details && !error && <p>Loading settings…</p>}
    {details && <fieldset disabled={busy}>
      <h3>Assigned roles</h3>
      {roles.filter(r => r.id !== role.id && (r.isActive || assigned.includes(r.id))).map(r => <label key={r.id} className="check-field">
        <input type="checkbox" checked={targets.includes(r.id)} onChange={e => setTargets(e.target.checked ? [...targets,r.id] : targets.filter(id => id !== r.id))}/> {r.roleName}
      </label>)}
      {roles.every(r => r.id === role.id || !r.isActive) && <p>Create another active role to enable matching.</p>}
      <button className="secondary-btn" onClick={() => change(() => request(path + '/assigned-roles', token, 'PUT', {targetRoleIds: targets}))}>Save assigned roles</button>
      <h3>Matching questions</h3>
      {details.roleModules.map(row => <div key={row.id} className="saved-question">
        <span>{row.direction === 'REQUIRE' ? row.requirementQuestion : row.module.providerQuestion} · {row.module.name}</span>
        {row.direction === 'REQUIRE' && <span>For {roles.find(r => r.id === row.targetRoleId)?.roleName} · Weight {row.weight ?? 1} · {row.matchStrategy ?? row.module.defaultMatchStrategy}</span>}
        {row.direction === 'REQUIRE' && <button className="edit-link" onClick={() => {
          setEditing(row); setTarget(row.targetRoleId ?? ''); setModuleId(row.module.id); setQuestion(row.requirementQuestion ?? '');
          setWeight(String(row.weight ?? 1)); setStrategy(row.matchStrategy ?? '');
        }}>Edit requirement</button>}
        {row.direction === 'REQUIRE' && <button className="remove-btn" onClick={() => {
          if (window.confirm('Remove this requirement?')) void change(async () => {
            await request('/admin/roles/role-modules/' + encodeURIComponent(row.id), token, 'DELETE');
            if (editing?.id === row.id) resetRequirement();
          });
        }}>Remove requirement</button>}
      </div>)}
      {(editing || (assigned.length > 0 && modules.length > 0)) && <form className="requirement-form" onSubmit={e => {
        e.preventDefault();
        void change(async () => {
          const body = {requirementQuestion: question.trim(), weight: Number(weight), matchStrategy: strategy || null};
          if (editing) await request('/admin/roles/role-modules/' + encodeURIComponent(editing.id), token, 'PATCH', body);
          else await request(path + '/requirements', token, 'POST', {...body, targetRoleId: target, moduleId});
          resetRequirement();
        });
      }}>
        <h3>{editing ? 'Edit requirement' : 'New requirement'}</h3>
        <label className="field">Target role<select disabled={!!editing} required value={target} onChange={e => setTarget(e.target.value)}><option value="">Choose a role</option>
          {roles.filter(r => assigned.includes(r.id)).map(r => <option key={r.id} value={r.id}>{r.roleName}</option>)}</select></label>
        <label className="field">Module<select disabled={!!editing} required value={moduleId} onChange={e => {setModuleId(e.target.value); setStrategy('');}}><option value="">Choose a module</option>
          {(editing ? [editing.module] : modules).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="field">Requirement question<input required value={question} onChange={e => setQuestion(e.target.value)}/></label>
        <label className="field">Weight<input required type="number" min="0" step="any" value={weight} onChange={e => setWeight(e.target.value)}/></label>
        <label className="field">Matching strategy<select value={strategy} onChange={e => setStrategy(e.target.value)}>
          <option value="">Use module default{selected ? ' · ' + selected.defaultMatchStrategy : ''}</option>
          {selected && strategies[valueTypes[selected.inputType]].map(s => <option key={s}>{s}</option>)}</select></label>
        {editing && <button type="button" className="edit-link" onClick={resetRequirement}>Cancel edit</button>}
        <button className="secondary-btn" disabled={!question.trim()}>Save requirement</button>
      </form>}
      {!modules.length && <p>No active modules are available for matching questions.</p>}
    </fieldset>}
    <div className="modal-buttons"><button className="secondary-btn" disabled={busy} onClick={onClose}>Close</button></div>
  </div></div>;
}

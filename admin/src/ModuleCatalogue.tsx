import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import type {FormEvent} from 'react';
import {errorMessage, request} from './roleApi';
import {strategies, valueTypes} from './moduleContract';
import type {CatalogueModule, InputType} from './moduleContract';

const path = '/admin/modules';
const empty: CatalogueModule = {
  id: '', key: '', name: '', description: '', providerQuestion: '', inputType: 'TEXT',
  options: null, defaultMatchStrategy: 'NONE', isActive: true,
};

export default function ModuleCatalogue({token}: {token: string}) {
  const [rows, setRows] = useState<CatalogueModule[]>([]);
  const [draft, setDraft] = useState<CatalogueModule | null>(null);
  const [original, setOriginal] = useState<CatalogueModule | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    request<CatalogueModule[]>(path + '?includeInactive=true', token)
      .then(data => {if (live) setRows(data);})
      .catch(e => {if (live) setError(errorMessage(e));})
      .finally(() => {if (live) setLoading(false);});
    return () => {live = false;};
  }, [token, revision]);
  function reload() {
    setLoading(true); setError(''); setRevision(n => n + 1);
  }
  function change(values: Partial<CatalogueModule>) {
    setDraft(current => current && {...current, ...values});
  }
  async function open(id?: string) {
    setBusy(true); setError('');
    try {
      const module = id ? await request<CatalogueModule>(path + '/' + encodeURIComponent(id), token) : empty;
      setOriginal(module); setDraft(module);
    } catch (e) {setError(errorMessage(e));}
    finally {setBusy(false);}
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || busy) return;
    setBusy(true); setError('');
    try {
      const {id, inputType, isActive, defaultMatchStrategy} = draft;
      const options = draft.options?.map(o => ({value: o.value.trim(), ...(o.label?.trim() ? {label: o.label.trim()} : {})})) ?? null;
      if (options && (!options.length || options.some(o => !o.value) || new Set(options.map(o => o.value)).size !== options.length)) {
        throw Error('Give each choice a unique, non-empty value.');
      }
      const previousOptions = original?.options ?? null;
      const optionsChanged = options === null ? previousOptions !== null
        : previousOptions === null || options.length !== previousOptions.length || options.some((o, i) =>
          o.value !== previousOptions[i].value || (o.label ?? '') !== (previousOptions[i].label ?? ''));
      const body = {key: draft.key.trim(), name: draft.name.trim(), providerQuestion: draft.providerQuestion.trim(),
        description: draft.description?.trim() || null, inputType, valueType: valueTypes[inputType], isActive, defaultMatchStrategy,
        ...(!id || optionsChanged ? {options} : {}),
      };
      if (!body.key || !body.name || !body.providerQuestion) throw Error('Enter a key, name and provider question.');
      await request(id ? path + '/' + encodeURIComponent(id) : path, token, id ? 'PATCH' : 'POST', body);
      setDraft(null); reload();
    } catch (ex) {setError(errorMessage(ex));}
    finally {setBusy(false);}
  }
  async function remove(row: CatalogueModule) {
    if (!window.confirm('Remove ' + row.name + '? Modules used by roles will be deactivated. Unused modules will be deleted.')) return;
    setBusy(true); setError('');
    try {await request(path + '/' + encodeURIComponent(row.id), token, 'DELETE'); reload();}
    catch (e) {setError(errorMessage(e));}
    finally {setBusy(false);}
  }
  return <>
    <div className="panel-header"><h2>Module catalogue</h2><button className="neon-btn" disabled={busy} onClick={() => open()}>Add module</button></div>
    {!draft && error && <p role="alert">{error} <button className="edit-link" onClick={reload}>Reload</button></p>}
    {loading ? <p>Loading modules…</p> : rows.length ? <div className="table-scroll"><table className="custom-table">
      <thead><tr><th>Module</th><th>Input type</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}><td>{row.name}</td><td>{row.inputType}</td><td>{row.isActive ? 'Active' : 'Inactive'}</td>
        <td><div className="action-links"><button className="edit-link" disabled={busy} onClick={() => open(row.id)}>Edit</button>
        <button className="delete-link" disabled={busy} onClick={() => remove(row)}>Remove</button></div></td></tr>)}</tbody>
    </table></div> : !error && <p>Create a module to add matching questions to a role.</p>}
    {draft && createPortal(<div className="modal-overlay"><form className="modal-content glass-panel" role="dialog" aria-label="Module editor" onSubmit={save}>
      <h2 className="modal-title">{draft.id ? 'Edit module' : 'New module'}</h2>
      {error && <p role="alert">{error}</p>}
      <label className="field">Module key<input required value={draft.key} onChange={e => change({key: e.target.value})}/></label>
      <label className="field">Display name<input required value={draft.name} onChange={e => change({name: e.target.value})}/></label>
      <label className="field">Description<input value={draft.description ?? ''} onChange={e => change({description: e.target.value})}/></label>
      <label className="field">Provider question<input required value={draft.providerQuestion} onChange={e => change({providerQuestion: e.target.value})}/></label>
      <label className="field">Answer format<select value={draft.inputType} onChange={e => {
        const inputType = e.target.value as InputType;
        change({inputType, options: inputType.endsWith('_SELECT') ? draft.options ?? [{value: ''}] : null,
          defaultMatchStrategy: strategies[valueTypes[inputType]].includes(draft.defaultMatchStrategy) ? draft.defaultMatchStrategy : 'NONE'});
      }}>{Object.keys(valueTypes).map(type => <option key={type}>{type}</option>)}</select></label>
      {draft.options && <fieldset><legend>Choices</legend>{draft.options.map((opt, index, options) => <div className="kv-row" key={index}>
        <label className="field">Stored value<input required value={opt.value} onChange={e => change({options: options.map((o,i) => i === index ? {...o, value: e.target.value} : o)})}/></label>
        <label className="field">Display label<input value={opt.label ?? ''} onChange={e => change({options: options.map((o,i) => i === index ? {...o, label: e.target.value} : o)})}/></label>
        <button type="button" className="remove-btn" onClick={() => change({options: options.filter((_,i) => i !== index)})}>Remove choice</button>
      </div>)}<button type="button" className="secondary-btn" onClick={() => change({options: [...draft.options!, {value: ''}]})}>Add choice</button></fieldset>}
      <label className="field">Default matching strategy<select value={draft.defaultMatchStrategy} onChange={e => change({defaultMatchStrategy: e.target.value})}>
        {strategies[valueTypes[draft.inputType]].map(s => <option key={s}>{s}</option>)}</select></label>
      <label className="check-field"><input type="checkbox" checked={draft.isActive} onChange={e => change({isActive: e.target.checked})}/>Active</label>
      <div className="modal-buttons"><button type="button" className="secondary-btn" disabled={busy} onClick={() => {setDraft(null); setError('');}}>Cancel</button>
        <button className="neon-btn" disabled={busy}>Save module</button></div>
    </form></div>, document.body)}
  </>;
}

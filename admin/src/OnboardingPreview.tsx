import {useEffect, useState} from 'react';
import {errorMessage, request} from './roleApi';
import type {RoleDetails} from './roleApi';

export default function OnboardingPreview({roleId, token}: {roleId: string; token: string}) {
  const [schema, setSchema] = useState<RoleDetails>();
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    request<RoleDetails>('/roles/' + encodeURIComponent(roleId) + '/onboarding-schema', token)
      .then(data => {if (live) setSchema(data);}).catch(e => {if (live) setError(errorMessage(e));});
    return () => {live = false;};
  }, [roleId, token]);
  return <section><h3>Mobile onboarding preview</h3>
    {error ? <p role="alert">{error}</p> : !schema ? <p>Loading schema…</p> : <>
      <p>Name and profile photo</p>
      {Object.entries(schema.profileTemplate || {}).map(([field, type]) => <p key={field}>{field} · {String(type)}</p>)}
      {schema.roleModules.filter(q => q.module.isActive).map(q => <div key={q.id}>
        <p>{q.direction === 'PROVIDE' ? 'What you offer' : 'What you’re looking for'} · {q.requirementQuestion || q.module.providerQuestion} · {q.module.inputType}</p>
        {q.module.options?.length ? <p>{q.module.options.map(o => o.label || o.value).join(', ')}</p> : null}
      </div>)}
    </>}
  </section>;
}

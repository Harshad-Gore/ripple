import { useEffect, useRef, useState } from 'react'
import { upsert } from './records.ts'
import { kinds, environments, priorities, type Resource } from '../../../../../packages/contracts/workspace.ts'

type Props = {
  resources: Resource[]
  item?: Resource
  close: () => void
  save: (resources: Resource[]) => Promise<void>
}

export function Editor({ resources, item, close, save }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, report] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { dialog.current?.showModal() }, [])
  async function submit(next: Resource[]) {
    setBusy(true)
    try {
      await save(next)
      close()
    } catch (error) {
      report((error as Error).message)
      setBusy(false)
    }
  }
  return <dialog ref={dialog} onCancel={event => busy ? event.preventDefault() : close()} aria-labelledby="title">
    <form onSubmit={event => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const field = (key: string) => String(data.get(key) ?? '').trim()
      const links = resources.filter(r => r !== item && field('link:' + r.name))
      const record: Resource = {
        id: item?.id ?? crypto.randomUUID(),
        environment: (field('environment') || undefined) as Resource['environment'],
        criticality: field('criticality') as Resource['criticality'],
        technology: field('technology'), description: field('description'), repository: field('repository'),
        tags: field('tags').split(',').map(tag => tag.trim()).filter(Boolean),
        optional: links.filter(r => field('link:' + r.name) === 'optional').map(r => r.name),
        name: String(data.get('name')).trim(), owner: String(data.get('owner')).trim(),
        kind: data.get('kind') as Resource['kind'], needs: links.map(r => r.name)
      }
      void submit(upsert(resources, record, item))
    }}>
      <h2 id="title">{item ? 'Edit resource' : 'Add resource'}</h2>
      <label>Name<input required name="name" maxLength={40} defaultValue={item?.name} /></label>
      <label>Type<select name="kind" defaultValue={item?.kind}>{kinds.map(k => <option key={k}>{k}</option>)}</select></label>
      <label>Owner<input required name="owner" maxLength={60} defaultValue={item?.owner} /></label>
      <div className="pair">
        <label>Environment<select name="environment" defaultValue={item?.environment ?? ''}>
          <option value="">Unspecified</option>
          {environments.map(e => <option key={e}>{e}</option>)}
        </select></label>
        <label>Criticality<select name="criticality" defaultValue={item?.criticality ?? 'Standard'}>
          {priorities.map(p => <option key={p}>{p}</option>)}
        </select></label>
      </div>
      <details><summary>Technology and documentation</summary>
        <label>Technology<input name="technology" defaultValue={item?.technology} maxLength={80} /></label>
        <label>Repository URL<input type="url" name="repository" defaultValue={item?.repository} maxLength={500} /></label>
        <label>Tags, comma separated<input name="tags" defaultValue={item?.tags?.join(', ')} /></label>
        <label>Description<input name="description" defaultValue={item?.description} maxLength={500} /></label>
      </details>
      <fieldset><legend>Depends on</legend>
        {resources.filter(r => r !== item).map(r => <label className="linkType" key={r.name}>
          {r.name}<select name={'link:' + r.name} defaultValue={item?.optional?.includes(r.name) ? 'optional' : item?.needs.includes(r.name) ? 'required' : ''}>
            <option value="">None</option><option value="required">Required</option><option value="optional">Optional</option>
          </select>
        </label>)}
        {resources.length === Number(!!item) && <small>Add another resource to link it here.</small>}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        {item && <button type="button" disabled={busy} className="danger" onClick={() => {
          if (resources.some(r => r.needs.includes(item.name))) return report('Remove incoming links first.')
          if (confirm('Delete ' + item.name + ' and its outgoing links?')) void submit(resources.filter(r => r !== item))
        }}>Delete</button>}
        <button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button disabled={busy} className="primary">{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  </dialog>
}

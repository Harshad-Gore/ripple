import { onBackdrop } from '../../dialog.ts'
import { X, Trash2, Link2 } from 'lucide-react'
import { ResourceIcon } from './Topology.tsx'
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
  const [query, search] = useState('')
  const [dirty, markDirty] = useState(false)
  const [discard, askDiscard] = useState(false)
  function dismiss() {
    if (busy) return
    if (!dirty) return close()
    confirmDelete(false)
    askDiscard(true)
  }
  const [deleting, confirmDelete] = useState(false)
  const choices = resources.filter(r => r !== item)
  const visible = choices.filter(r => r.name.toLowerCase().includes(query.toLowerCase().trim()))
  const [error, report] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    dialog.current?.showModal()
    dialog.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus()
  }, [])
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
  return <dialog className="editor" ref={dialog} aria-labelledby="title"
    onPointerDown={event => { if (onBackdrop(event)) dismiss() }}
    onCancel={event => { event.preventDefault(); dismiss() }}>
    <form onChange={event => {
      if (event.target instanceof Element && event.target.hasAttribute('name')) {
        markDirty(true)
        askDiscard(false)
        confirmDelete(false)
      }
    }} onSubmit={event => {
      event.preventDefault()
      if (deleting || discard) return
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
      <div className="editorTitle"><h2 id="title">{item ? 'Edit resource' : 'Add resource'}</h2>
        <button type="button" aria-label="Close editor" onClick={dismiss} disabled={busy}><X /></button>
      </div>
      <div className="editorBody">
      <div className="pair">
      <label>Name<input required name="name" placeholder="Resource name" maxLength={40} defaultValue={item?.name} /></label>
      <label>Type<select name="kind" defaultValue={item?.kind}>{kinds.map(k => <option key={k}>{k}</option>)}</select></label>
      </div>
      <label>Owner<input required name="owner" placeholder="Responsible team" maxLength={60} defaultValue={item?.owner} /></label>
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
      <div className="linkHead"><Link2 size={15} />Dependencies
        {choices.length > 4 && <input type="text" aria-label="Filter dependencies" placeholder="Find a resource" value={query}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} onChange={e => search(e.target.value)} />}
      </div>
      <fieldset aria-label="Dependencies">
        {choices.map(r => <label hidden={!visible.includes(r)} className="linkType" key={r.name}>
          <ResourceIcon item={r} /><span>{r.name}</span><select name={'link:' + r.name} defaultValue={item?.optional?.includes(r.name) ? 'optional' : item?.needs.includes(r.name) ? 'required' : ''}>
            <option value="">None</option><option value="required">Required</option><option value="optional">Optional</option>
          </select>
        </label>)}
        {!!choices.length && !visible.length && <small>No matching resources</small>}
        {!choices.length && <small>Add another resource to link it here.</small>}
      </fieldset>
      </div>
      {error && <p role="alert">{error}</p>}
      {discard ? <div className="actions confirm">
        <span>Discard unsaved changes?</span>
        <button type="button" onClick={() => askDiscard(false)}>Keep editing</button>
        <button type="button" className="danger" onClick={close}>Discard</button>
      </div> : deleting ? <div className="actions confirm">
        <span>Delete {item?.name} and its outgoing links?</span>
        <button type="button" disabled={busy} onClick={() => confirmDelete(false)}>Keep</button>
        <button type="button" className="danger" disabled={busy} onClick={() => void submit(resources.filter(r => r !== item))}>Delete</button>
      </div> : <div className="actions">
        {item && <button type="button" disabled={busy} className="danger" onClick={() => {
          if (resources.some(r => r.needs.includes(item.name))) return report('Remove incoming links first.')
          report('')
          confirmDelete(true)
        }}><Trash2 />Delete</button>}
        <button type="button" disabled={busy} onClick={dismiss}>Cancel</button>
        <button disabled={busy} className="primary">{busy ? 'Saving…' : item ? 'Save changes' : 'Add resource'}</button>
      </div>}
    </form>
  </dialog>
}

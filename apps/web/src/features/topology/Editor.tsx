import { useEffect, useRef, useState } from 'react'
import { kinds, type Resource } from '../../../../../packages/contracts/workspace.ts'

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
      const record = {
        name: String(data.get('name')).trim(), owner: String(data.get('owner')).trim(),
        kind: data.get('kind') as Resource['kind'], needs: data.getAll('needs').map(String)
      }
      void submit(item ? resources.map(r => r === item ? record : r) : [...resources, record])
    }}>
      <h2 id="title">{item ? 'Edit resource' : 'Add resource'}</h2>
      <label>Name<input required name="name" readOnly={!!item} maxLength={40} defaultValue={item?.name} /></label>
      <label>Type<select name="kind" defaultValue={item?.kind}>{kinds.map(k => <option key={k}>{k}</option>)}</select></label>
      <label>Owner<input required name="owner" maxLength={60} defaultValue={item?.owner} /></label>
      <fieldset><legend>Depends on</legend>
        {resources.filter(r => r !== item).map(r => <label key={r.name}>
          <input type="checkbox" name="needs" value={r.name} defaultChecked={item?.needs.includes(r.name)} />{r.name}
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

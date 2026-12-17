import { useEffect, useState, type PointerEvent } from 'react'
import { ArrowRight, Trash2, X } from 'lucide-react'
import { changeLink, type Link } from './records.ts'
import type { Point, Resource } from './layout.ts'

type Drag = { source: Resource, point: Point, over?: string }
type Save = (next: Resource[]) => Promise<void>

export function useConnections(resources: Resource[], save?: Save) {
  const [picking, pick] = useState(false)
  const [draft, setDraft] = useState<Link>()
  const [drag, setDrag] = useState<Drag>()
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  function open(link?: Link) {
    if (busy) return
    warn('')
    pick(false)
    setDrag(undefined)
    setDraft(link)
  }
  useEffect(() => {
    if ((!drag && !draft && !picking) || busy) return
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        e.stopPropagation()
        open()
      }
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [!!drag, !!draft, picking, busy])
  useEffect(() => { open() }, [resources, !!save])

  function choose(source: Resource, target: string) {
    if (target === source.name) return open()
    const original = source.needs.includes(target) ? target : undefined
    open({ source, target, original, optional: !!source.optional?.includes(target) })
  }
  function pointAt(e: PointerEvent<HTMLButtonElement>) {
    const board = e.currentTarget.parentElement!
    const rect = board.getBoundingClientRect()
    const scale = new DOMMatrix(getComputedStyle(board).transform).a
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>('.node')
    return {
      point: { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale },
      over: hit?.title
    }
  }
  function port(source: Resource) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        e.stopPropagation()
        if (!e.isPrimary || e.button !== 0 || busy) return
        e.currentTarget.setPointerCapture(e.pointerId)
        open()
        setDrag({ source, ...pointAt(e) })
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        if (drag && e.currentTarget.hasPointerCapture(e.pointerId))
          setDrag({ source, ...pointAt(e) })
      },
      onPointerUp(e: PointerEvent<HTMLButtonElement>) {
        if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const { over } = pointAt(e)
        choose(source, over ?? '')
      },
      onPointerCancel() { setDrag(undefined) },
      onClick(e: React.MouseEvent) { if (!e.detail) choose(source, '') }
    }
  }
  async function apply() {
    if (!draft || !save || busy) return
    wait(true)
    warn('')
    try {
      await save(changeLink(resources, draft))
      setDraft(undefined)
    } catch (e) {
      warn((e as Error).message)
    } finally { wait(false) }
  }
  const controls = picking ? <div className="linkBar">
    <span role="status">Choose the resource that depends on another.</span>
    <button title="Cancel connection" onClick={() => open()}><X /></button>
  </div> : draft && save && <div className="linkBar" role="group" aria-label="Dependency">
    <strong title={draft.source.name}>{draft.source.name}</strong><ArrowRight size={15} />
    <select aria-label="Dependency target" disabled={busy} value={draft.target}
      onChange={e => draft.original ? open({ ...draft, target: e.target.value }) : choose(draft.source, e.target.value)}>
      <option disabled value="">{draft.original ? 'Remove link?' : 'Choose a node'}</option>
      {resources.filter(r => r !== draft.source).map(r =>
        <option key={r.name} disabled={!!draft.original && draft.original !== r.name && draft.source.needs.includes(r.name)}
          value={r.name}>{r.name}</option>)}
    </select>
    {draft.target && <select aria-label="Dependency type" value={draft.optional ? 'optional' : 'required'}
      disabled={busy} onChange={e => open({ ...draft, optional: e.target.value === 'optional' })}>
      <option value="required">Required</option><option value="optional">Optional</option>
    </select>}
    {draft.original && draft.target && <button disabled={busy} title="Remove dependency"
      onClick={() => open({ ...draft, target: '' })}><Trash2 /></button>}
    {draft.original && !draft.target && <span>{draft.original}</span>}
    {(draft.original || draft.target) && <button className="primary" disabled={busy ||
      (draft.original === draft.target && draft.optional === !!draft.source.optional?.includes(draft.target))}
      onClick={apply}>{busy ? 'Saving…' : !draft.target ? 'Remove' : draft.original ? 'Save' : 'Connect'}</button>}
    <button title="Cancel connection" disabled={busy} onClick={() => open()}><X /></button>
    {error && <span role="alert">{error}</span>}
  </div>
  function target(item: Resource) {
    if (picking) return choose(item, '')
    if (!draft) return
    const name = item.name
    if (name === draft.source.name) return warn('Choose a different resource.')
    if (draft.original && draft.original !== name && draft.source.needs.includes(name))
      return warn('That connection already exists.')
    if (draft.original) open({ ...draft, target: name })
    else choose(draft.source, name)
  }
  return { draft, drag, controls, picking, begin: () => pick(true), port, choose, target, cancel: () => open() }
}

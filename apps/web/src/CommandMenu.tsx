import { onBackdrop } from './dialog.ts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUp, ArrowDown, CornerDownLeft, Search, Zap } from 'lucide-react'
import { Label } from './features/topology/Topology.tsx'
import type { Resource } from '../../../packages/contracts/workspace.ts'

export type Command = { title: string, icon: ReactNode, run: () => void }

type Props = {
  actions: Command[]
  resources: Resource[]
  simulation: boolean
  choose: (resource: Resource) => void
  close: () => void
}

export function CommandMenu({ actions, resources, simulation, choose, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, search] = useState('')
  const [index, highlight] = useState(0)
  const term = query.trim().toLowerCase()
  const matches = resources.filter(r => [r.name, r.owner, r.kind, r.technology, ...(r.tags ?? [])]
    .some(field => field?.toLowerCase().includes(term)))
  const results = [
    ...actions.filter(a => a.title.toLowerCase().includes(term)),
    ...matches.map(item => ({ title: item.name, icon: <Label item={item} />, run: () => choose(item), item }))
  ]
  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => {
    dialog.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [index, query])
  function execute(action?: Command) {
    if (!action) return
    dialog.current?.close()
    close()
    action.run()
  }
  return <dialog className="commands" onPointerDown={e => { if (onBackdrop(e)) close() }} ref={dialog} onCancel={close} onKeyDown={e => {
    e.stopPropagation()
    if (!(e.target instanceof HTMLInputElement)) return
    if (e.key === 'Enter') { e.preventDefault(); execute(results[index]) }
    if (results.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      highlight((index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
    }
  }} aria-label={simulation ? 'Choose failure source' : 'Command menu'}>
    <div className="commandSearch">{simulation ? <Zap /> : <Search />}
      <input role="combobox" aria-expanded="true" aria-controls="results" aria-activedescendant={results.length ? 'result-' + index : undefined}
        aria-label="Search commands and resources" placeholder={simulation ? 'Select a resource to simulate its failure' : 'Search commands and resources'}
        value={query} onChange={e => { search(e.target.value); highlight(0) }} />
      <button type="button" onClick={close} aria-label="Close menu">Esc</button>
    </div>
    <div id="results" role="listbox">
      {results.map((entry,i) => <button id={'result-' + i} key={i} role="option" aria-selected={i === index}
        tabIndex={-1} onClick={() => execute(entry)}>
        {'item' in entry ? <><span className="identity">{entry.icon}</span><small>{entry.item.owner}</small></> :
          <>{entry.icon}{entry.title}</>}
      </button>)}
      {!results.length && <p>No matches for “{query}”</p>}
    </div>
    <footer><span><ArrowUp /><ArrowDown />Navigate</span><span><CornerDownLeft />{simulation ? 'Simulate' : 'Open'}</span></footer>
  </dialog>
}

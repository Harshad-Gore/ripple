import { useLayoutEffect, useEffect, useRef, useState } from 'react'
import { Boxes, Workflow, History, Moon, Sun, Search, SlidersHorizontal, RefreshCw, Plus, X, Layers3 } from 'lucide-react'
import { kinds, priorities, environments, type Resource } from '../../../packages/contracts/workspace.ts'

export type Filters = { kind: string, environment: string, criticality: string, owner: string }
export const defaults = { kind: '', environment: '', criticality: '', owner: '' }

type Props = {
  resources: Resource[]
  list: boolean
  pending: boolean
  available: boolean
  history: boolean
  mode?: string
  query: string
  filters: Filters
  search: (value: string) => void
  filter: (value: Filters) => void
  pick: () => void
  navigate: (list: boolean) => void
  showHistory: () => void
  exit: () => void
  add: () => void
  reload: () => void
}

export function Toolbar(p: Props) {
  const [dark, theme] = useState(localStorage.theme === 'dark')
  const [open, show] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const count = Object.values(p.filters).filter(Boolean).length
  useLayoutEffect(() => {
    document.querySelector('main')!.dataset.theme = dark ? 'dark' : 'light'
    localStorage.theme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.select()
      }
    }
    function outside(e: PointerEvent) {
      if (!panel.current?.contains(e.target as Node)) show(false)
    }
    window.addEventListener('keydown', shortcuts)
    window.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('keydown', shortcuts)
      window.removeEventListener('pointerdown', outside)
    }
  }, [])
  const options = { kind: kinds, owner: [...new Set(p.resources.map(r => r.owner))].sort(),
    environment: [...environments, 'Unspecified'], criticality: priorities }
  return <>
    <header className="topbar">
      <strong><svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="#345ee5" />
        {[5, 10, 15].map(y => <path key={y} d={'M7 ' + (y+6) + ' Q11 ' + y + ' 16 ' + (y+5) + ' T25 ' + (y+4)} stroke="white" strokeWidth="2.2" strokeLinecap="round" />)}
      </svg>Ripple</strong>
      <nav>
        <button disabled={p.pending} aria-pressed={!p.list && !p.history} onClick={() => p.navigate(false)}><Workflow />Dependency map</button>
        <button disabled={p.pending} aria-pressed={p.list && !p.history} onClick={() => p.navigate(true)}><Boxes />Catalog</button>
        <button disabled={!p.available || p.pending} aria-pressed={p.history} onClick={p.showHistory}><History />History</button>
      </nav>
      <span className="workspace"><Layers3 size={16} />Local workspace</span>
      <button title="Switch theme" className="theme" onClick={() => theme(!dark)}>{dark ? <Sun /> : <Moon />}</button>
    </header>
    <div className="toolbar">
      <label className="find"><Search /><input ref={input} type="search" aria-label="Find resources" placeholder="Find resource or team"
        value={p.query} onChange={e => p.search(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') p.pick() }} />
        {!p.query && <kbd>Ctrl K</kbd>}</label>
      <div className="filters" ref={panel} onKeyDown={e => {
        if (open && e.key === 'Escape') { show(false); e.stopPropagation() }
      }}>
        <button className="outline" aria-expanded={open} aria-pressed={count > 0} onClick={() => show(!open)}>
          <SlidersHorizontal />Filters{count ? ' (' + count + ')' : ''}</button>
        {open && <div className="popover">
          {(Object.keys(options) as (keyof Filters)[]).map(key => <label key={key}>{key === 'kind' ? 'Type' : key}
            <select value={p.filters[key]} onChange={e => p.filter({ ...p.filters, [key]: e.target.value })}>
              <option value="">All</option>
              {options[key].map(value => <option key={value}>{value}</option>)}
            </select></label>)}
          <div className="actions"><button onClick={() => p.filter(defaults)}>Reset</button>
            <button className="primary" onClick={() => show(false)}>Done</button></div>
        </div>}
      </div>
      {count > 0 && <button className="clear" title="Clear filters" onClick={() => p.filter(defaults)}><X /></button>}
      <span className="spacer" />
      {p.mode && <span className="mode">{p.mode}</span>}
      <button title="Reload workspace" disabled={p.pending} onClick={p.reload}><RefreshCw /></button>
      {p.mode ? <button className="outline" disabled={p.pending} onClick={p.exit}>Exit simulation</button> :
        <button className="primary" aria-label="Add resource" disabled={!p.available || p.history || p.pending} onClick={p.add}><Plus /><span>Add resource</span></button>}
    </div>
  </>
}

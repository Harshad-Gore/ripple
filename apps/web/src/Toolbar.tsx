import { useLayoutEffect, useEffect, useRef, useState } from 'react'
import { CommandMenu, type Command } from './CommandMenu.tsx'
import { Zap, SquareTerminal, Boxes, Workflow, History, Moon, Sun, Search, SlidersHorizontal, RefreshCw, Plus, X } from 'lucide-react'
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
  reveal: (item: Resource) => void
  simulate: (item: Resource) => void
}

export function Toolbar(p: Props) {
  const [dark, theme] = useState(localStorage.theme === 'dark')
  const [menu, setMenu] = useState<'actions' | 'simulate'>()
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
        show(false)
        setMenu('actions')
      } else if (e.key === '/' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement)) {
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
  const toggle = () => theme(!dark)
  const editable = p.available && !p.history && !p.mode && !p.pending
  const actions: Command[] = [
    { title: 'Open dependency map', icon: <Workflow />, run: () => p.navigate(false) },
    { title: 'Open catalog', icon: <Boxes />, run: () => p.navigate(true) },
    { title: 'Switch to ' + (dark ? 'light' : 'dark') + ' theme', icon: dark ? <Sun /> : <Moon />, run: toggle }
  ]
  if (editable) {
    actions.unshift({ title: 'Add resource', icon: <Plus />, run: p.add })
    if (p.resources.length) actions.unshift({ title: 'Simulate failure', icon: <Zap />, run: () => setMenu('simulate') })
    actions.push({ title: 'Saved simulations', icon: <History />, run: p.showHistory })
  }
  if (p.mode) actions.unshift({ title: 'Exit simulation', icon: <X />, run: p.exit })
  return <>
    {menu && <CommandMenu key={menu} actions={menu === 'simulate' ? [] : actions}
      resources={editable ? p.resources : []} simulation={menu === 'simulate'}
      choose={menu === 'simulate' ? p.simulate : p.reveal} close={() => setMenu(undefined)} />}
    <header className="topbar">
      <strong><img src="/ripple.svg" width="27" height="27" alt="" />Ripple</strong>
      <nav>
        <button disabled={p.pending} aria-pressed={!p.list && !p.history} onClick={() => p.navigate(false)}><Workflow />Dependency map</button>
        <button disabled={p.pending} aria-pressed={p.list && !p.history} onClick={() => p.navigate(true)}><Boxes />Catalog</button>
        <button disabled={!p.available || p.pending} aria-pressed={p.history} onClick={p.showHistory}><History />History</button>
      </nav>
      <div className="toolbar">
        <label className="find"><Search /><input ref={input} type="search" aria-label="Find resources" placeholder="Search resources"
          value={p.query} onChange={e => p.search(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') p.pick() }} />
          {!p.query && <kbd>/</kbd>}</label>
        <div className="filters" ref={panel} onKeyDown={e => {
          if (open && e.key === 'Escape') { show(false); e.stopPropagation() }
        }}>
          <button className="outline" aria-label="Filters" aria-expanded={open} aria-pressed={count > 0} onClick={() => show(!open)}>
            <SlidersHorizontal /><span>Filters</span>{count ? ' (' + count + ')' : ''}</button>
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
        <span className="spacer" />
        {p.mode && <span className="mode">{p.mode}</span>}
        {editable && p.resources.length > 0 && <button aria-label="Simulate failure" className="outline run" title="Simulate failure" onClick={() => setMenu('simulate')}><Zap /><span>Simulate</span></button>}
        {p.mode ? <button className="outline" disabled={p.pending} onClick={p.exit}>Exit simulation</button> :
          <button className="primary" aria-label="Add resource" disabled={!p.available || p.history || p.pending} onClick={p.add}><Plus /><span>Add resource</span></button>}
      </div>
      <div className="utilities">
        <button title="Reload workspace" disabled={p.pending} onClick={p.reload}><RefreshCw /></button>
        <button className="commandKey" aria-label="Command menu" title="Command menu (Ctrl+K)" onClick={() => setMenu('actions')}><SquareTerminal /><kbd>Ctrl K</kbd></button>
        <button title="Switch theme" className="theme" onClick={toggle}>{dark ? <Sun /> : <Moon />}</button>
      </div>
    </header>
    {count > 0 && <div className="chips">
      <button className="clear" onClick={() => p.filter(defaults)}>Clear filters</button>
      {Object.entries(p.filters).filter(([,v]) => v).map(([k,v]) =>
        <button key={k} title={'Clear ' + k} onClick={() => p.filter({ ...p.filters, [k]: '' })}>{v}<X /></button>)}
    </div>}
  </>
}

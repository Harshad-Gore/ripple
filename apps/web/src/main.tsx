import { History, Simulation } from './features/simulations/Simulation.tsx'
import { useSimulation } from './features/simulations/useSimulation.ts'
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { Waves, Moon, Sun, Search, Workflow, Rows3, ArrowRight, Plus, RefreshCw } from 'lucide-react'

import { MapView, Catalog, Inspector } from './features/topology/Topology.tsx'
import { Editor } from './features/topology/Editor.tsx'
import { workspace } from './api.ts'
import type { Resource, Workspace } from '../../../packages/contracts/workspace.ts'
import './styles.css'

function Ripple() {
  const [data, update] = useState<Workspace>()
  const [error, report] = useState('')
  const [editor, edit] = useState<Resource | 'new'>()
  const [current, select] = useState<Resource>()
  const [dark, setDark] = useState(localStorage.theme === 'dark')
  const [list, setList] = useState(false)
  const [query, search] = useState('')
  const sim = useSimulation()
  const displayed = sim.snapshot?.workspace ?? data
  const resources = displayed?.resources ?? []
  const locked = !!sim.report || !!sim.records || sim.busy
  function reset() {
    sim.reset()
    search('')
    select(undefined)
  }
  const items = resources.filter(r =>
    [r.name, r.owner, r.kind, r.environment, r.criticality, r.technology, ...(r.tags ?? [])]
      .some(value => value?.toLowerCase().includes(query.trim().toLowerCase())))
  const View = list ? Catalog : MapView

  function load() {
    reset()
    update(undefined)
    select(undefined)
    report('')
    workspace().then(update).catch(error => report(error.message))
  }
  useEffect(load, [])

  async function save(next: Resource[]) {
    const saved = await workspace({ version: data!.version,
      resources: next.map(r => ({ ...r, id: r.id ?? crypto.randomUUID() })) })
    update(saved)
    search('')
    select(editor === 'new' ? saved.resources.at(-1) : next.length === resources.length ? saved.resources[resources.indexOf(editor!)] : undefined)
  }
  return <main data-theme={dark ? 'dark' : 'light'} onKeyDown={e => {
    if (!editor && !sim.busy && e.key === 'Escape') query ? search('') : reset()
  }}>
    <header>
      <strong><Waves />Ripple</strong><span className="crumb">{sim.snapshot ? 'Snapshot · Read only' : sim.report ? 'Simulation' : 'Workspace'}</span>
      <button className="theme" aria-label="Switch theme" onClick={() => {
        localStorage.theme = dark ? 'light' : 'dark'
        setDark(!dark)
      }}>{dark ? <Sun /> : <Moon />}</button>
    </header>
    <nav>
      <button aria-pressed={!list} onClick={() => setList(false)}><Workflow />Dependency map</button>
      <button disabled={!!sim.report || sim.busy} aria-pressed={list} onClick={() => setList(true)}><Rows3 />Catalog</button>
      <button disabled={!data || sim.busy} aria-pressed={!!sim.records} onClick={() => {
        if (sim.records) reset()
        else { select(undefined); search(''); void sim.history() }
      }}>History</button>
      {sim.report && <button disabled={sim.busy} onClick={reset}>Exit simulation</button>}
      <label><Search /><input type="search" aria-label="Find resources" placeholder="Find resource or team"
        value={query} onChange={e => search(e.target.value)} onKeyDown={e => {
          if (e.key === 'Enter' && items.length) select(items[0])
        }} /></label>
      <button aria-label="Reload workspace" onClick={load} disabled={sim.busy || (!data && !error)}><RefreshCw /></button>
      <button className="primary" disabled={!data || locked} onClick={() => edit('new')}><Plus />Add resource</button>
    </nav>
    {sim.error && <div role="alert" className="notice">{sim.error}<button onClick={reset}>Dismiss</button></div>}
    {sim.busy && <div className="notice" role="status">Loading simulation…</div>}
    <div className="work">
      {!data ? <div className="empty" role="status">{error || 'Loading workspace…'}
        {error && <button onClick={load}>Retry</button>}</div> :
        !resources.length ? <div className="empty"><Workflow size={36} /><h2>Map your first service</h2>
          Start with a database or API, then connect the services that use it.
          <button className="primary" onClick={() => edit('new')}>Add resource</button></div> :
        items.length ? <View key={sim.report?.source ?? ''} report={sim.report} {...{ resources, items, current, select }} /> :
        <div className="empty">No matching resources<button onClick={() => search('')}>Clear search</button></div>}
      {sim.records && <History records={sim.records} open={id => {
        select(undefined); setList(false); search(''); void sim.open(id)
      }} close={reset} />}
      {sim.report && <Simulation report={sim.report} resources={resources} selected={current}
        select={item => { search(''); select(item) }} close={reset} busy={sim.busy}
        date={sim.snapshot?.createdAt} save={sim.snapshot ? undefined : () => sim.save(data!.version)} />}
      {!locked && current && <Inspector simulate={() => {
        setList(false); search(''); void sim.simulate(current.name, data!.version)
      }} resources={resources} edit={() => edit(current)} current={current} select={select} />}
    </div>
    {editor && <Editor resources={resources} item={editor === 'new' ? undefined : editor}
      close={() => edit(undefined)} save={save} />}
    <footer><span>{items.length} of {resources.length} resources</span>
      <span className="legend">{resources.reduce((count, r) => count + r.needs.length, 0)} links · Source <ArrowRight /> Dependency</span>
      <span>{data ? 'Revision ' + displayed?.version : 'Disconnected'}</span></footer>
  </main>
}

createRoot(document.getElementById('root')!).render(<Ripple />)

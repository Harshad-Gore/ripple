import { migratePositions } from './features/topology/useCanvas.ts'
import { History, Simulation } from './features/simulations/Simulation.tsx'
import { useSimulation } from './features/simulations/useSimulation.ts'
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { Workflow, GitFork, Boxes, GripVertical } from 'lucide-react'
import { Toolbar, defaults } from './Toolbar.tsx'
import { MapView } from './features/topology/MapView.tsx'

import { Catalog, Inspector } from './features/topology/Topology.tsx'
import { Editor } from './features/topology/Editor.tsx'
import { workspace } from './api.ts'
import type { Resource, Workspace } from '../../../packages/contracts/workspace.ts'
import './styles.css'
import './workspace.css'

function Ripple() {
  const [data, update] = useState<Workspace>()
  const [error, report] = useState('')
  const [editor, edit] = useState<Resource | 'new'>()
  const [current, select] = useState<Resource>()
  const [filters, filter] = useState(defaults)
  const [pane, resize] = useState(Number(localStorage.rippleWidth) || 328)
  const [list, setList] = useState(localStorage.rippleView === 'catalog')
  function clear() {
    filter(defaults)
    search('')
  }
  const [query, search] = useState('')
  const sim = useSimulation()
  const displayed = sim.snapshot?.workspace ?? data
  const resources = displayed?.resources ?? []
  const locked = !!sim.report || !!sim.records || sim.busy
  function reset() {
    sim.reset()
    clear()
    select(undefined)
  }
  const items = resources.filter(r =>
    (!filters.kind || r.kind === filters.kind) && (!filters.owner || r.owner === filters.owner) &&
    (!filters.environment || (r.environment ?? 'Unspecified') === filters.environment) &&
    (!filters.criticality || (r.criticality ?? 'Standard') === filters.criticality) &&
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
    migratePositions(next, saved.resources)
    update(saved)
    clear()
    select(editor === 'new' ? saved.resources.at(-1) : next.length === resources.length ? saved.resources[resources.indexOf(editor!)] : undefined)
  }
  return <main onKeyDown={e => {
    if (!editor && !sim.busy && e.key === 'Escape') query || Object.values(filters).some(Boolean) ? clear() : reset()
  }}>
    <Toolbar {...{ resources, list, query, search, filters, filter }} available={!!data}
      pending={sim.busy || (!data && !error)} history={!!sim.records}
      mode={sim.snapshot ? 'Snapshot · Read only' : sim.report ? 'Simulation' : undefined}
      reload={load} exit={reset} add={() => edit('new')}
      pick={() => { if (!sim.records && items.length) select(items[0]) }}
      navigate={next => {
        if (sim.report || sim.records) reset()
        localStorage.rippleView = next ? 'catalog' : 'map'
        setList(next)
      }}
      showHistory={() => {
        if (sim.records) reset()
        else { select(undefined); clear(); void sim.history() }
      }} />
    {sim.error && <div role="alert" className="notice">{sim.error}<button onClick={reset}>Dismiss</button></div>}
    {sim.busy && <div className="notice" role="status">Loading simulation…</div>}
    <div className="work" style={{ '--pane': pane + 'px' } as React.CSSProperties}>
      {!data ? <div className="empty" role="status">{error || 'Loading workspace…'}
        {error && <button onClick={load}>Retry</button>}</div> :
        !resources.length ? <div className="empty"><Workflow size={36} /><h2>Map your first service</h2>
          Start with a database or API, then connect the services that use it.
          <button className="primary" onClick={() => edit('new')}>Add resource</button></div> :
        items.length ? <View key={sim.report?.source ?? displayed?.version} report={sim.report} {...{ resources, items, current, select }} /> :
        <div className="empty">No matching resources<button onClick={clear}>Clear search and filters</button></div>}
      {(sim.records || sim.report || (current && !locked)) && <div className="split" title="Resize panel"
        onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(Math.min(540, Math.max(286, window.innerWidth - e.clientX)))
        }}
        onPointerUp={() => { localStorage.rippleWidth = String(pane) }}
        onDoubleClick={() => { resize(328); localStorage.removeItem('rippleWidth') }}><GripVertical size={14} /></div>}
      {sim.records && <History records={sim.records} open={id => {
        select(undefined); setList(false); clear(); void sim.open(id)
      }} close={reset} />}
      {sim.report && <Simulation report={sim.report} resources={resources} selected={current}
        select={item => { clear(); select(item) }} close={reset} busy={sim.busy}
        date={sim.snapshot?.createdAt} save={sim.snapshot ? undefined : () => sim.save(data!.version)} />}
      {!locked && current && <Inspector simulate={() => {
        setList(false); clear(); void sim.simulate(current.name, data!.version)
      }} resources={resources} edit={() => edit(current)} current={current} select={select} />}
    </div>
    {editor && <Editor resources={resources} item={editor === 'new' ? undefined : editor}
      close={() => edit(undefined)} save={save} />}
    <footer>
      <span><Boxes />{items.length === resources.length ? resources.length : items.length + ' of ' + resources.length} resources</span>
      <span><GitFork />{resources.reduce((count, r) => count + r.needs.length, 0)} links</span>
      {!list && <span className="legend"><i />Required<i className="dashed" />Optional</span>}
      <span>{data ? 'Revision ' + displayed?.version : error ? 'Disconnected' : 'Loading'}</span>
    </footer>
  </main>
}

createRoot(document.getElementById('root')!).render(<Ripple />)

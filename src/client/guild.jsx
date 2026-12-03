import React, { useState } from 'react'
import { Portrait, avatarFor } from './portrait.jsx'
import { unwrap } from './model.mjs'

export function Guild({ overview, remote, locale, sessionId, onRefresh, onRun }) {
  const tr = (zh, en) => locale.startsWith('zh') ? zh : en
  const roles = overview.definition.roles
  const [selected, select] = useState(null)
  const role = roles.find(r => r.id === selected) || roles[0]
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const active = overview.runs.filter(run => !['succeeded', 'cancelled'].includes(run.status))
  function edit(create) {
    setError('')
    setForm({ mode: 'edit', version: String(overview.definition.version), id: create ? '' : role.id,
      name: create ? '' : role.name, duty: create ? '' : role.duty || '', avatar: create ? 0 : avatarFor(role),
      manager: create ? role.id : role.reportsTo || '' })
  }
  function assign() {
    setError('')
    setForm({ mode: 'assign', id: role.id, session: sessionId || overview.sessions.find(s => s.available)?.id || '', next: '', requirement: '' })
  }
  const update = (key, value) => setForm(old => ({ ...old, [key]: value }))
  async function save(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    try {
      if (form.mode === 'edit') {
        const result = unwrap(await remote.uiSaveRole(form.version, JSON.stringify(form)))
        select(result.id); onRefresh(result.definition)
      } else {
        const result = unwrap(await remote.uiAssign(form.session, form.id, form.next, form.requirement.trim()))
        onRun(result.id)
      }
      setForm(null)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  function validManager(candidate) {
    let current = candidate
    while (current) {
      if (current.id === form.id) return false
      current = roles.find(r => r.id === current.reportsTo)
    }
    return true
  }
  function statusLabel(status) {
    if (status === 'waiting') return tr('等待验收', 'Awaiting approval')
    if (status === 'running') return tr('执行中', 'Working')
    return tr('需要处理', 'Needs attention')
  }
  function branch(member) {
    const children = roles.filter(r => r.reportsTo === member.id)
    const working = active.find(run => run.roleStates?.[member.id])
    return <li key={member.id}><button className="guild-card" aria-pressed={role.id === member.id} onClick={() => { select(member.id); setForm(null); setError('') }} disabled={busy}>
      <span className={'guild-face tint-' + avatarFor(member)}><Portrait index={avatarFor(member)}/></span>
      <span><strong>{member.name}</strong><small>{working ? statusLabel(working.roleStates[member.id]) : member.runtime.provider}</small></span>
    </button>{children.length > 0 && <ul>{children.map(branch)}</ul>}</li>
  }
  return <section className="guild">
    <header><div><small>AGENT GUILD</small><h2>{tr('角色公会','Agent guild')}</h2></div>
      <span>{roles.length} {tr('位成员','members')}</span><button className="guild-primary" disabled={busy} onClick={() => edit(true)}>＋ {tr('招募角色','Recruit agent')}</button></header>
    <div className="guild-layout"><div className="guild-map" aria-label={tr('组织图','Organization chart')}><ul>{roles.filter(r => !r.reportsTo).map(branch)}</ul></div>
      <aside>{form ? <form onSubmit={save} key={form.mode}><h3>{form.mode === 'assign' ? tr('派发任务','Assign task') : form.id ? tr('编辑角色','Edit agent') : tr('招募角色','Recruit agent')}</h3>
        <fieldset disabled={busy}>{form.mode === 'edit' ? <>
          <div className="guild-hero"><Portrait index={form.avatar} size={100}/></div>
          <div className="guild-picks">{Array.from({ length: 6 }, (_, i) => <button type="button" key={i} aria-label={tr('形象','Avatar') + ' ' + (i + 1)} aria-pressed={form.avatar === i} onClick={() => update('avatar', i)}><Portrait index={i} size={29}/></button>)}</div>
          <label>{tr('角色名','Agent name')}<input autoFocus required maxLength={64} value={form.name} onChange={e => update('name', e.target.value)}/></label>
          <label>{tr('直属上级','Reports to')}<select value={form.manager} onChange={e => update('manager', e.target.value)}><option value="">{tr('顶层角色','Top level')}</option>{roles.filter(validManager).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label>{tr('岗位职责','Responsibilities')}<textarea rows={3} maxLength={2000} value={form.duty} onChange={e => update('duty', e.target.value)}/></label>
        </> : <>
          <label>{tr('项目会话','Project session')}<select required value={form.session} onChange={e => update('session', e.target.value)}><option value="">{tr('选择已打开的项目','Select open project')}</option>{overview.sessions.filter(s => s.available && (!sessionId || sessionId === s.id)).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
          <label>{tr('任务目标','Objective')}<textarea required rows={4} value={form.requirement} maxLength={100000} onChange={e => update('requirement', e.target.value)}/></label>
          <label>{tr('交接给','Hand off to')}<select value={form.next} onChange={e => update('next', e.target.value)}><option value="">{tr('直接提交我验收','Send to me for acceptance')}</option>{roles.filter(r => r.id !== form.id).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        </>}
        <button className="guild-primary" disabled={form.mode === 'edit' ? !form.name.trim() : !form.session || !form.requirement.trim()}>{form.mode === 'edit' ? tr('保存角色','Save agent') : tr('启动任务','Start task')}</button>
        <button type="button" onClick={() => { setForm(null); setError('') }}>{tr('取消','Cancel')}</button></fieldset>
        {error && <p role="alert">{error}</p>}</form> : <>
        <small>AGENT PROFILE</small><div className="guild-hero"><Portrait index={avatarFor(role)} size={108}/></div>
        <h3>{role.name}</h3><p>{role.duty || tr('尚未填写岗位职责','Responsibilities not set')}</p>
        <dl><dt>{tr('直属上级','Reports to')}</dt><dd>{roles.find(r => r.id === role.reportsTo)?.name || tr('顶层角色','Top level')}</dd><dt>{tr('执行引擎','Engine')}</dt><dd>{role.runtime.provider}</dd></dl>
        <button className="guild-primary" onClick={assign}>{tr('派发任务','Assign task')}</button> <button onClick={() => edit(false)}>{tr('编辑角色','Edit agent')}</button>
        {active.filter(r => r.roleStates?.[role.id]).map(r => <button className="guild-job" key={r.id} onClick={() => onRun(r.id)}>{r.requirement} →</button>)}
      </>}</aside></div>
  </section>
}

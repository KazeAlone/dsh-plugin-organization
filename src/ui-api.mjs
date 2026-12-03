import { demand, text } from './model.mjs'

/** Owner-only browser control plane, separate from model-visible tools. */
export class OrganizationUiApi {
  constructor(api, listAgents) {
    this.api = api; this.listAgents = listAgents
  }

  owner(invocation) {
    demand(invocation?.peer?.principal?.kind === 'owner', 'UNAUTHORIZED', 'Organization UI requires the authenticated Host owner')
  }

  session(id) {
    demand(text(id), 'INVALID_SESSION', 'Select a project session first')
    const agent = this.api.resolveAgent(id)
    demand(agent, 'SESSION_UNAVAILABLE', 'Open the owning project session in DSH before starting or continuing work')
    demand(!agent.session?.header?.parentSession, 'INVALID_SESSION', 'Select a main project session, not a delegated child')
    return agent
  }

  run(id, sessionId) {
    demand(text(id) && text(sessionId), 'INVALID_RUN', 'Run and owning session are required')
    const run = this.api.engine.store.get(id)
    demand(run.ownerSession === sessionId, 'UNAUTHORIZED', 'Run belongs to another session')
    return run
  }

  overview(sessionId, invocation) {
    this.owner(invocation)
    const all = this.api.engine.store.list()
    const sessions = new Map(this.listAgents().filter(agent => !agent.session?.header?.parentSession).map(agent => [agent.id, {
      id: agent.id, label: agent.session?.header?.title || agent.session?.header?.name || agent.id,
      workspace: agent.session?.header?.cwd || null, available: true,
    }]))
    for (const run of all) if (!sessions.has(run.ownerSession)) sessions.set(run.ownerSession, {
      id: run.ownerSession, label: run.ownerSession, workspace: run.workspace, available: false,
    })
    return { definition: this.api.definition, sessions: [...sessions.values()],
      runs: all.filter(run => !sessionId || run.ownerSession === sessionId).slice(0, 100).map(run => ({
        id: run.id, status: run.status, requirement: run.requirement.slice(0, 1000), ownerSession: run.ownerSession,
        workspace: run.workspace, createdAt: run.createdAt, updatedAt: run.updatedAt,
        done: Object.values(run.tasks).filter(task => task.status === 'succeeded').length,
        roleStates: Object.fromEntries(run.definition.nodes.flatMap(node => {
          const status = run.tasks[node.id]?.status
          if (!['running', 'waiting', 'unknown', 'failed'].includes(status)) return []
          if (node.kind === 'approval') return node.deps.map(id => [run.definition.nodes.find(upstream => upstream.id === id).role, status])
          return [[node.role, status]]
        })),
        total: Object.keys(run.tasks).length,
      })) }
  }

  saveRole(version, profile, invocation) {
    this.owner(invocation)
    return this.api.saveRole(version, JSON.parse(profile))
  }

  assign(sessionId, roleId, nextId, requirement, invocation) {
    this.owner(invocation)
    const agent = this.session(sessionId)
    const definition = structuredClone(this.api.definition)
    demand(definition.roles.some(role => role.id === roleId), 'INVALID_ROLE', 'Unknown assignee')
    demand(!nextId || (nextId !== roleId && definition.roles.some(role => role.id === nextId)), 'INVALID_ROLE', 'Invalid handoff')
    let operator = 'human-owner'
    while (definition.roles.some(role => role.id === operator)) operator += '-'
    definition.roles.push({ id: operator, name: 'Owner', runtime: { provider: 'human' } })
    definition.nodes = [{ id: 'work', role: roleId, kind: 'agent', deps: [], resources: ['workspace'], instruction: 'Complete the assigned requirement and provide deliverables and evidence.' }]
    if (nextId) definition.nodes.push({ id: 'handoff', role: nextId, kind: 'agent', deps: ['work'], resources: ['workspace'], instruction: 'Check the upstream deliverable against the requirement and report evidence and outstanding issues.' })
    definition.nodes.push({ id: 'accept', role: operator, kind: 'approval', deps: [nextId ? 'handoff' : 'work'] })
    return this.api.start(requirement, agent, undefined, definition)
  }

  snapshot(id, sessionId, invocation) {
    this.owner(invocation)
    const run = this.run(id, sessionId)
    return { ...run, ownerAvailable: Boolean(this.api.resolveAgent(sessionId)),
      schedulerError: this.api.errors.get(id) || null, events: this.api.engine.store.recentEvents(id) }
  }

  start(sessionId, requirement, invocation) { this.owner(invocation); return this.api.start(requirement, this.session(sessionId)) }
  cancel(id, sessionId, invocation) { this.owner(invocation); this.run(id, sessionId); return this.api.engine.cancel(id) }
  resume(id, sessionId, invocation) { this.owner(invocation); this.run(id, sessionId); return this.api.resume(id, this.session(sessionId)) }
  retry(id, sessionId, nodeId, reason, invocation) {
    this.owner(invocation); this.run(id, sessionId); this.session(sessionId)
    const run = this.api.engine.retry(id, nodeId, reason)
    this.api.kick(id)
    return { id, status: run.status }
  }
  approve(id, sessionId, nodeId, inputDigest, reason, invocation) {
    this.owner(invocation); this.run(id, sessionId)
    const run = this.api.engine.approve(id, nodeId, { actor: 'host-owner:browser', inputDigest, reason })
    if (this.api.resolveAgent(sessionId)) this.api.kick(id)
    return { id, status: run.status }
  }
}

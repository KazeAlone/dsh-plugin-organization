import { demand, digest, validateDefinition } from './model.mjs'

/** Host facade keeps ownership checks testable without loading Cordis packages. */
export class OrganizationHostApi {
  constructor(engine, definition, resolveAgent, resolveWorkspace) {
    this.engine = engine; this.base = definition; this.baseKey = digest(definition); this.resolveAgent = resolveAgent
    this.background = new Map(); this.errors = new Map()
    this.resolveWorkspace = resolveWorkspace
  }

  get definition() {
    const row = this.engine.store.db.prepare('SELECT definition FROM rosters WHERE base=?').get(this.baseKey)
    return row ? JSON.parse(row.definition) : this.base
  }

  saveRole(expectedVersion, patch) {
    return this.engine.store.transaction(() => {
      const current = this.definition
      demand(expectedVersion === String(current.version), 'CONFLICT', '组织已更新，请关闭编辑器后重新打开。')
      demand(patch && typeof patch.name === 'string' && patch.name.trim() && patch.name.length <= 64 &&
        typeof patch.duty === 'string' && patch.duty.length <= 2000 && Number.isInteger(patch.avatar) &&
        patch.avatar >= 0 && patch.avatar < 6, 'INVALID_ROLE', 'Invalid role profile')
      const definition = structuredClone(current)
      let role = definition.roles.find(item => item.id === patch.id)
      if (!role) {
        demand(!patch.id && definition.roles.length < 100, 'INVALID_ROLE', 'Unknown role or roster full')
        role = { id: crypto.randomUUID(), runtime: structuredClone(definition.roles.find(r => r.id === patch.manager)?.runtime || definition.roles[0].runtime) }
        definition.roles.push(role)
      }
      Object.assign(role, { name: patch.name.trim(), duty: patch.duty.trim(), avatar: patch.avatar })
      if (patch.manager) role.reportsTo = patch.manager
      else delete role.reportsTo
      definition.version++
      validateDefinition(definition)
      this.engine.store.db.prepare('INSERT OR REPLACE INTO rosters VALUES (?, ?)').run(this.baseKey, JSON.stringify(definition))
      return { id: role.id, definition }
    })
  }

  owned(id, agent) {
    demand(agent && this.resolveAgent(agent.id) === agent, 'UNAUTHORIZED', 'Exact live Agent identity is required')
    const run = this.engine.store.get(id)
    demand(run.ownerSession === agent.id, 'UNAUTHORIZED', 'Run belongs to another session')
    return run
  }

  kick(id) {
    if (this.background.has(id)) return
    const promise = this.engine.drain(id).catch(error => {
      this.errors.set(id, String(error.message || error))
    }).finally(() => this.background.delete(id))
    this.background.set(id, promise)
  }

  async start(requirement, agent, signal, definition = this.definition) {
    demand(agent && this.resolveAgent(agent.id) === agent, 'UNAUTHORIZED', 'Exact live Agent identity is required')
    const workspace = await this.resolveWorkspace(agent, signal)
    signal?.throwIfAborted()
    demand(this.resolveAgent(agent.id) === agent, 'UNAUTHORIZED', 'Owner was replaced while resolving its workspace')
    const run = this.engine.start(definition, requirement, { ownerSession: agent.id, workspace })
    this.kick(run.id)
    return { id: run.id, status: run.status }
  }

  status(id, agent) {
    const run = this.owned(id, agent)
    return { ...run, schedulerError: this.errors.get(id) || null }
  }

  resume(id, agent) {
    this.owned(id, agent)
    this.kick(id)
    return { id, status: this.engine.store.get(id).status }
  }

  async cancel(id, agent) { this.owned(id, agent); return this.engine.cancel(id) }
}

import { useEffect, useState } from 'react'
import { Building2, Users, ScrollText, Plus } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import DataTable, { type DataTableColumn } from '@/components/DataTable'
import { useAuth } from '@/context/AuthContext'
import { getAuditLog, getTeamMembers } from '@/services/verificationService'
import type { AuditLogEntry, TeamMember } from '@/types'

const ROLE_BADGE: Record<TeamMember['role'], string> = {
  Admin: 'bg-accent-50 text-accent-700',
  Reviewer: 'bg-review-bg text-review-strong',
  Viewer: 'bg-unavailable-bg text-unavailable-strong',
}

type Tab = 'organization' | 'team' | 'audit'

const TABS: { id: Tab; label: string; icon: typeof Building2 }[] = [
  { id: 'organization', label: 'Organization', icon: Building2 },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'audit', label: 'Audit log', icon: ScrollText },
]

export default function SettingsPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('organization')
  const [team, setTeam] = useState<TeamMember[]>([])
  const [audit, setAudit] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getTeamMembers(), getAuditLog()]).then(([t, a]) => {
      setTeam(t)
      setAudit(a)
      setLoading(false)
    })
  }, [])

  const teamColumns: DataTableColumn<TeamMember>[] = [
    { key: 'name', header: 'Name', render: (m) => <span className="font-medium text-ink">{m.name}</span> },
    { key: 'email', header: 'Email', render: (m) => <span className="text-ink-soft">{m.email}</span> },
    {
      key: 'role',
      header: 'Role',
      render: (m) => (
        <span className={`inline-flex rounded px-2 py-1 text-xs font-medium ${ROLE_BADGE[m.role]}`}>
          {m.role}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => (
        <span className="text-xs text-ink-muted capitalize">{m.status}</span>
      ),
    },
  ]

  const auditColumns: DataTableColumn<AuditLogEntry>[] = [
    { key: 'actor', header: 'User', render: (a) => <span className="font-medium text-ink">{a.actor}</span> },
    { key: 'action', header: 'Action', render: (a) => <span className="text-ink-soft">{a.action}</span> },
    { key: 'target', header: 'Target', render: (a) => <span className="font-mono text-xs text-ink-muted">{a.target}</span> },
    {
      key: 'timestamp',
      header: 'When',
      render: (a) => <span className="text-ink-muted">{new Date(a.timestamp).toLocaleString()}</span>,
    },
  ]

  return (
    <AppShell title="Settings">
      <div className="flex gap-1 border-b border-line mb-6">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === id ? 'border-accent-600 text-ink' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'organization' && (
        <div className="card p-6 max-w-lg">
          <h2 className="text-sm font-semibold text-ink mb-4">Organization profile</h2>
          <div className="space-y-4">
            <div>
              <span className="label-text">Organization name</span>
              <input className="input-field" defaultValue={user?.orgName ?? ''} readOnly />
            </div>
            <div>
              <span className="label-text">Admin contact</span>
              <input className="input-field" defaultValue={user?.email ?? ''} readOnly />
            </div>
            <div>
              <span className="label-text">Plan</span>
              <input className="input-field" defaultValue="MVP — Certificates only" readOnly />
            </div>
          </div>
          <p className="text-xs text-ink-faint mt-4">
            Organization settings are read-only in this preview build.
          </p>
        </div>
      )}

      {tab === 'team' && (
        <div className="card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-line">
            <div>
              <h2 className="text-sm font-semibold text-ink">Team members</h2>
              <p className="text-xs text-ink-muted mt-0.5">Manage who can upload, review, and view verifications.</p>
            </div>
            <button type="button" className="btn-secondary" title="Wire up to an invite API later">
              <Plus size={14} aria-hidden="true" />
              Invite member
            </button>
          </div>
          <DataTable
            columns={teamColumns}
            rows={team}
            getRowKey={(m) => m.id}
            emptyMessage={loading ? 'Loading…' : 'No team members yet.'}
          />
        </div>
      )}

      {tab === 'audit' && (
        <div className="card">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-sm font-semibold text-ink">Audit log</h2>
            <p className="text-xs text-ink-muted mt-0.5">A record of who uploaded, viewed, or changed what.</p>
          </div>
          <DataTable
            columns={auditColumns}
            rows={audit}
            getRowKey={(a) => a.id}
            emptyMessage={loading ? 'Loading…' : 'No activity recorded yet.'}
          />
        </div>
      )}
    </AppShell>
  )
}

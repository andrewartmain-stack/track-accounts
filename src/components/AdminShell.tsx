import { useEffect, useState } from 'react'
import { MagnifyingGlass, SignOut } from '@phosphor-icons/react'
import ManagerWorkspace, { WORKSPACE_TABS, type WorkspaceTabKey } from './ManagerWorkspace'
import BrandMark from './ui/BrandMark'
import useManagers from '../hooks/useManagers'
import useManagerAttention from '../hooks/useManagerAttention'
import managerBadge from '../lib/managerBadge'
import { supabase } from '../lib/supabase'
import type { Profile } from '../types'

type AdminShellProps = {
  profile: Profile
}

function isNewAccountsManager(name: string) {
  return name.trim().toLowerCase().includes('new accounts')
}

function AdminShell({ profile }: AdminShellProps) {
  const { managers, loading } = useManagers()
  const attentionByManager = useManagerAttention()
  const [activeManagerId, setActiveManagerId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<WorkspaceTabKey>('couriers')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (managers.length === 0) {
      return
    }

    const preferredManager = managers.find((manager) => isNewAccountsManager(manager.name)) ?? managers[0]

    if (!activeManagerId || !managers.some((manager) => manager.id === activeManagerId)) {
      setActiveManagerId(preferredManager.id)
    }
  }, [managers, activeManagerId])

  const activeManager = managers.find((manager) => manager.id === activeManagerId)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="brand-row">
            <BrandMark />
            <span className="brand-name">Courier Accounts</span>
          </div>

          <label className="sidebar-search">
            <MagnifyingGlass size={14} />
            <input
              type="search"
              placeholder="Search couriers…"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search couriers"
            />
          </label>

          <nav className="nav-stack">
            {loading && <p className="muted">Loading managers…</p>}
            {managers.map((manager) => {
              const attention = attentionByManager.get(manager.id) ?? 0
              const canSelectManager = isNewAccountsManager(manager.name)
              const isActive = activeManagerId === manager.id

              return (
                <button
                  key={manager.id}
                  type="button"
                  className={`nav-link ${isActive ? 'active' : ''} ${canSelectManager ? '' : 'disabled'}`}
                  onClick={() => {
                    if (canSelectManager) {
                      setActiveManagerId(manager.id)
                    }
                  }}
                  disabled={!canSelectManager}
                >
                  <span className="manager-chip">{managerBadge(manager.name)}</span>
                  <span className="nav-link-label">{manager.name}</span>
                  {attention > 0 && <span className="nav-badge">{attention}</span>}
                </button>
              )
            })}
          </nav>
        </div>

        {activeManager && (
          <div className="sidebar-section">
            <p className="sidebar-section-label">{activeManager.name}</p>
            <nav className="nav-stack">
              {WORKSPACE_TABS.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  className={`nav-link ${activeTab === key ? 'active' : ''}`}
                  onClick={() => setActiveTab(key)}
                >
                  <Icon size={16} weight={activeTab === key ? 'fill' : 'regular'} />
                  <span className="nav-link-label">{label}</span>
                </button>
              ))}
            </nav>
          </div>
        )}

        <div className="account-row">
          <span className="muted">
            {profile.displayName ?? 'Admin'} · {profile.role}
          </span>
          <button type="button" className="icon-button" aria-label="Sign out" onClick={() => supabase.auth.signOut()}>
            <SignOut size={14} />
          </button>
        </div>
      </aside>

      <main className="main-panel">
        {activeManager ? (
          <ManagerWorkspace
            key={activeManager.id}
            managerId={activeManager.id}
            managerName={activeManager.name}
            activeTab={activeTab}
            searchQuery={searchQuery}
          />
        ) : (
          <p className="muted">{loading ? 'Loading…' : 'No managers found.'}</p>
        )}
      </main>
    </div>
  )
}

export default AdminShell

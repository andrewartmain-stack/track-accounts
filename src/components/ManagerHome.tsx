import { useState } from 'react'
import { MagnifyingGlass, SignOut } from '@phosphor-icons/react'
import ManagerWorkspace, { WORKSPACE_TABS, type WorkspaceTabKey } from './ManagerWorkspace'
import BrandMark from './ui/BrandMark'
import useManagers from '../hooks/useManagers'
import { supabase } from '../lib/supabase'
import type { Profile } from '../types'

type ManagerHomeProps = {
  profile: Profile
}

function ManagerHome({ profile }: ManagerHomeProps) {
  const { managers, loading } = useManagers()
  const [activeTab, setActiveTab] = useState<WorkspaceTabKey>('couriers')
  const [searchQuery, setSearchQuery] = useState('')

  const ownManager = managers[0]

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

        <div className="account-row">
          <span className="muted">
            {profile.displayName ?? 'Manager'} · {profile.role}
          </span>
          <button type="button" className="icon-button" aria-label="Sign out" onClick={() => supabase.auth.signOut()}>
            <SignOut size={14} />
          </button>
        </div>
      </aside>

      <main className="main-panel">
        {ownManager ? (
          <ManagerWorkspace
            managerId={ownManager.id}
            managerName={ownManager.name}
            activeTab={activeTab}
            readOnly
            searchQuery={searchQuery}
          />
        ) : (
          <p className="muted">{loading ? 'Loading…' : "Your manager profile isn't set up yet — ask your admin."}</p>
        )}
      </main>
    </div>
  )
}

export default ManagerHome

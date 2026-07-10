import { SignOut } from '@phosphor-icons/react'
import './App.css'
import Button from './components/ui/Button'
import LoginPage from './components/LoginPage'
import AdminShell from './components/AdminShell'
import ManagerHome from './components/ManagerHome'
import { supabase } from './lib/supabase'
import useSession from './hooks/useSession'
import useProfile from './hooks/useProfile'

function App() {
  const { session, loading: sessionLoading } = useSession()
  const { profile, loading: profileLoading } = useProfile(session)

  if (sessionLoading || (session && profileLoading)) {
    return (
      <div className="login-shell">
        <p className="muted">Loading…</p>
      </div>
    )
  }

  if (!session) {
    return <LoginPage />
  }

  if (!profile) {
    return (
      <div className="login-shell">
        <div className="login-card">
          <p>Your account isn't set up yet.</p>
          <p className="muted">Ask your admin to finish provisioning your profile, then reload this page.</p>
          <Button variant="ghost" onClick={() => supabase.auth.signOut()}>
            <SignOut size={16} weight="bold" /> Sign out
          </Button>
        </div>
      </div>
    )
  }

  return profile.role === 'admin' ? <AdminShell profile={profile} /> : <ManagerHome profile={profile} />
}

export default App

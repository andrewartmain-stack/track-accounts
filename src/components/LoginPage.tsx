import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Button from './ui/Button'
import TextField from './ui/TextField'
import BrandMark from './ui/BrandMark'

function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    setError(undefined)
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }

    setSubmitting(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setSubmitting(false)

    if (signInError) {
      setError('Incorrect email or password.')
    }
  }

  return (
    <div className="login-shell">
      <form
        className="login-card"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          handleSubmit()
        }}
      >
        <div className="brand-row">
          <BrandMark />
          <span className="brand-name">Courier Accounts</span>
        </div>

        <div className="form-grid">
          <TextField
            id="login-email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            required
            autoComplete="email"
          />
          <TextField
            id="login-password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            required
            autoComplete="current-password"
          />
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </div>

        <p className="login-hint muted">
          Don't have credentials? Ask your admin — accounts are set up for you, there's no self-signup.
        </p>
      </form>
    </div>
  )
}

export default LoginPage

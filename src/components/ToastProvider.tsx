import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CheckCircle, XCircle } from '@phosphor-icons/react'

type ToastTone = 'success' | 'danger'

type ToastItem = {
  id: number
  message: string
  tone: ToastTone
  leaving: boolean
}

type ToastContextValue = {
  showToast: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextToastId = 0
const TOAST_EXIT_MS = 180

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextToastId++
    setToasts((current) => [...current, { id, message, tone, leaving: false }])
    setTimeout(() => {
      setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)))
      setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id))
      }, TOAST_EXIT_MS)
    }, 4000)
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-stack" aria-live="polite" role="status">
        {toasts.map((toast) => {
          const Icon = toast.tone === 'success' ? CheckCircle : XCircle
          return (
            <div key={toast.id} className={`toast toast-${toast.tone} ${toast.leaving ? 'toast-leaving' : ''}`}>
              <Icon size={18} weight="bold" aria-hidden="true" />
              <span>{toast.message}</span>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used within a ToastProvider')
  return context
}

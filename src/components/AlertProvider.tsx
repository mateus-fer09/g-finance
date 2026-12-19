import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Alert } from './Alert'
import { AlertContext } from './alertContext'
import type { AlertOptions } from './alertContext'

type PendingAlert = { options: AlertOptions; resolve: (confirmed: boolean) => void }
export function AlertProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingAlert | null>(null)
  const pendingRef = useRef<PendingAlert | null>(null)
  function confirm(options: AlertOptions) { return new Promise<boolean>(resolve => { pendingRef.current?.resolve(false); const next = { options, resolve }; pendingRef.current = next; setPending(next) }) }
  function settle(confirmed: boolean) { const current = pendingRef.current; pendingRef.current = null; setPending(null); current?.resolve(confirmed) }
  useEffect(() => () => { pendingRef.current?.resolve(false); pendingRef.current = null }, [])
  return <AlertContext.Provider value={{ confirm }}>{children}{pending && <Alert {...pending.options} onCancel={() => settle(false)} onConfirm={() => settle(true)}/>}</AlertContext.Provider>
}

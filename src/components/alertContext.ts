import { createContext, useContext } from 'react'

export type AlertOptions = { title: string; message: string; confirmLabel?: string; cancelLabel?: string }
export type AlertContextValue = { confirm: (options: AlertOptions) => Promise<boolean> }
export const AlertContext = createContext<AlertContextValue | null>(null)
export function useAlert() {
  const context = useContext(AlertContext)
  if (!context) throw new Error('useAlert deve ser usado dentro de AlertProvider')
  return context
}

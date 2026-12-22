import React from 'react'
import { createToast, toastReducer } from '../../src/toasts.mjs'

export function useToasts() {
  const [toasts, dispatchToast] = React.useReducer(toastReducer, [])
  // showToast(text, kind?, { action: { label, onClick }, duration }?)
  const showToast = React.useCallback((message, kind = 'success', options) => {
    const toast = createToast(message, kind, options)
    dispatchToast({ type: 'add', toast })
    setTimeout(() => dispatchToast({ type: 'remove', id: toast.id }), toast.duration)
  }, [])
  const dismissToast = React.useCallback(id => dispatchToast({ type: 'remove', id }), [])
  return { toasts, showToast, dismissToast }
}

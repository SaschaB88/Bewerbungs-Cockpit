import React from 'react'
import { DetailContext, DuplicateApplicationContext, NewApplicationContext, ToastContext } from '../../appContext.js'

export default function AppProviders({ toast, newApplication, duplicate, detail, children }) {
  return (
    <ToastContext.Provider value={toast}>
      <NewApplicationContext.Provider value={newApplication}>
        <DuplicateApplicationContext.Provider value={duplicate}>
          <DetailContext.Provider value={detail}>{children}</DetailContext.Provider>
        </DuplicateApplicationContext.Provider>
      </NewApplicationContext.Provider>
    </ToastContext.Provider>
  )
}

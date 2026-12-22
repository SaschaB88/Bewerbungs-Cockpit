import React from 'react'
import useSelectWheelLock from './useSelectWheelLock.js'

// <select>, dessen offenes Menü das Seiten-Scrollen per Mausrad sperrt.
export default function LockedSelect({ onChange, children, ...props }) {
  const lock = useSelectWheelLock()
  return (
    <select
      {...props}
      {...lock}
      onChange={e => {
        lock.onChange()
        onChange?.(e)
      }}
    >
      {children}
    </select>
  )
}

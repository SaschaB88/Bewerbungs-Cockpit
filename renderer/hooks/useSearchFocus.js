import React, { useEffect } from 'react'

// Strg+F (in App ausgewertet) springt in die Suche, auch direkt nach dem
// Seitenwechsel, sobald die Liste geladen ist.
export function useSearchFocus(searchRequest, loading) {
  const searchRef = React.useRef(null)
  useEffect(() => {
    if (!searchRequest || loading) return
    try {
      searchRef.current?.focus()
      searchRef.current?.select()
    } catch {}
  }, [searchRequest, loading])
  return searchRef
}

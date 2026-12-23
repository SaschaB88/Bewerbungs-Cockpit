import { DEFAULT_FILTERS, DEFAULT_SORT, filterApplications, sortApplications, nextSort } from '../../src/applicationFilter.mjs'
import { useResource } from '../DataStore.jsx'
import { useSessionState } from './useSessionState.js'

// Suche, Filter und Sortierung (Review Punkt 11) bleiben für die Sitzung
// erhalten, auch wenn man zwischendurch eine andere Seite öffnet.
export function useListView(apps, statusOptions) {
  const [filters, setFilters] = useSessionState('applications.filters', DEFAULT_FILTERS)
  const [sort, setSort] = useSessionState('applications.sort', DEFAULT_SORT)
  const statusOrder = statusOptions.map(o => o.value)
  // Spalte "Nächster Schritt" (B2-2): aus den Erinnerungen, je Bewerbungs-ID.
  const nextSteps = useResource('reminders').data?.next || {}
  const visible = sortApplications(filterApplications(apps, filters), sort, statusOrder, nextSteps)
  return {
    filters,
    sort,
    visible,
    nextSteps,
    setFilter: (name, value) => setFilters(prev => ({ ...prev, [name]: value })),
    resetFilters: () => setFilters({ ...DEFAULT_FILTERS }),
    onSort: key => setSort(prev => nextSort(prev, key)),
  }
}

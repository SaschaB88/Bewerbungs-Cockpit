import React from 'react'

// Strich-Icons für Navigation und Zeilenaktionen. Rein dekorativ: Der Name
// kommt immer vom Button (Text oder aria-label).
const PATHS = {
  dashboard: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z',
  applications: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  companies: 'M4 21V5l8-2v18M12 8h8v13M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2M3 21h18',
  contacts: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  actions: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  proof: 'M9 12l2 2 4-4M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  costs: 'M18 6a7.5 7.5 0 1 0 0 12M3 10h10M3 14h9',
  templates: 'M3 5h18v14H3zM3 6l9 7 9-7',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
  data: 'M12 8c4.4 0 8-1.1 8-2.5S16.4 3 12 3 4 4.1 4 5.5 7.6 8 12 8zM4 5.5v13C4 19.9 7.6 21 12 21s8-1.1 8-2.5v-13M4 12c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5',
  settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.1',
  collapse: 'M14 6l-6 6 6 6M19 5v14',
  expand: 'M10 6l6 6-6 6M5 5v14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  archive: 'M3 4h18v4H3zM5 8v12h14V8M9 12h6',
  unarchive: 'M3 4h18v4H3zM5 8v12h14V8M12 17v-6M9 14l3-3 3 3',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  prep: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M12 13v5M9.5 15.5h5',
}

export default function Icon({ name, size = 16 }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}

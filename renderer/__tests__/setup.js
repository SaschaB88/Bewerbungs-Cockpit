import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { clearApplicationDraft } from '../../src/applicationDraft.mjs'

afterEach(() => {
  cleanup()
  clearApplicationDraft()
  delete window.api
})

import React, { useEffect, useState } from 'react'

const hasFiles = e => Array.from(e.dataTransfer?.types || []).includes('Files')

// Nimmt Dateien an, die auf das Element in targetRef gezogen werden, und
// liefert, ob gerade welche darüber schweben. Gezogener Text und Links bleiben
// unberührt. Mit disabled wird nichts angenommen.
export function useFileDrop(targetRef, { disabled, onFiles }) {
  const [dragging, setDragging] = useState(false)
  const onFilesRef = React.useRef(onFiles)
  onFilesRef.current = onFiles

  useEffect(() => {
    const target = targetRef.current
    if (!target) return
    const onDragOver = e => {
      if (!hasFiles(e)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
      setDragging(!disabled)
    }
    // dragleave kommt auch beim Wechsel zwischen Kindelementen.
    const onDragLeave = e => {
      if (!target.contains(e.relatedTarget)) setDragging(false)
    }
    const onDrop = e => {
      if (!hasFiles(e)) return
      e.preventDefault()
      setDragging(false)
      const files = Array.from(e.dataTransfer.files)
      if (!disabled && files.length) onFilesRef.current(files)
    }
    target.addEventListener('dragenter', onDragOver)
    target.addEventListener('dragover', onDragOver)
    target.addEventListener('dragleave', onDragLeave)
    target.addEventListener('drop', onDrop)
    return () => {
      target.removeEventListener('dragenter', onDragOver)
      target.removeEventListener('dragover', onDragOver)
      target.removeEventListener('dragleave', onDragLeave)
      target.removeEventListener('drop', onDrop)
    }
  }, [targetRef, disabled])

  return dragging
}

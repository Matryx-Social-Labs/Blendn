import { useEffect, useState } from 'react'

import { useToast } from '../components/Toast'
import { copyText } from './copyText'

/** How long a tick stands in for the copy glyph (mock-up 19). */
export const COPIED_MS = 1600

/** `copyText` with an answer in place: `copied` holds for `COPIED_MS` once the clipboard has the text, so the glyph can be a tick. */
export function useCopy(text: string): { copied: boolean; copy: () => void } {
  const { showToast } = useToast()
  // A count, so a second copy starts the time again.
  const [fresh, setFresh] = useState(0)
  useEffect(() => {
    if (!fresh) return
    const timer = setTimeout(() => setFresh(0), COPIED_MS)
    return () => clearTimeout(timer)
  }, [fresh])
  const copy = () =>
    void copyText(text, showToast).then((took) => {
      if (took) setFresh((n) => n + 1)
    })
  return { copied: fresh > 0, copy }
}

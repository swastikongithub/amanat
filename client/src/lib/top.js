import { useLayoutEffect, useState } from 'react'

// The sky that the open page starts with, or null on a white page. The header, the phone bar and the browser's own bar follow it.
let top = null
const listeners = new Set()
const set = (sky) => { top = sky; listeners.forEach((tell) => tell(sky)) }
// Listens in a layout effect: the page tells its sky before the frame can listen, and nothing may be painted in between.
export function useSkyOnTop() {
  const [sky, setSky] = useState(top)
  useLayoutEffect(() => { setSky(top); listeners.add(setSky); return () => { listeners.delete(setSky) } }, [])
  return sky
}

// A page that starts with a sky says so: useTopSky(readable(SKIES.Dusk, until)). <Lights size="hero" first> does it by itself.
// Its first element, straight inside <Page className="">, has to be the sky, from the very top of the screen.
export function useTopSky(sky) {
  useLayoutEffect(() => {
    if (!sky) return
    set(sky)
    return () => set(null)
  }, [sky])
}

// Runs beside the page, in a worker: starting the graphics card for the first time takes a while, and nobody should wait for it.
// Answers with its name, or with nothing if there is no real one.
try {
  const c = new OffscreenCanvas(1, 1).getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  const about = c?.getExtension('WEBGL_debug_renderer_info')
  postMessage(c ? String(about ? c.getParameter(about.UNMASKED_RENDERER_WEBGL) : 'unknown') : '')
} catch { postMessage('') }

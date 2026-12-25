// Says whether the text was copied. Browsers inside other apps, and pages without https, do not have navigator.clipboard.
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { return copySelected(text) }
}

// The older way copies what is selected. The focus stays where it is, so a finger never sees the look of the Tab key.
function copySelected(text) {
  const words = document.createElement('span')
  words.textContent = text
  words.style.cssText = 'position:fixed;top:0;opacity:0;white-space:pre;-webkit-user-select:text;user-select:text'
  // Only the plain words, without the look of this page.
  words.addEventListener('copy', (e) => { e.preventDefault(); e.clipboardData.setData('text/plain', text) })
  // While a sheet is open, nothing outside it can be selected.
  ;(document.querySelector('dialog[open]') ?? document.body).append(words)
  window.getSelection().selectAllChildren(words)
  const copied = document.execCommand('copy')
  window.getSelection().removeAllRanges()
  words.remove()
  return copied
}

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from './App.jsx'
import './lib/i18n.js'
import './styles/main.css'

// A sign-in can end while a page is open. Asking again who this is leads them to sign in.
const onError = (err) => { if (err.status === 401 || err.code === 'staff_only') client.invalidateQueries({ queryKey: ['me'] }) }
const client = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Ask even when the browser thinks it is offline, so that a page can say so instead of waiting.
      networkMode: 'always',
      refetchOnReconnect: true,
      // Try a server fault once more. A refusal or a missing page will not change.
      // A request can also fail just before the internet comes back. Then nothing else would ask again.
      retry: (count, error) => (error.status === 0 ? navigator.onLine && count < 2 : count < 1 && error.status >= 500),
    },
  },
})

// Back can bring a whole page out of the memory of the browser, as it was before someone signed out. A private page starts again.
window.addEventListener('pageshow', (e) => {
  const me = client.getQueryData(['me'])
  if (e.persisted && (me?.user || me?.staff)) { document.body.hidden = true; window.location.reload() }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)

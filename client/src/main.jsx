import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from './App.jsx'
import './lib/i18n.js'
import './styles/main.css'

const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Ask even when the browser thinks it is offline, so that a page can say so instead of waiting.
      networkMode: 'always',
      refetchOnReconnect: true,
      // Try a server fault once more. A refusal or a missing page will not change.
      retry: (count, error) => count < 1 && error.status >= 500,
    },
    // Fail at once without internet, and say so. Nothing is sent later without the person knowing.
    mutations: { networkMode: 'always' },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)

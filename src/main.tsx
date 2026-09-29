import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Hash routing keeps deep links working when the built app is opened
        straight off the filesystem, with no server to rewrite paths. */}
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)

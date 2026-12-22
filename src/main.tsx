import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './sistema/sistema.css'
import './web.css'
import App from './App'
import { vigila } from './medidor'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
vigila()

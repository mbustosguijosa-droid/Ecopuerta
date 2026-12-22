import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/playfair/standard.css'
import '@fontsource-variable/playfair/standard-italic.css'
import '@fontsource-variable/instrument-sans/wght.css'
import './estilo.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

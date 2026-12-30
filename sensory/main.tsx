import { createRoot } from 'react-dom/client'
import './style.css'
import { App } from './app'
import { start } from './store'

start(); createRoot(document.getElementById('root')!).render(<App />)

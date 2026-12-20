import { openSchool } from './school/open'
import { startFeed } from './malbitFeed'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startUpdates } from './lib/appUpdates'
import { startPagesCutover } from './lib/cutover'

startUpdates(() => !!document.querySelector('main.together'))
void startPagesCutover()
void startFeed()
const study = new URLSearchParams(location.search).get('study')
if (study === 'context' || study === 'browse' || study === 'lens') openSchool('', study === 'browse')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

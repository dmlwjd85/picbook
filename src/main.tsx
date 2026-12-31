import { openSchool } from './school/open'
import { startFeed } from './malbitFeed'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startUpdates } from './lib/appUpdates'

startUpdates(() => !!document.querySelector('main.together'))
void startFeed()
const study = new URLSearchParams(location.search).get('study')
if (study === 'context' || study === 'browse' || study === 'lens') openSchool('', study === 'browse')

if (study === 'classroom') {
  void import('./lesson').then(({ classroom }) => classroom()).catch(() => {
    document.body.textContent = '수업판을 불러오지 못했습니다. 연결을 확인하고 새로고침하세요.'
  })
} else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { JournalStatus } from './components/JournalStatus'
import '@fontsource-variable/inter'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './styles/base.css'

const Explorer = lazy(() => import('./Explorer'))
const Lab = lazy(() => import('./lab/Lab'))
const Start = lazy(() => import('./Start'))
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Suspense fallback={<JournalStatus />}>
        <Routes>
          <Route path="/" element={<Start />} />
          <Route path="/atlas" element={<Start atlas />} />
          <Route path="/demo" element={<Explorer key="demo" demo />} />
          <Route path="/design-lab" element={<Lab />} />
          <Route path="/:theme" element={<Explorer />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </MotionConfig>,
)

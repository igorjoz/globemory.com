import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { Lab } from './lab/Lab'
import '@fontsource-variable/inter'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './styles/base.css'

const Explorer = lazy(() => import('./Explorer'))
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Suspense fallback={<div className="loading">Opening the atlas…</div>}>
        <Routes>
          <Route path="/" element={<Lab />} />
          <Route path="/:theme" element={<Explorer />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </MotionConfig>,
)

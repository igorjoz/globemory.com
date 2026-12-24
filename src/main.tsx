import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { JournalStatus } from './components/JournalStatus'
import '@fontsource-variable/inter'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-ext-400.css'
import { LanguageProvider } from './i18n/Language'
import { useTranslation } from 'react-i18next'
import { language, setLanguage } from './i18n'
import { themes } from './domain/model'
import './styles/base.css'

const Explorer = lazy(() => import('./Explorer'))
const RefinementLab = lazy(() => import('./lab/RefinementLab'))
const LoadingLab = lazy(() => import('./lab/LoadingLab'))
const Lab = lazy(() => import('./lab/Lab'))
const Start = lazy(() => import('./Start'))
const Privacy = lazy(() => import('./Privacy'))
const Terms = lazy(() => import('./Terms'))
function AppRoutes() {
  useTranslation()
  return (
    <Suspense fallback={<JournalStatus />}>
      <Routes>
        <Route path="/" element={<Start />} />
        {(['register', 'login', 'verify-email', 'forgot-password', 'reset-password'] as const).map(
          (screen) => (
            <Route key={screen} path={'/' + screen} element={<Start screen={screen} />} />
          ),
        )}
        <Route path="/atlas" element={<Start atlas />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/demo" element={<Explorer key="demo" demo />} />
        <Route path="/design-lab/refinement" element={<RefinementLab />} />
        <Route path="/design-lab/loading" element={<LoadingLab />} />
        <Route path="/design-lab" element={<Lab />} />
        {themes.map((theme) => (
          <Route key={theme} path={'/' + theme} element={<Explorer theme={theme} />} />
        ))}
        <Route path="*" element={<Start lost />} />
      </Routes>
    </Suspense>
  )
}
setLanguage(language())
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <LanguageProvider>
        <AppRoutes />
      </LanguageProvider>
    </BrowserRouter>
  </MotionConfig>,
)

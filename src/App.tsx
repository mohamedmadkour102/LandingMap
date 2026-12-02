import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { lazy, Suspense, type ReactNode } from 'react'
import { ConceptSwitcher } from './components/ConceptSwitcher'

// The site itself is part of the first download: fetched as a separate step it could only be asked for once the
// application had started, and the page waited a whole extra round trip behind a blank screen. The concept lab and the
// editor below are working tools, and stay out of it.
import ItiPage from './versions/iti/ItiPage'

const HomePage = lazy(() => import('./pages/HomePage'))
const AdminPage = lazy(() => import('./admin/AdminPage'))
const V1Page = lazy(() => import('./versions/v1/V1Page'))
const V2Page = lazy(() => import('./versions/v2/V2Page'))
const V5Page = lazy(() => import('./versions/v5/V5Page'))

function PageLoader() {
  return <div className="min-h-screen bg-white" />
}

/** Old /iti/en and /iti/ar addresses keep working */
function LegacyIti() {
  const { lang } = useParams()
  return <Navigate to={lang === 'ar' ? '/ar' : '/en'} replace />
}

/** A working tool's page arrives in its own download; until it has, its place is a blank screen */
const later = (page: ReactNode) => <Suspense fallback={<PageLoader />}>{page}</Suspense>

/**
 * Every page of the application, without the router around it: the browser wraps it in one that follows the address
 * bar (below), the build wraps it in one fixed on the page it is writing out (entry-server.tsx).
 *
 * Only the pages that are downloaded on demand sit behind a Suspense boundary. The site itself must not: React brings
 * anything inside such a boundary to life later and at low priority, and the first screen of a page that arrives
 * already written would stand still, its entrance not yet begun, until that moment came.
 */
export function AppRoutes() {
  return (
    <>
      <Routes>
        <Route path="/admin" element={later(<AdminPage />)} />
        <Route path="/" element={<Navigate to="/en" replace />} />
        <Route path="/iti" element={<Navigate to="/en" replace />} />
        <Route path="/iti/:lang" element={<LegacyIti />} />
        <Route path="/concepts" element={later(<HomePage />)} />
        <Route path="/v1" element={later(<V1Page />)} />
        <Route path="/v2" element={later(<V2Page />)} />
        <Route path="/v5" element={later(<V5Page />)} />
        <Route path="/:lang" element={<ItiPage />} />
      </Routes>
      <ConceptSwitcher />
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

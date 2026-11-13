import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Landing from './pages/Landing'
import NotFound from './pages/NotFound'
import Login from './pages/Login'
import Method from './pages/Method'
import Founder from './pages/Founder'
import HowItWorks from './pages/HowItWorks'
import Product from './pages/Product'
import Legal from './pages/Legal'
import AppShell from './components/app/AppShell'
import { RequireAuth } from './data/auth'
import Dashboard from './pages/app/Dashboard'
import Machines from './pages/app/Machines'
import MachineDetail from './pages/app/MachineDetail'
import Alerts from './pages/app/Alerts'
import LogRepair from './pages/app/LogRepair'
import Repairs from './pages/app/Repairs'
import RepairGuide from './pages/app/RepairGuide'

// A new page starts at the top. React Router keeps the old scroll offset otherwise, so clicking the
// logo from the bottom of a long page would land you halfway down the next one.
// Pages with a #hash scroll to it themselves, so this leaves those alone.
function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
    <ScrollToTop />
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/method" element={<Method />} />
      <Route path="/founder" element={<Founder />} />
      <Route path="/how-it-works" element={<HowItWorks />} />
      <Route path="/product" element={<Product />} />
      <Route path="/legal" element={<Legal />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="machines" element={<Machines />} />
        <Route path="machines/:id" element={<MachineDetail />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="alerts/:id/repair" element={<LogRepair />} />
        <Route path="repairs" element={<Repairs />} />
        <Route path="guide" element={<RepairGuide />} />
        <Route path="*" element={<NotFound inApp />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
    </>
  )
}

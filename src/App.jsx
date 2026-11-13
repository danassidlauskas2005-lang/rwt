import { Route, Routes } from 'react-router-dom'
import Landing from './pages/Landing'
import NotFound from './pages/NotFound'
import Login from './pages/Login'
import Method from './pages/Method'
import Founder from './pages/Founder'
import Legal from './pages/Legal'
import AppShell from './components/app/AppShell'
import { RequireAuth } from './data/auth'
import Dashboard from './pages/app/Dashboard'
import Machines from './pages/app/Machines'
import MachineDetail from './pages/app/MachineDetail'
import Alerts from './pages/app/Alerts'
import LogRepair from './pages/app/LogRepair'
import Repairs from './pages/app/Repairs'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/method" element={<Method />} />
      <Route path="/founder" element={<Founder />} />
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
        <Route path="*" element={<NotFound inApp />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

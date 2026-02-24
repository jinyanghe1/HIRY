import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import EmailSend from './pages/EmailSend'
import Interviews from './pages/Interviews'
import MeetingNotes from './pages/MeetingNotes'
import ResumeDetail from './pages/ResumeDetail'
import Resumes from './pages/Resumes'
import Settings from './pages/Settings'
import SkillTags from './pages/SkillTags'
import ZoomCallback from './pages/ZoomCallback'
import { APP_ROUTES, toRelativePath } from './routes'

function App() {
  return (
    <Routes>
      <Route path={APP_ROUTES.ROOT} element={<Layout />}>
        <Route index element={<Navigate to={APP_ROUTES.DASHBOARD} replace />} />
        <Route path={toRelativePath(APP_ROUTES.DASHBOARD)} element={<Dashboard />} />
        <Route path={toRelativePath(APP_ROUTES.RESUMES)} element={<Resumes />} />
        <Route path={toRelativePath(APP_ROUTES.RESUME_DETAIL_PATTERN)} element={<ResumeDetail />} />
        <Route path={toRelativePath(APP_ROUTES.INTERVIEWS)} element={<Interviews />} />
        <Route path={toRelativePath(APP_ROUTES.MEETING_NOTES)} element={<MeetingNotes />} />
        <Route path={toRelativePath(APP_ROUTES.SKILL_TAGS)} element={<SkillTags />} />
        <Route path={toRelativePath(APP_ROUTES.SETTINGS)} element={<Settings />} />
        <Route path={toRelativePath(APP_ROUTES.ZOOM_CALLBACK)} element={<ZoomCallback />} />
        <Route path={toRelativePath(APP_ROUTES.EMAIL_SEND)} element={<EmailSend />} />
        <Route
          path={toRelativePath(APP_ROUTES.EMAIL_SEND_ALIAS)}
          element={<Navigate to={APP_ROUTES.EMAIL_SEND} replace />}
        />
        <Route path={APP_ROUTES.NOT_FOUND} element={<Navigate to={APP_ROUTES.DASHBOARD} replace />} />
      </Route>
    </Routes>
  )
}

export default App

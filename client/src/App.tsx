import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Interviews from './pages/Interviews'
import MeetingNotes from './pages/MeetingNotes'
import ResumeDetail from './pages/ResumeDetail'
import Resumes from './pages/Resumes'
import Settings from './pages/Settings'
import SkillTags from './pages/SkillTags'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="resumes" element={<Resumes />} />
        <Route path="resumes/:id" element={<ResumeDetail />} />
        <Route path="interviews" element={<Interviews />} />
        <Route path="meeting-notes" element={<MeetingNotes />} />
        <Route path="skill-tags" element={<SkillTags />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  )
}

export default App

import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { BookPage } from './pages/BookPage'
import { EventsPage } from './pages/EventsPage'
import { HomePage } from './pages/HomePage'
import { ManagePage } from './pages/ManagePage'
import { MeetingPage } from './pages/MeetingPage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="book" element={<BookPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="manage" element={<ManagePage />} />
        <Route path="meeting/:secretId" element={<MeetingPage />} />
      </Route>
    </Routes>
  )
}

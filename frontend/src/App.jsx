import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import SubjectDetail from './pages/SubjectDetail.jsx';
import SubjectForm from './pages/SubjectForm.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <>
      <Navbar />
      <main className="page">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/subjects/:id" element={<SubjectDetail />} />
          </Route>
          <Route element={<ProtectedRoute roles={['hod']} />}>
            <Route path="/subjects/new" element={<SubjectForm />} />
            <Route path="/subjects/:id/edit" element={<SubjectForm />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}

// ============================================================
// App.jsx — enrutamiento principal
// ============================================================

import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import Footer from './components/Footer.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminRoute from './components/AdminRoute.jsx';

import Home from './pages/Home.jsx';
import Courses from './pages/Courses.jsx';
import CourseDetail from './pages/CourseDetail.jsx';
import ComoFunciona from './pages/ComoFunciona.jsx';
import SobreMi from './pages/SobreMi.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Library from './pages/Library.jsx';
import NotFound from './pages/NotFound.jsx';

import AdminCourses from './pages/admin/AdminCourses.jsx';
import AdminCourseForm from './pages/admin/AdminCourseForm.jsx';
import AdminMaterials from './pages/admin/AdminMaterials.jsx';
import AdminUsers from './pages/admin/AdminUsers.jsx';
import AdminActivity from './pages/admin/AdminActivity.jsx';
import AdminAcademicStructure from './pages/admin/AdminAcademicStructure.jsx';
import CoordinatorDashboard from './pages/CoordinatorDashboard.jsx';
import CoordinatorCourseStudents from './pages/CoordinatorCourseStudents.jsx';
import CoordinatorRoute from './components/CoordinatorRoute.jsx';

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cursos" element={<Courses />} />
          <Route path="/cursos/:slug" element={<CourseDetail />} />
          <Route path="/como-funciona" element={<ComoFunciona />} />
          <Route path="/sobre-mi" element={<SobreMi />} />
          <Route path="/ingresar" element={<Login />} />
          <Route path="/registro" element={<Register />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/biblioteca" element={<Library />} />
          <Route path="/coordinacion" element={<CoordinatorRoute><CoordinatorDashboard /></CoordinatorRoute>} />
          <Route path="/coordinacion/cursos/:id/estudiantes" element={<CoordinatorRoute><CoordinatorCourseStudents /></CoordinatorRoute>} />
          <Route path="/coordinacion/cursos/:id/estructura" element={<CoordinatorRoute><AdminAcademicStructure /></CoordinatorRoute>} />

          <Route path="/admin" element={<AdminRoute><AdminCourses /></AdminRoute>} />
          <Route path="/admin/usuarios" element={<AdminRoute><AdminUsers /></AdminRoute>} />
          <Route path="/admin/actividad" element={<AdminRoute><AdminActivity /></AdminRoute>} />
          <Route path="/admin/cursos/nuevo" element={<AdminRoute><AdminCourseForm /></AdminRoute>} />
          <Route path="/admin/cursos/:id/editar" element={<AdminRoute><AdminCourseForm /></AdminRoute>} />
          <Route path="/admin/cursos/:id/materiales" element={<AdminRoute><AdminMaterials /></AdminRoute>} />
          <Route path="/admin/cursos/:id/estructura" element={<AdminRoute><AdminAcademicStructure /></AdminRoute>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}

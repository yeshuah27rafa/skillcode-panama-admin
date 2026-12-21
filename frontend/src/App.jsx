// ============================================================
// App.jsx — enrutamiento principal
// ============================================================

import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import Footer from './components/Footer.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminRoute from './components/AdminRoute.jsx';
import CoordinatorRoute from './components/CoordinatorRoute.jsx';
import AnalyticsConsent from './components/AnalyticsConsent.jsx';
import PageMeta from './components/PageMeta.jsx';

const Home = lazy(() => import('./pages/Home.jsx'));
const Courses = lazy(() => import('./pages/Courses.jsx'));
const CourseDetail = lazy(() => import('./pages/CourseDetail.jsx'));
const ComoFunciona = lazy(() => import('./pages/ComoFunciona.jsx'));
const SobreMi = lazy(() => import('./pages/SobreMi.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Library = lazy(() => import('./pages/Library.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

const AdminCourses = lazy(() => import('./pages/admin/AdminCourses.jsx'));
const AdminCourseForm = lazy(() => import('./pages/admin/AdminCourseForm.jsx'));
const AdminMaterials = lazy(() => import('./pages/admin/AdminMaterials.jsx'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers.jsx'));
const AdminActivity = lazy(() => import('./pages/admin/AdminActivity.jsx'));
const AdminAcademicStructure = lazy(() => import('./pages/admin/AdminAcademicStructure.jsx'));
const CoordinatorDashboard = lazy(() => import('./pages/CoordinatorDashboard.jsx'));
const CoordinatorCourseStudents = lazy(() => import('./pages/CoordinatorCourseStudents.jsx'));
const Privacy = lazy(() => import('./pages/Privacy.jsx'));

export default function App() {
  return (
    <>
      <ScrollToTop />
      <PageMeta />
      <Navbar />
      <main>
        <Suspense fallback={<div className="container page-section"><p className="loading-dots" role="status">Cargando sección...</p></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cursos" element={<Courses />} />
          <Route path="/cursos/:slug" element={<CourseDetail />} />
          <Route path="/como-funciona" element={<ComoFunciona />} />
          <Route path="/sobre-mi" element={<SobreMi />} />
          <Route path="/privacidad" element={<Privacy />} />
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
        </Suspense>
      </main>
      <Footer />
      <AnalyticsConsent />
    </>
  );
}

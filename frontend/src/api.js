// ============================================================
// api.js — wrapper único sobre fetch para hablar con el backend
// ============================================================

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000/api' : 'https://skillcode-panama-admin.onrender.com/api');

async function request(path, options = {}) {
  const token = localStorage.getItem('skillcode_token');

  const headers = { ...options.headers };
  const isFormData = options.body instanceof FormData;
  if (isFormData === false) {
    headers['Content-Type'] = 'application/json';
  }
  if (token !== null && token !== undefined) {
    headers.Authorization = 'Bearer ' + token;
  }

  const response = await fetch(API_URL + path, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (response.ok === false) {
    throw new Error(data.error || 'Ocurrió un error inesperado.');
  }

  return data;
}

export const api = {
  assessment: (course, path, body) => request('/assessments/' + course + path,
    body ? { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),

  getStudentLibrary: () => request('/student/library'),
  updateStudentLibrary: (courseId, payload) => request('/student/library/' + courseId, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteStudentLibraryItem: (courseId) => request('/student/library/' + courseId, { method: 'DELETE' }),
  getCoordinatorOverview: () => request('/coordinator/overview'),
  getCoordinatorCourses: () => request('/coordinator/courses'),
  getCoordinatorCourseStudents: (courseId, { search = '', limit = 25, offset = 0 } = {}) => request('/coordinator/courses/' + courseId + '/students?q=' + encodeURIComponent(search) + '&limit=' + limit + '&offset=' + offset),

  getCourses: (category) => request('/courses' + (category && category !== 'Todas' ? '?category=' + encodeURIComponent(category) : '')),
  getCategories: () => request('/courses/categories'),
  getCourse: (slug) => request('/courses/' + slug),

  getMyEnrollments: () => request('/enrollments/me'),
  getCourseProgress: (courseId) => request('/enrollments/course/' + courseId + '/progress'),
  updateContentProgress: (enrollmentId, contentId, completed) => request('/enrollments/' + enrollmentId + '/contents/' + contentId, { method: 'PATCH', body: JSON.stringify({ completed }) }),
  enroll: (courseId) => request('/enrollments', { method: 'POST', body: JSON.stringify({ courseId }) }),
  updateProgress: (enrollmentId, progress) => request('/enrollments/' + enrollmentId + '/progress', { method: 'PATCH', body: JSON.stringify({ progress }) }),

  getCourseMaterials: (slug) => request('/courses/' + slug + '/materials'),
  getCourseStructure: (slug) => request('/academic/courses/' + slug + '/structure'),

  adminGetModules: (courseId) => request('/academic/admin/courses/' + courseId + '/modules'),
  adminCreateModule: (courseId, payload) => request('/academic/admin/courses/' + courseId + '/modules', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateModule: (id, payload) => request('/academic/admin/modules/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
  adminDeleteModule: (id) => request('/academic/admin/modules/' + id, { method: 'DELETE' }),

  adminGetUnits: (moduleId) => request('/academic/admin/modules/' + moduleId + '/units'),
  adminCreateUnit: (moduleId, payload) => request('/academic/admin/modules/' + moduleId + '/units', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateUnit: (id, payload) => request('/academic/admin/units/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
  adminDeleteUnit: (id) => request('/academic/admin/units/' + id, { method: 'DELETE' }),

  adminGetContents: (unitId) => request('/academic/admin/units/' + unitId + '/contents'),
  adminCreateContent: (unitId, payload) => request('/academic/admin/units/' + unitId + '/contents', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateContent: (id, payload) => request('/academic/admin/contents/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
  adminDeleteContent: (id) => request('/academic/admin/contents/' + id, { method: 'DELETE' }),

  adminGetResources: (contentId) => request('/academic/admin/contents/' + contentId + '/resources'),
  adminCreateResource: (contentId, formData) => request('/academic/admin/contents/' + contentId + '/resources', { method: 'POST', body: formData }),
  adminDeleteResource: (id) => request('/academic/admin/resources/' + id, { method: 'DELETE' }),

  // Gestión de estructura académica (admin global / coordinador con alcance asignado).
  manageGetModules: (courseId) => request('/academic/admin/courses/' + courseId + '/modules'),
  manageCreateModule: (courseId, payload) => request('/academic/admin/courses/' + courseId + '/modules', { method: 'POST', body: JSON.stringify(payload) }),
  manageUpdateModule: (id, payload) => request('/academic/admin/modules/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
  manageDeleteModule: (id) => request('/academic/admin/modules/' + id, { method: 'DELETE' }),
  manageGetUnits: (moduleId) => request('/academic/admin/modules/' + moduleId + '/units'),
  manageCreateUnit: (moduleId, payload) => request('/academic/admin/modules/' + moduleId + '/units', { method: 'POST', body: JSON.stringify(payload) }),
  manageUpdateUnit: (id, payload) => request('/academic/admin/units/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
  manageDeleteUnit: (id) => request('/academic/admin/units/' + id, { method: 'DELETE' }),
  manageGetContents: (unitId) => request('/academic/admin/units/' + unitId + '/contents'),
  manageCreateContent: (unitId, payload) => request('/academic/admin/units/' + unitId + '/contents', { method: 'POST', body: JSON.stringify(payload) }),
  manageUpdateContent: (id, payload) => request('/academic/admin/contents/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
  manageDeleteContent: (id) => request('/academic/admin/contents/' + id, { method: 'DELETE' }),
  manageGetResources: (contentId) => request('/academic/admin/contents/' + contentId + '/resources'),
  manageCreateResource: (contentId, formData) => request('/academic/admin/contents/' + contentId + '/resources', { method: 'POST', body: formData }),
  manageUpdateResource: (id, formData) => request('/academic/admin/resources/' + id, { method: 'PUT', body: formData }),
  manageDeleteResource: (id) => request('/academic/admin/resources/' + id, { method: 'DELETE' }),

  adminGetCourses: () => request('/admin/courses'),
  adminCreateCourse: (payload) => request('/admin/courses', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateCourse: (id, payload) => request('/admin/courses/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
  adminDeleteCourse: (id) => request('/admin/courses/' + id, { method: 'DELETE' }),

  adminGetMaterials: (courseId) => request('/admin/materials/' + courseId),
  adminCreateMaterial: (formData) => request('/admin/materials', { method: 'POST', body: formData }),
  adminDeleteMaterial: (id) => request('/admin/materials/' + id, { method: 'DELETE' }),

  adminGetUsers: (search) => request('/admin/users' + (search ? '?search=' + encodeURIComponent(search) : '')),
  adminUpdateUser: (id, payload) => request('/admin/users/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
  adminChangeUserPassword: (id, password) => request('/admin/users/' + id + '/password', { method: 'PUT', body: JSON.stringify({ password }) }),
  adminDeleteUser: (id) => request('/admin/users/' + id, { method: 'DELETE' }),

  adminGetActivity: (section, offset) => request('/admin/activity?section=' + encodeURIComponent(section) + '&limit=30&offset=' + offset)
};

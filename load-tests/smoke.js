import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE_URL = (__ENV.BASE_URL || 'https://skillcode-panama-admin-staging.onrender.com').replace(/\/+$/, '');
const PAUSE_SECONDS = Number(__ENV.PAUSE_SECONDS || 1);

export const options = {
  vus: Number(__ENV.VUS || 1),
  duration: __ENV.DURATION || '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<2000'],
  },
};

const defaultParams = {
  headers: { Accept: 'application/json' },
  timeout: '30s',
};

export default function () {
  group('API health', () => {
    const response = http.get(`${BASE_URL}/api/health`, {
      ...defaultParams,
      tags: { endpoint: 'health' },
    });

    check(response, {
      'health responde HTTP 200': (res) => res.status === 200,
      'health confirma status ok': (res) => {
        try {
          return res.json('status') === 'ok';
        } catch {
          return false;
        }
      },
    });
  });

  group('Catálogo público', () => {
    const categoriesResponse = http.get(`${BASE_URL}/api/courses/categories`, {
      ...defaultParams,
      tags: { endpoint: 'course_categories' },
    });

    check(categoriesResponse, {
      'categorías responde HTTP 200': (res) => res.status === 200,
      'categorías devuelve un arreglo': (res) => {
        try {
          return Array.isArray(res.json('categories'));
        } catch {
          return false;
        }
      },
    });

    const coursesResponse = http.get(`${BASE_URL}/api/courses`, {
      ...defaultParams,
      tags: { endpoint: 'courses' },
    });

    check(coursesResponse, {
      'cursos responde HTTP 200': (res) => res.status === 200,
      'cursos devuelve un arreglo': (res) => {
        try {
          return Array.isArray(res.json('courses'));
        } catch {
          return false;
        }
      },
    });

    if (coursesResponse.status === 200) {
      try {
        const courses = coursesResponse.json('courses');
        const firstCourse = Array.isArray(courses) ? courses.find((course) => course && course.slug) : null;

        if (firstCourse) {
          const structureResponse = http.get(
            `${BASE_URL}/api/academic/courses/${encodeURIComponent(firstCourse.slug)}/structure`,
            {
              ...defaultParams,
              tags: { endpoint: 'course_structure' },
            }
          );

          check(structureResponse, {
            'estructura académica responde HTTP 200': (res) => res.status === 200,
            'estructura devuelve módulos': (res) => {
              try {
                return Array.isArray(res.json('modules'));
              } catch {
                return false;
              }
            },
          });
        }
      } catch {
        // Si el catálogo no contiene JSON válido, los checks HTTP/JSON anteriores
        // ya dejarán constancia del fallo sin interrumpir la iteración de k6.
      }
    }
  });

  sleep(PAUSE_SECONDS);
}

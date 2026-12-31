// ============================================================
// pages/CourseDetail.jsx
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/academic.css';
import ResourceViewer from '../components/ResourceViewer.jsx';

function getExtraMaterialViewerType(material) {
  const fileName = String(material.file_name || '');
  const filePath = String(material.file_path || '');
  return /\.pdf(?:$|[?#])/i.test(fileName) || /\.pdf(?:$|[?#])/i.test(filePath) ? 'pdf' : 'image';
}

function getOrderedContentItems(content) {
  const blocks = (content.blocks || []).map((block, index) => ({
    kind: 'block', block, index,
    position: Number.isFinite(Number(block.position)) ? Number(block.position) : index
  }));
  const resources = (content.resources || []).map((resource, index) => ({
    kind: 'resource', resource, index,
    position: Number.isFinite(Number(resource.position)) ? Number(resource.position) : blocks.length + index
  }));
  return [...blocks, ...resources].sort((a, b) => a.position - b.position || (a.kind === 'block' ? -1 : 1));
}
function getNextContentPosition(content) {
  const items = getOrderedContentItems(content);
  return items.length ? Math.max(...items.map((item) => item.position)) + 1 : 0;
}



function PdfJsDocumentViewer({ url, title }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const zoomCommitTimerRef = useRef(null);
  const pinchRef = useRef({ distance: 0, zoom: 1 });
  const zoomRef = useRef(1);
  const [documentData, setDocumentData] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1.2);
  const [visualZoom, setVisualZoom] = useState(1.2);
  const [pageLayout, setPageLayout] = useState({ width: 0, height: 0 });
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let loadingTask;
    setLoading(true);
    setError('');
    setDocumentData(null);
    setPageNumber(1);
    zoomRef.current = 1.2;
    setZoom(1.2);
    setVisualZoom(1.2);

    async function loadDocument() {
      try {
        const pdfjsUrl = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
        const workerUrl = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
        const pdfjs = await import(/* @vite-ignore */ pdfjsUrl);
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        loadingTask = pdfjs.getDocument({ url, useSystemFonts: true });
        const pdf = await loadingTask.promise;
        if (!cancelled) setDocumentData(pdf);
        else await pdf.destroy();
      } catch (loadError) {
        if (!cancelled) setError(loadError?.message || 'No se pudo abrir este documento PDF.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDocument();
    return () => {
      cancelled = true;
      if (loadingTask) loadingTask.destroy().catch(() => {});
      if (zoomCommitTimerRef.current) clearTimeout(zoomCommitTimerRef.current);
    };
  }, [url]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return undefined;
    const updateSize = () => setContainerSize({ width: element.clientWidth, height: element.clientHeight });
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (!documentData || !containerSize.width || !containerSize.height || !canvasRef.current) return undefined;
    let cancelled = false;
    let renderTask;
    setRendering(true);

    async function renderPage() {
      try {
        const page = await documentData.getPage(pageNumber);
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(
          (containerSize.width - 24) / baseViewport.width,
          (containerSize.height - 24) / baseViewport.height
        );
        const viewport = page.getViewport({ scale: Math.max(0.1, fitScale) * zoom });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d', { alpha: false });
        const pixelRatio = Math.min((window.devicePixelRatio || 1) * 1.5, 3);
        canvas.width = Math.ceil(viewport.width * pixelRatio);
        canvas.height = Math.ceil(viewport.height * pixelRatio);
        canvas.style.width = viewport.width + 'px';
        canvas.style.height = viewport.height + 'px';
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        setPageLayout({ width: viewport.width, height: viewport.height });
        const transform = pixelRatio !== 1 ? [pixelRatio, 0, 0, pixelRatio, 0, 0] : null;
        renderTask = page.render({ canvasContext: context, viewport, transform });
        await renderTask.promise;
      } catch (renderError) {
        if (!cancelled && renderError?.name !== 'RenderingCancelledException') {
          setError('No se pudo representar esta página del PDF.');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderPage();
    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [documentData, pageNumber, zoom, containerSize]);

  const commitZoom = (nextZoom) => {
    const bounded = Math.min(4, Math.max(0.6, Math.round(nextZoom * 100) / 100));
    zoomRef.current = bounded;
    setVisualZoom(bounded);
    if (zoomCommitTimerRef.current) clearTimeout(zoomCommitTimerRef.current);
    zoomCommitTimerRef.current = setTimeout(() => setZoom(bounded), 130);
  };

  useEffect(() => {
    const stage = containerRef.current;
    if (!stage) return undefined;
    const distance = (touches) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };
    const onTouchStart = (event) => {
      if (event.touches.length === 2) {
        if (zoomCommitTimerRef.current) clearTimeout(zoomCommitTimerRef.current);
        pinchRef.current = { distance: distance(event.touches), zoom: visualZoom };
      }
    };
    const onTouchMove = (event) => {
      if (event.touches.length !== 2 || !pinchRef.current.distance) return;
      event.preventDefault();
      const nextDistance = distance(event.touches);
      const ratio = nextDistance / pinchRef.current.distance;
      const nextZoom = Math.min(4, Math.max(0.6, pinchRef.current.zoom * ratio));
      zoomRef.current = nextZoom;
      setVisualZoom(nextZoom);
    };
    const onTouchEnd = (event) => {
      if (event.touches.length < 2 && pinchRef.current.distance) {
        pinchRef.current.distance = 0;
        const finalZoom = zoomRef.current;
        setZoom(finalZoom);
      }
    };
    stage.addEventListener('touchstart', onTouchStart, { passive: true });
    stage.addEventListener('touchmove', onTouchMove, { passive: false });
    stage.addEventListener('touchend', onTouchEnd, { passive: true });
    stage.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      stage.removeEventListener('touchstart', onTouchStart);
      stage.removeEventListener('touchmove', onTouchMove);
      stage.removeEventListener('touchend', onTouchEnd);
      stage.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [visualZoom]);

  const changeZoom = (amount) => commitZoom(zoomRef.current + amount);
  const resetZoom = () => {
    if (zoomCommitTimerRef.current) clearTimeout(zoomCommitTimerRef.current);
    zoomRef.current = 1.2;
    setVisualZoom(1.2);
    setZoom(1.2);
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
      containerRef.current.scrollLeft = 0;
    }
  };

  const scaleRatio = zoom > 0 ? visualZoom / zoom : 1;
  const wrapperStyle = {
    width: pageLayout.width ? pageLayout.width * scaleRatio : undefined,
    height: pageLayout.height ? pageLayout.height * scaleRatio : undefined
  };

  return (
    <div className="academic-pdf-viewer">
      <div className="academic-pdf-viewer__toolbar" aria-label="Controles del PDF">
        <div className="academic-pdf-viewer__zoom">
          <button type="button" className="btn btn-outline btn-sm-like" onClick={() => changeZoom(-0.2)} disabled={loading || visualZoom <= 0.6} aria-label="Alejar">−</button>
          <span>{Math.round(visualZoom * 100)}%</span>
          <button type="button" className="btn btn-outline btn-sm-like" onClick={() => changeZoom(0.2)} disabled={loading || visualZoom >= 4} aria-label="Acercar">+</button>
          <button type="button" className="btn btn-outline btn-sm-like" onClick={resetZoom} disabled={loading || Math.abs(visualZoom - 1.2) < 0.01}>Ajustar</button>
        </div>
        {documentData && (
          <div className="academic-pdf-viewer__pages">
            <button type="button" className="btn btn-outline btn-sm-like" onClick={() => { setPageNumber((page) => Math.max(1, page - 1)); if (containerRef.current) { containerRef.current.scrollTop = 0; containerRef.current.scrollLeft = 0; } }} disabled={pageNumber <= 1}>Anterior</button>
            <span>Página {pageNumber} de {documentData.numPages}</span>
            <button type="button" className="btn btn-outline btn-sm-like" onClick={() => { setPageNumber((page) => Math.min(documentData.numPages, page + 1)); if (containerRef.current) { containerRef.current.scrollTop = 0; containerRef.current.scrollLeft = 0; } }} disabled={pageNumber >= documentData.numPages}>Siguiente</button>
          </div>
        )}
      </div>
      <div className="academic-pdf-viewer__stage" ref={containerRef}>
        {(loading || rendering) && <span className="academic-pdf-viewer__status">{loading ? 'Cargando documento…' : 'Mejorando nitidez…'}</span>}
        {error ? <p className="academic-pdf-viewer__error">{error} Comprueba que el archivo permita acceso desde el sitio.</p> : (
          <div className="academic-pdf-viewer__canvas-wrap" style={wrapperStyle}>
            <canvas
              ref={canvasRef}
              aria-label={'Página ' + pageNumber + ' de ' + title}
              style={{ transform: 'scale(' + scaleRatio + ')', transformOrigin: 'top left' }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
import Assessments from '../components/Assessments.jsx';

export default function CourseDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [modules, setModules] = useState([]);
  const [status, setStatus] = useState({ type: null, message: '' });
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState(null);
  const [completedContentIds, setCompletedContentIds] = useState([]);
  const [completedModuleIds, setCompletedModuleIds] = useState([]);
  const [isSavingContentId, setIsSavingContentId] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isSavingLibrary, setIsSavingLibrary] = useState(false);
  const [pdfToView, setPdfToView] = useState(null);

  useEffect(() => {
    setCourse(null);
    api.getCourse(slug).then((data) => setCourse(data.course)).catch(() => setCourse(false));
    api.getCourseMaterials(slug).then((data) => setMaterials(data.materials)).catch(() => setMaterials([]));
    api.getCourseStructure(slug).then((data) => setModules(data.modules || [])).catch(() => setModules([]));
  }, [slug]);

  useEffect(() => {
    setIsFavorite(false);
    setIsSaved(false);
    setIsEnrolled(false);
    setEnrollmentId(null);
    setCompletedContentIds([]);
    setCompletedModuleIds([]);
    if (user === null || !course || course === false) return;
    api.getStudentLibrary().then((data) => {
      const item = data.items.find((entry) => entry.course_id === course.id);
      setIsFavorite(Boolean(item?.is_favorite));
      setIsSaved(Boolean(item?.is_saved));
    }).catch(() => {});
    api.getMyEnrollments().then((data) => {
      const enrollment = data.enrollments.find((entry) => entry.course.id === course.id);
      setIsEnrolled(Boolean(enrollment));
      setEnrollmentId(enrollment?.enrollmentId ?? null);
      if (enrollment) {
        api.getCourseProgress(course.id)
          .then((progress) => {
            setCompletedContentIds(progress.completedContentIds || []);
            setCompletedModuleIds(progress.completedModuleIds || []);
          })
          .catch(() => {});
      }
    }).catch(() => { setIsEnrolled(false); setEnrollmentId(null); });
  }, [user, course]);

  async function updateLibrary(patch) {
    if (user === null) {
      navigate('/biblioteca');
      return;
    }
    setIsSavingLibrary(true);
    setStatus({ type: null, message: '' });
    try {
      const data = await api.updateStudentLibrary(course.id, patch);
      setIsFavorite(data.item.is_favorite);
      setIsSaved(data.item.is_saved);
      setStatus({ type: 'success', message: 'Tu espacio personal se actualizó correctamente.' });
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setIsSavingLibrary(false);
    }
  }

  async function handleEnroll() {
    if (user === null) {
      navigate('/ingresar', { state: { from: '/cursos/' + slug } });
      return;
    }

    setIsEnrolling(true);
    setStatus({ type: null, message: '' });

    try {
      const enrollment = await api.enroll(course.id);
      setIsEnrolled(true);
      setEnrollmentId(enrollment.enrollmentId);
      setCompletedContentIds([]);
      setCompletedModuleIds([]);
      setStatus({ type: 'success', message: 'Inscripción realizada. Ya puedes registrar tu avance en cada lección.' });
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setIsEnrolling(false);
    }
  }

  async function handleToggleContent(contentId, completed) {
    if (!enrollmentId) return;
    setIsSavingContentId(contentId);
    setStatus({ type: null, message: '' });
    try {
      const data = await api.updateContentProgress(enrollmentId, contentId, completed);
      setCompletedContentIds(data.completedContentIds || []);
      setCompletedModuleIds(data.completedModuleIds || []);
      setStatus({ type: 'success', message: 'Tu progreso se actualizó correctamente.' });
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setIsSavingContentId(null);
    }
  }

  function openContentResource(content, resourceId) {
    const resources = getOrderedContentItems(content)
      .filter((entry) => entry.kind === 'resource' && ['pdf', 'image'].includes(entry.resource.resource_type));
    const items = resources.map((entry) => ({
      url: entry.resource.external_url,
      title: entry.resource.title,
      type: entry.resource.resource_type
    }));
    const index = resources.findIndex((entry) => entry.resource.id === resourceId);
    if (items.length && index >= 0) setPdfToView({ items, index });
  }

  function openExtraMaterial(materialId) {
    const items = materials
      .filter((material) => material.type === 'file' && material.file_path)
      .map((material) => ({
        url: material.file_path,
        title: material.title,
        type: getExtraMaterialViewerType(material)
      }));
    const selected = materials.filter((material) => material.type === 'file' && material.file_path);
    const index = selected.findIndex((material) => material.id === materialId);
    if (items.length && index >= 0) setPdfToView({ items, index });
  }

  function moveViewerResource(direction) {
    setPdfToView((current) => {
      if (!current) return current;
      const index = current.index + direction;
      if (index < 0 || index >= current.items.length) return current;
      return { ...current, index };
    });
  }

  if (course === null) {
    return <div className="container page-section"><p className="loading-dots">cargando curso...</p></div>;
  }

  if (course === false) {
    return (
      <div className="container page-section">
        <div className="empty-state">
          <div className="empty-state__title">Curso no encontrado</div>
          <Link to="/cursos" className="btn btn-outline" style={{ marginTop: 'var(--sp-3)' }}>Volver al catálogo</Link>
        </div>
      </div>
    );
  }

  const moduleStats = modules.map((module) => {
    const contentIds = module.units.flatMap((unit) => unit.contents.map((content) => Number(content.id)));
    const completedLessons = contentIds.filter((contentId) => completedContentIds.includes(contentId)).length;
    return {
      id: Number(module.id),
      totalLessons: contentIds.length,
      completedLessons
    };
  });
  const eligibleModules = moduleStats.filter((module) => module.totalLessons > 0);
  const totalModules = eligibleModules.length;
  const completedModules = eligibleModules.filter((module) => module.completedLessons === module.totalLessons).length;
  const completionPercentage = totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0;

  return (
    <section className="page-section">
      <div className="container">
        <div className="course-detail__head">
          <div>
            <span className="eyebrow">{course.category}</span>
            <h1 className="course-detail__title">{course.title}</h1>
            <div className="course-detail__meta">
              <span className="tag">{course.level}</span>
              {course.duration_hours != null && <span className="tag">{course.duration_hours} horas</span>}
              <span className="tag">{course.syllabus.length} módulos</span>
            </div>
          </div>
        </div>

        <div className="course-detail__grid">
          <div>
            <p className="section-desc" style={{ maxWidth: 'none', marginBottom: 'var(--sp-4)' }}>{course.description}</p>

            <h2 className="section-title" style={{ fontSize: '1.4rem' }}>Contenido del curso</h2>
            {isEnrolled && totalModules > 0 && (
              <div className="course-progress-summary">
                <div className="progress-label"><span>Tu progreso por módulos</span><strong>{completionPercentage}%</strong></div>
                <div className="progress-track" role="progressbar" aria-valuenow={completionPercentage} aria-valuemin="0" aria-valuemax="100" aria-label="Progreso del curso">
                  <div className="progress-fill" style={{ width: completionPercentage + '%' }}></div>
                </div>
                <p>{completedModules} de {totalModules} módulos completados</p>
              </div>
            )}
            <Assessments key={course.id+'-'+user?.id} courseId={course.id} modules={modules} user={user} completedIds={completedContentIds}/>
            {modules.length > 0 ? (
              <div className="academic-view">
                {modules.map((module, moduleIndex) => (
                  <details className="academic-view__module" key={module.id}>
                    <summary>
                      <span className="academic-view__number">Módulo {String(moduleIndex + 1).padStart(2, '0')}</span>
                      <strong>{module.title}</strong>
                      <span>
                        {moduleStats[moduleIndex].totalLessons > 0
                          ? 'Lecciones completadas: ' + moduleStats[moduleIndex].completedLessons + ' de ' + moduleStats[moduleIndex].totalLessons
                          : 'Contenidos en preparación'}
                      </span>
                    </summary>
                    {module.description && <p className="academic-view__description">{module.description}</p>}
                    {moduleStats[moduleIndex].totalLessons === 0 ? (
                      <p className="academic-view__empty">Tus contenidos se están preparando.</p>
                    ) : (
                      <div className="academic-view__units">
                        {module.units.map((unit, unitIndex) => (
                          <details className="academic-view__unit" key={unit.id}>
                            <summary>
                              <span>{moduleIndex + 1}.{unitIndex + 1}</span>
                              <strong>{unit.title}</strong>
                            </summary>
                            {unit.description && <p className="academic-view__description">{unit.description}</p>}
                            {unit.contents.length === 0 ? (
                              <p className="academic-view__empty">El contenido de esta unidad se está preparando.</p>
                            ) : (
                              <div className="academic-view__contents">
                                {unit.contents.map((content) => (
                                  <article className="academic-view__content" key={content.id}>
                                    {content.title && <h4>{content.title}</h4>}
                                    {content.summary && <p>{content.summary}</p>}
                                    <div className="academic-view__mixed-content">
                                      {getOrderedContentItems(content).map((item) => item.kind === 'block' ? (
                                        item.block.type === 'heading' ? <h5 key={'block-' + item.index}>{item.block.content}</h5> :
                                        item.block.type === 'code' ? <pre key={'block-' + item.index}><code>{item.block.content}</code></pre> :
                                        <p key={'block-' + item.index}>{item.block.content}</p>
                                      ) : (
                                        <div className="academic-view__resource" key={'resource-' + item.resource.id}>
                                          <span className="tag">{item.resource.resource_type.toUpperCase()}</span>
                                          {item.resource.resource_type === 'pdf' || item.resource.resource_type === 'image' ? (
                                            <button type="button" className="academic-resource-link academic-resource-link--button" onClick={() => openContentResource(content, item.resource.id)}>{item.resource.title} · Ver {item.resource.resource_type === 'pdf' ? 'PDF' : 'imagen'}</button>
                                          ) : (
                                            <ResourceViewer resource={item.resource} />
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                    {isEnrolled && (
                                      <button
                                        type="button"
                                        className="btn btn-outline btn-sm-like academic-content-completion"
                                        aria-pressed={completedContentIds.includes(Number(content.id))}
                                        disabled={isSavingContentId === content.id}
                                        onClick={() => handleToggleContent(content.id, !completedContentIds.includes(Number(content.id)))}
                                      >
                                        {isSavingContentId === content.id ? 'Guardando...' : completedContentIds.includes(Number(content.id)) ? 'Marcar como pendiente' : 'Marcar como completada'}
                                      </button>
                                    )}
                                  </article>
                                ))}
                              </div>
                            )}
                          </details>
                        ))}
                      </div>
                    )}
                  </details>
                ))}
              </div>
            ) : (
              <div className="syllabus-list">
                {course.syllabus.map((topic, index) => (
                  <div className="syllabus-item" key={index}>
                    <span className="syllabus-item__index">{String(index + 1).padStart(2, '0')}</span>
                    <span>{topic}</span>
                  </div>
                ))}
              </div>
            )}

            {materials.length > 0 && (
              <>
                <h2 className="section-title" style={{ fontSize: '1.4rem', marginTop: 'var(--sp-5)' }}>Materiales extra</h2>
                <div className="materials-list">
                  {materials.map((material) => (
                    <div className="material-item" key={material.id}>
                      <span className={'tag tag--' + (material.type === 'file' ? 'amber' : 'brand')}>
                        {material.type === 'file' ? 'PDF / imagen' : material.type === 'link' ? 'Enlace' : 'Lectura'}
                      </span>
                      <div className="material-item__body">
                        <h4>{material.title}</h4>
                        {material.type === 'text' && <p>{material.body}</p>}
                        {material.type === 'file' && (
                          <button
                            type="button"
                            className="academic-resource-link academic-resource-link--button"
                            onClick={() => openExtraMaterial(material.id)}
                          >
                            Ver {getExtraMaterialViewerType(material) === 'pdf' ? 'PDF' : 'imagen'}: {material.file_name}
                          </button>
                        )}
                        {material.type === 'link' && (
                          <a className="academic-resource-link" href={material.url} target="_blank" rel="noopener noreferrer">{material.url}</a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <aside className="enroll-card">
            <div className="enroll-card__row">
              <span className="enroll-card__label">Nivel</span>
              <span className="enroll-card__value">{course.level}</span>
            </div>
            {course.duration_hours != null && (
              <div className="enroll-card__row">
                <span className="enroll-card__label">Duración</span>
                <span className="enroll-card__value">{course.duration_hours} horas</span>
              </div>
            )}
            <div className="enroll-card__row">
              <span className="enroll-card__label">Categoría</span>
              <span className="enroll-card__value">{course.category}</span>
            </div>

            <div className="course-library-actions" aria-label="Guardar este curso en tu biblioteca">
              <button type="button" className={'course-library-action' + (isFavorite ? ' is-active' : '')} aria-pressed={isFavorite} aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'} disabled={isSavingLibrary} onClick={() => updateLibrary({ isFavorite: !isFavorite })}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 4.1-8.8 10.1-8.8 10.1S3.2 12.8 3.2 8.7A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.6Z"/></svg>
                <span>{isFavorite ? 'En favoritos' : 'Favorito'}</span>
              </button>
              <button type="button" className={'course-library-action' + (isSaved ? ' is-active' : '')} aria-pressed={isSaved} aria-label={isSaved ? 'Quitar de guardados' : 'Guardar curso'} disabled={isSavingLibrary} onClick={() => updateLibrary({ isSaved: !isSaved })}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-3.8-6 3.8v-17Z"/></svg>
                <span>{isSaved ? 'Guardado' : 'Guardar'}</span>
              </button>
            </div>
            {status.type === 'success' && <p className="form-success" style={{ marginTop: 'var(--sp-3)' }}>{status.message}</p>}
            {status.type === 'error' && <p className="form-error" style={{ marginTop: 'var(--sp-3)' }}>{status.message}</p>}

            <button
              type="button"
              className="btn btn-primary btn-block"
              style={{ marginTop: 'var(--sp-3)' }}
              onClick={handleEnroll}
              disabled={isEnrolling || isEnrolled}
            >
              {user === null ? 'Inicia sesión para inscribirte' : isEnrolled ? 'Ya estás inscrito' : isEnrolling ? 'Inscribiendo...' : 'Inscribirme'}
            </button>
          </aside>
        </div>
      </div>
      {pdfToView && (() => {
        const activeResource = pdfToView.items[pdfToView.index];
        const isPdf = activeResource?.type === 'pdf';
        return (
          <div className="academic-pdf-modal" role="presentation" onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPdfToView(null);
          }}>
            <section className="academic-pdf-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="academic-pdf-title">
              <header className="academic-pdf-modal__header">
                <h2 id="academic-pdf-title">{activeResource.title}</h2>
                <div className="academic-pdf-modal__actions">
                  <a className="btn btn-outline btn-sm-like" href={activeResource.url} target="_blank" rel="noopener noreferrer">Abrir aparte</a>
                  <button type="button" className="btn btn-primary btn-sm-like" onClick={() => setPdfToView(null)}>Cerrar</button>
                </div>
              </header>
              {isPdf ? (
                <PdfJsDocumentViewer key={activeResource.url} url={activeResource.url} title={activeResource.title} />
              ) : (
                <img className="academic-pdf-modal__image" src={activeResource.url} alt={activeResource.title} loading="lazy" decoding="async" />
              )}
              <footer className="academic-pdf-modal__navigation" aria-label="Navegación del material">
                <div className="academic-pdf-modal__resource-navigation">
                  <button type="button" className="btn btn-outline btn-sm-like" onClick={() => moveViewerResource(-1)} disabled={pdfToView.index === 0}>Material anterior</button>
                  <span>{pdfToView.index + 1} de {pdfToView.items.length}</span>
                  <button type="button" className="btn btn-outline btn-sm-like" onClick={() => moveViewerResource(1)} disabled={pdfToView.index === pdfToView.items.length - 1}>Material siguiente</button>
                </div>
                
              </footer>
            </section>
          </div>
        );
      })()}
    </section>
  );
}

// ============================================================
// AdminAcademicStructure.jsx — editor inicial de la estructura
// Curso → Módulos → Unidades → Contenidos → Recursos.
// ============================================================

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import '../../styles/academic.css';

export default function AdminAcademicStructure() {
  const { id } = useParams();
  const { user } = useAuth();
  const isCoordinator = user?.role === 'coordinator';
  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [inlineForm, setInlineForm] = useState(null);
  const [formValues, setFormValues] = useState({ title: '', description: '', body: '', externalUrl: '' });
  const [editingItem, setEditingItem] = useState(null);
  const [editValues, setEditValues] = useState({ title: '', description: '' });
  const [pendingDelete, setPendingDelete] = useState(null);

  async function loadStructure() {
    setError('');
    const coursesData = isCoordinator ? await api.getCoordinatorCourses() : await api.adminGetCourses();
    const selected = coursesData.courses.find((item) => String(item.id) === id);
    if (!selected) throw new Error('Curso no encontrado.');
    setCourse(selected);

    const moduleData = await api.manageGetModules(id);
    const nested = await Promise.all(moduleData.modules.map(async (module) => {
      const unitData = await api.manageGetUnits(module.id);
      const units = await Promise.all(unitData.units.map(async (unit) => {
        const contentData = await api.manageGetContents(unit.id);
        const contents = await Promise.all(contentData.contents.map(async (content) => {
          const resourceData = await api.manageGetResources(content.id);
          return { ...content, resources: resourceData.resources };
        }));
        return { ...unit, contents };
      }));
      return { ...module, units };
    }));
    setModules(nested);
  }

  useEffect(() => {
    loadStructure().catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [id, isCoordinator]);

  async function runAction(action) {
    setWorking(true);
    setError('');
    try {
      await action();
      try {
        await loadStructure();
      } catch (refreshError) {
        setError('El cambio se guardó, pero no se pudo actualizar la vista: ' + refreshError.message);
      }
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setWorking(false);
    }
  }

  function openEditModal(type, item) {
    setEditingItem({ type, item });
    setEditValues({ title: item.title || '', description: item.description || '' });
    setError('');
  }

  function closeEditModal() {
    if (working) return;
    setEditingItem(null);
    setEditValues({ title: '', description: '' });
  }

  async function submitEdit(event) {
    event.preventDefault();
    const title = editValues.title.trim();
    if (!title || !editingItem) return;

    const current = editingItem;
    setWorking(true);
    setError('');
    try {
      if (current.type === 'module') {
        await api.manageUpdateModule(current.item.id, { title, description: editValues.description.trim() });
      } else {
        await api.manageUpdateUnit(current.item.id, { title, description: editValues.description.trim() });
      }
      await loadStructure();
      setEditingItem(null);
      setEditValues({ title: '', description: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking(false);
    }
  }

  async function editModule(module) {
    openEditModal('module', module);
  }

  function editUnit(unit) {
    openEditModal('unit', unit);
  }

  function openInlineForm(type, parent) {
    setInlineForm({ type, parent });
    setFormValues({ title: '', description: '', body: '', externalUrl: '' });
  }

  function closeInlineForm() {
    setInlineForm(null);
    setPendingFile(null);
    setFormValues({ title: '', description: '', body: '', externalUrl: '' });
  }

  async function submitInlineForm(event) {
    event.preventDefault();
    const title = formValues.title.trim();
    if (!inlineForm) return;
    if (['module', 'unit', 'content', 'resource', 'editContent'].includes(inlineForm.type) && !title) return;

    const current = inlineForm;
    const values = { ...formValues };
    const saved = await runAction(async () => {
      if (current.type === 'module') {
        await api.manageCreateModule(id, { title, description: values.description.trim(), position: modules.length });
      } else if (current.type === 'unit') {
        await api.manageCreateUnit(current.parent.id, { title, description: values.description.trim(), position: current.parent.units.length });
      } else if (current.type === 'content') {
        const body = values.body.trim();
        const blocks = body ? [{ type: 'text', content: body }] : [];
        await api.manageCreateContent(current.parent.id, {
          title, summary: values.description.trim(), contentType: 'lesson', blocks,
          position: current.parent.contents.length
        });
      } else if (current.type === 'editContent') {
        const existingBlocks = Array.isArray(current.parent.blocks) ? [...current.parent.blocks] : [];
        const textIndex = existingBlocks.findIndex((block) => block.type === 'text');
        const body = values.body.trim();
        if (textIndex >= 0) {
          if (body) existingBlocks[textIndex] = { ...existingBlocks[textIndex], content: body };
          else existingBlocks.splice(textIndex, 1);
        } else if (body) {
          existingBlocks.push({ type: 'text', content: body });
        }
        await api.manageUpdateContent(current.parent.id, {
          title, summary: values.description.trim(), blocks: existingBlocks
        });
      } else if (current.type === 'text') {
        const body = values.body.trim();
        if (!body) throw new Error('Escribe el texto que deseas agregar.');
        const existingBlocks = Array.isArray(current.parent.blocks) ? current.parent.blocks : [];
        await api.manageUpdateContent(current.parent.id, {
          blocks: [...existingBlocks, { type: 'text', content: body }]
        });
      } else if (current.type === 'resource') {
        if (!values.externalUrl.trim()) throw new Error('La URL del recurso es obligatoria.');
        const data = new FormData();
        data.append('title', title);
        data.append('resourceType', 'link');
        data.append('externalUrl', values.externalUrl.trim());
        await api.manageCreateResource(current.parent.id, data);
      }
    });
    if (saved) closeInlineForm();
  }

  function editContent(content) {
    openInlineForm('editContent', content);
    const firstText = (content.blocks || []).find((block) => block.type === 'text')?.content || '';
    setFormValues({
      title: content.title || '',
      description: content.summary || '',
      body: firstText,
      externalUrl: ''
    });
  }

  function addText(content) {
    openInlineForm('text', content);
  }

  function addLink(content) {
    openInlineForm('resource', content);
  }

  function addFile(content, file) {
    if (!file) return;
    setPendingFile({ content, file });
    setError('');
  }

  async function savePendingFile() {
    if (!pendingFile) return;
    const current = pendingFile;
    const data = new FormData();
    data.append('title', current.file.name);
    data.append('resourceType', current.file.type === 'application/pdf' ? 'pdf' : 'image');
    data.append('file', current.file);
    setWorking(true);
    setError('');
    try {
      await api.manageCreateResource(current.content.id, data);
      setPendingFile(null);
      await loadStructure();
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking(false);
    }
  }

  async function removeItem(label, action) {
    setPendingDelete({ label, action });
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const current = pendingDelete;
    const deleted = await runAction(current.action);
    if (deleted) setPendingDelete(null);
  }

  if (loading) {
    return <div className="container page-section"><p className="loading-dots">cargando estructura académica...</p></div>;
  }

  return (
    <section className="page-section">
      <div className="container academic-admin">
        <span className="eyebrow">{isCoordinator ? "Panel coordinación" : "Panel admin"} · Estructura académica</span>
        <h1 className="section-title">{course?.title || 'Estructura del curso'}</h1>
        <p className="section-desc">Organiza el curso en módulos, unidades, contenidos y recursos. Esta estructura no crea bloqueos para los estudiantes.</p>
        <div className="academic-admin__toolbar">
          <Link to={isCoordinator ? "/coordinacion" : "/admin"} className="btn btn-outline">← Volver a cursos</Link>
          <button type="button" className="btn btn-primary" onClick={() => openInlineForm('module', { id })} disabled={working}>+ Añadir módulo</button>
        </div>
        {pendingDelete && (
          <div className="academic-confirm-modal" role="presentation" onMouseDown={(event) => {
            if (event.target === event.currentTarget && !working) setPendingDelete(null);
          }}>
            <div className="academic-confirm-modal__dialog" role="alertdialog" aria-modal="true" aria-labelledby="academic-confirm-title">
              <h2 id="academic-confirm-title">Confirmar eliminación</h2>
              <p>¿Deseas eliminar {pendingDelete.label}? Esta acción también elimina sus elementos dependientes y no se puede deshacer.</p>
              <div className="academic-confirm-modal__actions">
                <button type="button" className="btn btn-outline" onClick={() => setPendingDelete(null)} disabled={working}>Cancelar</button>
                <button type="button" className="btn btn-primary btn-danger" onClick={confirmDelete} disabled={working}>{working ? 'Eliminando...' : 'Aceptar'}</button>
              </div>
            </div>
          </div>
        )}
        {editingItem && (
          <div className="academic-edit-modal" role="presentation" onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEditModal();
          }}>
            <form className="academic-edit-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="academic-edit-title" onSubmit={submitEdit}>
              <div className="academic-edit-modal__header">
                <div>
                  <span className="academic-node__eyebrow">Estructura académica</span>
                  <h2 id="academic-edit-title">Editar {editingItem.type === 'module' ? 'módulo' : 'unidad'}</h2>
                </div>
                <button type="button" className="academic-edit-modal__close" onClick={closeEditModal} disabled={working} aria-label="Cerrar">×</button>
              </div>
              {error && <p className="form-error" role="alert">{error}</p>}
              <label>
                Nombre
                <input autoFocus value={editValues.title} onChange={(event) => setEditValues((v) => ({ ...v, title: event.target.value }))} placeholder={editingItem.type === 'module' ? 'Nombre del módulo' : 'Nombre de la unidad'} required maxLength={160} />
              </label>
              <label>
                {editingItem.type === 'module' ? 'Contenido del módulo (opcional)' : 'Contenido de la unidad (opcional)'}
                <textarea value={editValues.description} onChange={(event) => setEditValues((v) => ({ ...v, description: event.target.value }))} rows="6" placeholder="Añade una explicación o contenido de texto para el estudiante" />
              </label>
              <div className="academic-edit-modal__actions">
                <button type="button" className="btn btn-outline" onClick={closeEditModal} disabled={working}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={working || !editValues.title.trim()}>{working ? 'Guardando...' : 'Guardar cambios'}</button>
              </div>
            </form>
          </div>
        )}
        {inlineForm?.type === 'module' && (
          <form className="academic-inline-form" onSubmit={submitInlineForm}>
            <h3>Nuevo módulo</h3>
            <label>
              Nombre del módulo
              <input autoFocus value={formValues.title} onChange={(event) => setFormValues((v) => ({ ...v, title: event.target.value }))} placeholder="Ej. Introducción" required />
            </label>
            <label>
              Contenido del módulo (opcional)
              <textarea value={formValues.description} onChange={(event) => setFormValues((v) => ({ ...v, description: event.target.value }))} rows="5" placeholder="Escribe aquí una explicación o contenido de texto" />
            </label>
            <div className="academic-node__actions">
              <button type="button" className="btn btn-outline btn-sm-like" onClick={closeInlineForm} disabled={working}>Cancelar</button>
              <button type="submit" className="btn btn-primary btn-sm-like" disabled={working || !formValues.title.trim()}>{working ? 'Guardando...' : 'Crear módulo'}</button>
            </div>
          </form>
        )}
        {error && <p className="form-error">{error}</p>}
        {modules.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Este curso todavía no tiene módulos</div>
            <p>Si tenía un temario anterior, sus elementos aparecerán aquí como módulos después de aplicar la migración académica.</p>
          </div>
        ) : (
          <div className="academic-tree">
            {modules.map((module, moduleIndex) => (
              <article className="academic-node academic-node--module" key={module.id}>
                <div className="academic-node__head">
                  <div>
                    <span className="academic-node__eyebrow">Módulo {moduleIndex + 1}</span>
                    <h2>{module.title}</h2>
                    {module.description && <p>{module.description}</p>}
                  </div>
                  <div className="academic-node__actions">
                    <button type="button" className="btn btn-outline btn-sm-like" onClick={() => editModule(module)} disabled={working}>Editar</button>
                    <button type="button" className="btn btn-outline btn-sm-like btn-danger" onClick={() => removeItem('el módulo', () => api.manageDeleteModule(module.id))} disabled={working}>Eliminar</button>
                    <button type="button" className="btn btn-primary btn-sm-like" onClick={() => openInlineForm('unit', module)} disabled={working}>+ Unidad</button>
                  </div>
                </div>
                {inlineForm?.type === 'unit' && inlineForm.parent.id === module.id && (
                  <form className="academic-inline-form" onSubmit={submitInlineForm}>
                    <h3>Nueva unidad</h3>
                    <label>
                      Nombre de la unidad
                      <input autoFocus value={formValues.title} onChange={(event) => setFormValues((v) => ({ ...v, title: event.target.value }))} placeholder="Ej. Fundamentos" required />
                    </label>
                    <label>
                      Contenido de la unidad (opcional)
                      <textarea value={formValues.description} onChange={(event) => setFormValues((v) => ({ ...v, description: event.target.value }))} rows="5" placeholder="Escribe aquí una explicación o contenido de texto" />
                    </label>
                    <div className="academic-node__actions">
                      <button type="button" className="btn btn-outline btn-sm-like" onClick={closeInlineForm} disabled={working}>Cancelar</button>
                      <button type="submit" className="btn btn-primary btn-sm-like" disabled={working || !formValues.title.trim()}>{working ? 'Guardando...' : 'Crear unidad'}</button>
                    </div>
                  </form>
                )}
                {module.units.length === 0 ? <p className="academic-node__empty">Aún no hay unidades en este módulo.</p> : (
                  <div className="academic-units">
                    {module.units.map((unit, unitIndex) => (
                      <section className="academic-node academic-node--unit" key={unit.id}>
                        <div className="academic-node__head">
                          <div>
                            <span className="academic-node__eyebrow">Unidad {moduleIndex + 1}.{unitIndex + 1}</span>
                            <h3>{unit.title}</h3>
                            {unit.description && <p>{unit.description}</p>}
                          </div>
                          <div className="academic-node__actions">
                            <button type="button" className="btn btn-outline btn-sm-like" onClick={() => editUnit(unit)} disabled={working}>Editar</button>
                            <button type="button" className="btn btn-outline btn-sm-like btn-danger" onClick={() => removeItem('la unidad', () => api.manageDeleteUnit(unit.id))} disabled={working}>Eliminar</button>
                            <button type="button" className="btn btn-outline btn-sm-like" onClick={() => openInlineForm('content', unit)} disabled={working}>+ Contenido</button>
                          </div>
                        </div>
                        {inlineForm?.type === 'content' && inlineForm.parent.id === unit.id && (
                          <form className="academic-inline-form" onSubmit={submitInlineForm}>
                            <h4>Nuevo contenido</h4>
                            <label>
                              Nombre del contenido
                              <input autoFocus value={formValues.title} onChange={(event) => setFormValues((v) => ({ ...v, title: event.target.value }))} placeholder="Ej. Introducción al tema" required />
                            </label>
                            <label>
                              Descripción (opcional)
                              <textarea value={formValues.description} onChange={(event) => setFormValues((v) => ({ ...v, description: event.target.value }))} rows="2" placeholder="Resumen breve del contenido" />
                            </label>
                            <label>
                              Texto inicial (opcional)
                              <textarea value={formValues.body} onChange={(event) => setFormValues((v) => ({ ...v, body: event.target.value }))} rows="4" placeholder="Puedes desarrollar el contenido ahora o agregarlo después" />
                            </label>
                            <div className="academic-node__actions">
                              <button type="button" className="btn btn-outline btn-sm-like" onClick={closeInlineForm} disabled={working}>Cancelar</button>
                              <button type="submit" className="btn btn-primary btn-sm-like" disabled={working || !formValues.title.trim()}>{working ? 'Guardando...' : 'Crear contenido'}</button>
                            </div>
                          </form>
                        )}
                        {unit.contents.length === 0 ? <p className="academic-node__empty">Aún no hay contenidos en esta unidad.</p> : (
                          <div className="academic-contents">
                            {unit.contents.map((content, contentIndex) => (
                              <article className="academic-content" key={content.id}>
                                <div className="academic-content__head">
                                  <div>
                                    <span className="academic-node__eyebrow">Contenido {moduleIndex + 1}.{unitIndex + 1}.{contentIndex + 1}</span>
                                    <h4>{content.title}</h4>
                                    <span className="academic-content__meta">{content.content_type} · {(content.blocks || []).length} bloques · {content.resources.length} recursos</span>
                                  </div>
                                  <div className="academic-node__actions">
                                    <button type="button" className="btn btn-outline btn-sm-like" onClick={() => editContent(content)} disabled={working}>Editar</button>
                                    <button type="button" className="btn btn-outline btn-sm-like btn-danger" onClick={() => removeItem('el contenido', () => api.manageDeleteContent(content.id))} disabled={working}>Eliminar</button>
                                    <button type="button" className="btn btn-outline btn-sm-like" onClick={() => addText(content)} disabled={working}>+ Texto</button>
                                    <button type="button" className="btn btn-outline btn-sm-like" onClick={() => addLink(content)} disabled={working}>+ Enlace</button>
                                    <label className="btn btn-outline btn-sm-like academic-file-button">
                                      + PDF/imagen
                                      <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif" onChange={(event) => { addFile(content, event.target.files?.[0]); event.target.value = ''; }} disabled={working} />
                                    </label>
                                  </div>
                                </div>
                                {inlineForm?.type === 'editContent' && inlineForm.parent.id === content.id && (
                                  <form className="academic-inline-form" onSubmit={submitInlineForm}>
                                    <h4>Editar contenido</h4>
                                    <label>
                                      Título
                                      <input autoFocus value={formValues.title} onChange={(event) => setFormValues((v) => ({ ...v, title: event.target.value }))} required />
                                    </label>
                                    <label>
                                      Resumen (opcional)
                                      <textarea value={formValues.description} onChange={(event) => setFormValues((v) => ({ ...v, description: event.target.value }))} rows="2" />
                                    </label>
                                    <label>
                                      Texto principal (opcional)
                                      <textarea value={formValues.body} onChange={(event) => setFormValues((v) => ({ ...v, body: event.target.value }))} rows="5" />
                                    </label>
                                    <div className="academic-node__actions">
                                      <button type="button" className="btn btn-outline btn-sm-like" onClick={closeInlineForm} disabled={working}>Cancelar</button>
                                      <button type="submit" className="btn btn-primary btn-sm-like" disabled={working || !formValues.title.trim()}>{working ? 'Guardando...' : 'Guardar contenido'}</button>
                                    </div>
                                  </form>
                                )}
                                {inlineForm?.type === 'text' && inlineForm.parent.id === content.id && (
                                  <form className="academic-inline-form" onSubmit={submitInlineForm}>
                                    <h4>Añadir texto</h4>
                                    <label>
                                      Texto
                                      <textarea autoFocus value={formValues.body} onChange={(event) => setFormValues((v) => ({ ...v, body: event.target.value }))} rows="5" placeholder="Escribe el texto que verá el estudiante" required />
                                    </label>
                                    <div className="academic-node__actions">
                                      <button type="button" className="btn btn-outline btn-sm-like" onClick={closeInlineForm} disabled={working}>Cancelar</button>
                                      <button type="submit" className="btn btn-primary btn-sm-like" disabled={working || !formValues.body.trim()}>{working ? 'Guardando...' : 'Guardar texto'}</button>
                                    </div>
                                  </form>
                                )}
                                {pendingFile?.content.id === content.id && (
                                  <form className="academic-inline-form" onSubmit={(event) => { event.preventDefault(); savePendingFile(); }}>
                                    <h4>Confirmar archivo</h4>
                                    <p className="academic-node__empty">Archivo seleccionado: {pendingFile.file.name}</p>
                                    <div className="academic-node__actions">
                                      <button type="button" className="btn btn-outline btn-sm-like" onClick={() => setPendingFile(null)} disabled={working}>Cancelar</button>
                                      <button type="submit" className="btn btn-primary btn-sm-like" disabled={working}>{working ? 'Subiendo...' : 'Guardar material'}</button>
                                    </div>
                                  </form>
                                )}
                                {inlineForm?.type === 'resource' && inlineForm.parent.id === content.id && (
                                  <form className="academic-inline-form" onSubmit={submitInlineForm}>
                                    <h4>Añadir enlace al contenido</h4>
                                    <p className="academic-node__empty">Agrega un recurso externo para que el estudiante pueda consultarlo desde esta lección.</p>
                                    <label>
                                      Nombre del recurso
                                      <input autoFocus value={formValues.title} onChange={(event) => setFormValues((v) => ({ ...v, title: event.target.value }))} placeholder="Ej. Documentación oficial" required />
                                    </label>
                                    <label>
                                      URL del recurso
                                      <input type="url" value={formValues.externalUrl} onChange={(event) => setFormValues((v) => ({ ...v, externalUrl: event.target.value }))} placeholder="https://..." required />
                                    </label>
                                    <div className="academic-node__actions">
                                      <button type="button" className="btn btn-outline btn-sm-like" onClick={closeInlineForm} disabled={working}>Cancelar</button>
                                      <button type="submit" className="btn btn-primary btn-sm-like" disabled={working || !formValues.title.trim() || !formValues.externalUrl.trim()}>{working ? 'Guardando...' : 'Añadir enlace'}</button>
                                    </div>
                                  </form>
                                )}
                                {(content.blocks || []).map((block, index) => (
                                  <p className="academic-content__preview" key={index}>{block.content}</p>
                                ))}
                                {content.resources.length > 0 && (
                                  <ul className="academic-resource-list">
                                    {content.resources.map((resource) => (
                                      <li key={resource.id}>
                                        <a className="academic-resource-link" href={resource.external_url} target="_blank" rel="noopener noreferrer">
                                          {resource.resource_type.toUpperCase()} · {resource.title}
                                        </a>
                                        <button type="button" className="academic-resource-list__delete" onClick={() => removeItem('el recurso', () => api.manageDeleteResource(resource.id))} disabled={working}>Eliminar</button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </article>
                            ))}
                          </div>
                        )}
                      </section>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

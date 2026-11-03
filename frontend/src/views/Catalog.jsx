import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner, Field } from '../components.jsx';

async function uploadImage(file) {
  const dataBase64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Could not read that image'));
    reader.readAsDataURL(file);
  });
  return api('/api/catalog/media', {
    method: 'POST',
    body: { fileName: file.name, contentType: file.type, dataBase64 },
  });
}

export function Catalog() {
  const [data, setData] = useState({ courses: [], blocks: [] });
  const [course, setCourse] = useState(null);
  const [block, setBlock] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setData(await api('/api/catalog'));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function createCourse() {
    setError('');
    const created = await api('/api/catalog/courses', {
      method: 'POST',
      body: { title: 'New course', summary: 'Describe what the learner will practice.', priceInr: 0, categorySlug: 'generative-ai' },
    });
    const fresh = await api('/api/catalog');
    setData(fresh);
    setCourse(fresh.courses.find((item) => item.id === created.id) || null);
  }

  async function saveCourse(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      await api(`/api/catalog/courses/${course.id}`, { method: 'PATCH', body: course });
      setNotice('Course saved. The home page reads this from PostgreSQL.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function replaceArt(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const media = await uploadImage(file);
      const next = { ...course, artworkMediaId: media.id };
      setCourse(next);
      await api(`/api/catalog/courses/${course.id}`, { method: 'PATCH', body: next });
      setNotice('Course picture updated.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveLesson(lesson) {
    setError('');
    try {
      await api(`/api/catalog/lessons/${lesson.id}`, { method: 'PATCH', body: lesson });
      setNotice('Lesson saved.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addLesson() {
    setError('');
    try {
      await api(`/api/catalog/courses/${course.id}/lessons`, {
        method: 'POST',
        body: { title: 'New lesson', body: 'Add the lesson text here.' },
      });
      const fresh = await api('/api/catalog');
      setData(fresh);
      setCourse(fresh.courses.find((item) => item.id === course.id) || course);
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveBlock(event) {
    event.preventDefault();
    setError('');
    try {
      await api(`/api/catalog/blocks/${block.id}`, { method: 'PATCH', body: block });
      setNotice('Home page text saved.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function replaceBlockImage(event) {
    const file = event.target.files?.[0];
    if (!file || !block) return;
    try {
      const media = await uploadImage(file);
      const next = { ...block, mediaId: media.id };
      setBlock(next);
      await api(`/api/catalog/blocks/${block.id}`, { method: 'PATCH', body: next });
      setNotice('Picture saved.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Courses</h1>
          <p className="lede">Home page copy, course lessons, and pictures are stored in PostgreSQL and served by the API.</p>
        </div>
        <button type="button" className="primary" onClick={() => createCourse().catch((err) => setError(err.message))}>Add</button>
      </div>
      <Banner message={error} />
      {notice && <p className="lede">{notice}</p>}
      <div className="split">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Course</th><th>Price</th><th>On home</th><th>Edit</th></tr></thead>
            <tbody>
              {data.courses.map((row) => (
                <tr key={row.id} className="clickable" onClick={() => setCourse(row)}>
                  <td>{row.title}<div className="muted">{row.slug}</div></td>
                  <td>₹ {row.priceInr}</td>
                  <td>{row.popular ? 'Popular' : 'Catalog'}</td>
                  <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setCourse(row); }}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Home content</th><th>Section</th><th>Edit</th></tr></thead>
            <tbody>
              {data.blocks.map((row) => (
                <tr key={row.id} className="clickable" onClick={() => setBlock(row)}>
                  <td>{row.title || row.body || 'Untitled'}</td>
                  <td>{row.section}</td>
                  <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setBlock(row); }}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {course && (
        <form className="panel" style={{ marginTop: 16 }} onSubmit={saveCourse}>
          <h2>{course.title}</h2>
          <div className="form-grid">
            <Field label="Title"><input value={course.title} onChange={(event) => setCourse({ ...course, title: event.target.value })} /></Field>
            <Field label="Slug"><input value={course.slug} onChange={(event) => setCourse({ ...course, slug: event.target.value })} /></Field>
            <Field label="Summary"><textarea value={course.summary} onChange={(event) => setCourse({ ...course, summary: event.target.value })} /></Field>
            <Field label="Price (INR)"><input value={course.priceInr} onChange={(event) => setCourse({ ...course, priceInr: event.target.value })} /></Field>
            <Field label="Learners"><input value={course.learnerLabel || ''} onChange={(event) => setCourse({ ...course, learnerLabel: event.target.value })} /></Field>
            <Field label="Weeks"><input value={course.durationWeeks || ''} onChange={(event) => setCourse({ ...course, durationWeeks: event.target.value })} /></Field>
            <Field label="Hours"><input value={course.studyHours || ''} onChange={(event) => setCourse({ ...course, studyHours: event.target.value })} /></Field>
            <Field label="Category slug"><input value={course.categorySlug || ''} onChange={(event) => setCourse({ ...course, categorySlug: event.target.value })} /></Field>
            <label className="check"><input type="checkbox" checked={Boolean(course.popular)} onChange={(event) => setCourse({ ...course, popular: event.target.checked })} /> Show on the home page</label>
          </div>
          <Field label="Replace course picture">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={replaceArt} />
          </Field>
          {course.artworkMediaId && <img className="desk-art" alt="" src={`/api/portal/media/${course.artworkMediaId}`} />}
          <div className="actions"><button className="primary" type="submit">Save course</button></div>
          <h3 style={{ marginTop: 18 }}>Lessons</h3>
          {(course.lessons || []).map((lesson) => (
            <div key={lesson.id} className="panel" style={{ marginTop: 8 }}>
              <Field label="Lesson title"><input value={lesson.title} onChange={(event) => {
                const lessons = course.lessons.map((item) => item.id === lesson.id ? { ...item, title: event.target.value } : item);
                setCourse({ ...course, lessons });
              }} /></Field>
              <Field label="Lesson content"><textarea value={lesson.body} onChange={(event) => {
                const lessons = course.lessons.map((item) => item.id === lesson.id ? { ...item, body: event.target.value } : item);
                setCourse({ ...course, lessons });
              }} /></Field>
              <button type="button" className="ghost" onClick={() => saveLesson(course.lessons.find((item) => item.id === lesson.id))}>Save lesson</button>
            </div>
          ))}
          <button type="button" className="ghost" style={{ marginTop: 8 }} onClick={addLesson}>Add lesson</button>
        </form>
      )}
      {block && (
        <form className="panel" style={{ marginTop: 16 }} onSubmit={saveBlock}>
          <h2>Edit {block.section}</h2>
          <Field label="Title"><input value={block.title || ''} onChange={(event) => setBlock({ ...block, title: event.target.value })} /></Field>
          <Field label="Subtitle"><input value={block.subtitle || ''} onChange={(event) => setBlock({ ...block, subtitle: event.target.value })} /></Field>
          <Field label="Body"><textarea value={block.body || ''} onChange={(event) => setBlock({ ...block, body: event.target.value })} /></Field>
          <Field label="Replace picture">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={replaceBlockImage} />
          </Field>
          <div className="actions"><button className="primary" type="submit">Save content</button></div>
        </form>
      )}
    </section>
  );
}

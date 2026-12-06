import test from 'node:test';
import assert from 'node:assert/strict';
import pool from '../lib/db.js';
import { signToken } from '../lib/auth.js';
import { MockAIProvider } from '../lib/ai/provider.js';
import { executeProjectAnalysis } from '../lib/ai/analyzer.js';
import {
  tryAcquireProjectLock,
  releaseProjectLock,
} from '../lib/ai/project-lock.js';
import * as projectDetailRoute from '../app/api/projects/[id]/route.js';

function createJsonRequest(url, method, token = null, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const init = { method, headers };
  if (body !== null && body !== undefined) {
    init.body = JSON.stringify(body);
  }
  return new Request(url, init);
}

test('Delete vs in-flight analyze concurrency', async (t) => {
  const timestamp = Date.now();
  let user = null;
  let token = null;
  let projectId = null;
  const originalProvider = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = 'mock';

  const [u] = await pool.query(
    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
    [
      'Concurrency Test User',
      `conc_${timestamp}@test.local`,
      '$2a$10$abcdefghijklmnopqrstuvwxyz123456',
    ]
  );
  user = { id: u.insertId, name: 'Concurrency Test User', email: `conc_${timestamp}@test.local` };
  token = await signToken(user);

  const [p] = await pool.query(
    `INSERT INTO projects (user_id, title, description, repository_url, live_url)
     VALUES (?, ?, ?, ?, ?)`,
    [
      user.id,
      'Proyek Kunci Analisis',
      'Deskripsi cukup panjang untuk dianalisis oleh mock provider.',
      'https://github.com/test/conc',
      null,
    ]
  );
  projectId = p.insertId;

  t.after(async () => {
    process.env.AI_PROVIDER = originalProvider;
    if (user) {
      await pool.query('DELETE FROM users WHERE id = ?', [user.id]);
    }
    await pool.end();
  });

  await t.test('DEL-01: DELETE saat kunci dipegang koneksi lain menjawab 409', async () => {
    const holder = await pool.getConnection();
    const acquired = await tryAcquireProjectLock(holder, projectId);
    assert.equal(acquired, true);

    try {
      const res = await projectDetailRoute.DELETE(
        createJsonRequest(`http://localhost/api/projects/${projectId}`, 'DELETE', token),
        { params: Promise.resolve({ id: String(projectId) }) }
      );
      assert.equal(res.status, 409);
      const body = await res.json();
      assert.match(body.message, /sedang dianalisis/i);

      const [rows] = await pool.query('SELECT id FROM projects WHERE id = ?', [projectId]);
      assert.equal(rows.length, 1, 'baris proyek harus tetap ada');
    } finally {
      await releaseProjectLock(holder, projectId);
      holder.release();
    }
  });

  await t.test('DEL-02: setelah kunci lepas, DELETE menjawab 200', async () => {
    const [p2] = await pool.query(
      `INSERT INTO projects (user_id, title, description)
       VALUES (?, ?, ?)`,
      [user.id, 'Proyek Hapus Setelah Lock', 'Deskripsi aman untuk dihapus.']
    );
    const deletableId = p2.insertId;

    const res = await projectDetailRoute.DELETE(
      createJsonRequest(`http://localhost/api/projects/${deletableId}`, 'DELETE', token),
      { params: Promise.resolve({ id: String(deletableId) }) }
    );
    assert.equal(res.status, 200);
    const [rows] = await pool.query('SELECT id FROM projects WHERE id = ?', [deletableId]);
    assert.equal(rows.length, 0);
  });

  await t.test('DEL-03: simpan analisis untuk proyek terhapus -> PROJECT_DELETED, tanpa baris baru', async () => {
    const [p3] = await pool.query(
      `INSERT INTO projects (user_id, title, description)
       VALUES (?, ?, ?)`,
      [
        user.id,
        'Proyek Akan Dihapus Sebelum Insert',
        'Deskripsi untuk skenario PROJECT_DELETED setelah mock AI.',
      ]
    );
    const doomedId = p3.insertId;

    const [analysisBefore] = await pool.query(
      'SELECT COUNT(*) AS c FROM ai_analyses WHERE project_id = ?',
      [doomedId]
    );
    const [skillsBefore] = await pool.query(
      'SELECT COUNT(*) AS c FROM user_skills WHERE user_id = ?',
      [user.id]
    );

    await pool.query('DELETE FROM projects WHERE id = ? AND user_id = ?', [doomedId, user.id]);

    const mock = new MockAIProvider();
    await assert.rejects(
      () =>
        executeProjectAnalysis({
          project: {
            id: doomedId,
            user_id: user.id,
            title: 'Proyek Akan Dihapus Sebelum Insert',
            description: 'Deskripsi untuk skenario PROJECT_DELETED setelah mock AI.',
            repository_url: null,
            live_url: null,
          },
          evidences: [],
          customProvider: mock,
        }),
      (err) => err.code === 'PROJECT_DELETED' && err.status === 409
    );

    const [analysisAfter] = await pool.query(
      'SELECT COUNT(*) AS c FROM ai_analyses WHERE project_id = ?',
      [doomedId]
    );
    const [skillsAfter] = await pool.query(
      'SELECT COUNT(*) AS c FROM user_skills WHERE user_id = ?',
      [user.id]
    );

    assert.equal(analysisAfter[0].c, analysisBefore[0].c);
    assert.equal(skillsAfter[0].c, skillsBefore[0].c);
  });

  await t.test('PUT-01: PUT saat kunci dipegang menjawab 409 PROJECT_ANALYSIS_IN_FLIGHT', async () => {
    const [rowsBefore] = await pool.query('SELECT title FROM projects WHERE id = ?', [projectId]);
    const originalTitle = rowsBefore[0].title;

    const holder = await pool.getConnection();
    const acquired = await tryAcquireProjectLock(holder, projectId);
    assert.equal(acquired, true);

    try {
      const res = await projectDetailRoute.PUT(
        createJsonRequest(`http://localhost/api/projects/${projectId}`, 'PUT', token, {
          title: 'Judul Diubah Saat Analisis',
        }),
        { params: Promise.resolve({ id: String(projectId) }) }
      );
      assert.equal(res.status, 409);
      const body = await res.json();
      assert.equal(body.code, 'PROJECT_ANALYSIS_IN_FLIGHT');

      const [rowsAfter] = await pool.query('SELECT title FROM projects WHERE id = ?', [projectId]);
      assert.equal(rowsAfter[0].title, originalTitle, 'judul DB tidak berubah');
    } finally {
      await releaseProjectLock(holder, projectId);
      holder.release();
    }
  });

  await t.test('PUT-02: setelah kunci lepas, PUT menjawab 200 dan judul berubah', async () => {
    const newTitle = 'Judul Setelah Lock Lepas';
    const res = await projectDetailRoute.PUT(
      createJsonRequest(`http://localhost/api/projects/${projectId}`, 'PUT', token, {
        title: newTitle,
      }),
      { params: Promise.resolve({ id: String(projectId) }) }
    );
    assert.equal(res.status, 200);
    const [rows] = await pool.query('SELECT title FROM projects WHERE id = ?', [projectId]);
    assert.equal(rows[0].title, newTitle);
  });
});

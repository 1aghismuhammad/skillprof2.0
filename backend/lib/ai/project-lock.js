/**
 * Nama kunci advisory MySQL bersama untuk analisis dan DELETE proyek.
 */
export function projectAnalyzeLockName(projectId) {
  return `skillproof_project_analyze_${projectId}`;
}

/**
 * Mencoba mengambil GET_LOCK dengan timeout 0 pada koneksi yang diberikan.
 * @returns {Promise<boolean>}
 */
export async function tryAcquireProjectLock(connection, projectId) {
  const [rows] = await connection.query('SELECT GET_LOCK(?, 0) AS acquired', [
    projectAnalyzeLockName(projectId),
  ]);
  return Boolean(rows[0] && rows[0].acquired === 1);
}

/**
 * Melepaskan RELEASE_LOCK pada koneksi yang sama dengan yang mengambil kunci.
 */
export async function releaseProjectLock(connection, projectId) {
  await connection.query('SELECT RELEASE_LOCK(?)', [projectAnalyzeLockName(projectId)]);
}

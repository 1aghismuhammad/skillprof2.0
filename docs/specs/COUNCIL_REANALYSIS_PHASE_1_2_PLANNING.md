# Analisis Ulang Mendalam Perencanaan Arsitektural (Fase 1 & Fase 2)

- **Reviewer:** Council (Orchestrator)
- **Dokumen yang Ditelaah:** `docs/specs/PHASE_1_2_REMEDIATION_AND_HARDENING_SPEC.md` oleh Arsitek (`wA:p4`)
- **Baseline Git:** `04fc181` + Fase 1/2 working tree
- **Status:** **APPROVED WITH ENHANCEMENTS (SIAP DIEKSEKUSI TUKANG)**

---

## 1. Evaluasi & Validasi Kelayakan Desain Arsitek

Secara menyeluruh, perencanaan arsitektural yang disusun Arsitek (`wA:p4`) sangat solid, tepat sasaran, dan mendisiplinkan batasan peran secara ketat. Semua 7 area audit Satpam telah dijawab dengan mitigasi teknis konkret dan terukur.

### Matriks Validasi Keputusan Desain (D-H1 s/d D-H8)

| ID | Keputusan Arsitek | Penilaian Council | Catatan Optimasi Tambahan |
|---|---|---|---|
| **D-H1** | Koreksi assertion `resilience-edge-cases.test.mjs` (bukan ubah regex). | **SANGAT TEPAT** | Regex produksi `<\s*\/?\s*${tag}\s*>` memang sudah menetralkan newline karena `\s` pada JS mencakup `\n`. Assertion lama keliru (`false !== true`). |
| **D-H2** | Advisory lock pada `PUT /api/projects/:id` (409 Conflict saat analisis berjalan). | **SANGAT TEPAT** | Mencegah anomali semantik di mana judul/deskripsi diubah saat AI menganalisis snapshot lama. |
| **D-H3** | Inactive key pruning di `quota.js` pada setiap pemanggilan `assertAiQuota`. | **SANGAT TEPAT** | Menghilangkan memory leak in-memory tanpa perlu background interval timer yang menghalangi Node exit. |
| **D-H4** | Penundaan Redis & async job queue; residual dicatat transparan. | **PRAGMATIS & BENAR** | Menghindari overengineering pada skala saat ini sembari mengunci prinsip *fail-closed*. |
| **D-H5** | `extractJsonObject(rawText, predicate = null)` dengan cap 64 kandidat `JSON.parse`. | **ROBUST** | Mencegah ReDoS / loop superlinear serta memastikan objek yang dipilih memenuhi skema domain pemanggil. |
| **D-H6** | `invalidateIndex()` di Pinia store tanpa mengosongkan array saat mutasi. | **SANGAT TEPAT** | Pemuatan kembali hanya terjadi saat search difokuskan, tanpa flickering pada view aktif. |
| **D-H7** | `referrerpolicy="no-referrer"` pada 3 elemen avatar `<img>`. | **BERSIH & AMAN** | Menutup kebocoran privacy/IP ke host avatar eksternal tanpa overhead proxy backend. |
| **D-H8** | Header `Pragma: no-cache` + panduan edge cache bypass. | **LENGKAP** | Memenuhi standar HTTP caching backward-compatibility. |

---

## 2. Temuan Jebakan Implementasi (*Gotchas*) & Panduan Penguatan untuk Tukang

Dari bedah kode (*codebase cross-check*), Council mengidentifikasi 4 detail teknis kritis yang wajib ditaati Tukang saat implementasi agar tidak menimbulkan regresi:

### 1. Keamanan Transaksi & Exception Safety pada PUT 409
- **Potensi Masalah**: Jika `tryAcquireProjectLock` gagal (mengembalikan `false`), koneksi **TIDAK BOLEH** memanggil `releaseProjectLock` di blok `finally` (karena kunci tidak pernah dipegang), tetapi koneksi database tetap **WAJIB** di-`release()` kembali ke pool.
- **Pola Kode untuk Tukang**:
  - `lockAcquired = await tryAcquireProjectLock(connection, projectId);`
  - Jika `!lockAcquired` -> return 409 `PROJECT_ANALYSIS_IN_FLIGHT`.
  - Di `finally`: hanya panggil `releaseProjectLock` jika `lockAcquired === true`.

### 2. Pencegahan Caret Jumping & Debounce Timing pada `WorkspaceSearch.vue`
- **Potensi Masalah**: 
  - Saat pengguna menekan `ArrowDown` atau `ArrowUp` di dalam `<input>`, browser secara default memindahkan kursor teks (caret) ke awal atau akhir input.
  - Jika Enter ditekan saat ada item terseleksi (`activeIndex >= 0`), form default submit atau karakter newline tidak boleh terpemicu.
- **Pola Kode untuk Tukang**:
  - Panggil `e.preventDefault()` pada event handler `ArrowDown` dan `ArrowUp`.
  - Panggil `e.preventDefault()` pada `Enter` jika `activeIndex.value >= 0`.
  - Timer blur 120ms wajib di-`clearTimeout()` saat `onFocus` terpanggil kembali untuk mencegah dropdown menutup mendadak saat double-click/refocus cepat.

### 3. Lingkup Subtest pada `project-delete-during-analyze.test.mjs`
- **Potensi Masalah**: `t.after` pada berkas ini memanggil `await pool.end()`. Jika test PUT diletakkan sebagai test tingkat atas terpisah, ia akan gagal karena connection pool sudah ditutup.
- **Pola Kode untuk Tukang**:
  - Tempatkan subtest `PUT-01` dan `PUT-02` **di dalam** callback `test('Delete vs in-flight analyze concurrency', async (t) => { ... })` sebelum baris `t.after`.

### 4. Pencegahan Siklus Dependensi Store Pinia
- **Potensi Masalah**: Mengimpor `useSearchStore` di baris paling atas `projects.js` dan `skills.js` dapat memicu circular dependency karena `search.js` juga mengimpor kedua store tersebut.
- **Pola Kode untuk Tukang**:
  - Panggil `useSearchStore().invalidateIndex()` **di dalam body fungsi mutasi** (`createProject`, `updateProject`, `deleteProject`, `addSkill`, dll.), bukan di level modul luar.

---

## 3. Roadmap & Strategi Eksekusi Tiket untuk Tukang

Pekerjaan dibagi menjadi 4 tahap terisolasi:

```
Tahap 1: P0 (Kritis)
├── Fix Inverted Test Assertion (backend/tests/resilience-edge-cases.test.mjs)
├── PUT Advisory Lock 409 (backend/app/api/projects/[id]/route.js)
└── Subtest PUT-01 & PUT-02 (backend/tests/project-delete-during-analyze.test.mjs)
    Gate: cd backend && node --env-file=.env.local --loader ./tests/loader.mjs --test tests/resilience-edge-cases.test.mjs tests/project-delete-during-analyze.test.mjs

Tahap 2: P1 (Penting)
├── P1-BE: Quota Inactive Key Pruning (backend/lib/ai/quota.js)
└── P1-FE: Keyboard A11y & Debouncing Search (frontend/src/components/WorkspaceSearch.vue)

Tahap 3: P2 (Robustness)
├── P2-BE: Schema Predicate & Cap 64 Parse (backend/lib/ai/extract-json.js & pemanggil)
└── P2-FE: Search Store Cache Invalidation (frontend/src/stores/search.js, projects.js, skills.js)

Tahap 4: P3 (Hardening)
├── P3-FE: Referrerpolicy Avatar (3 view)
└── P3-BE: Header Pragma: no-cache (backend/app/api/public/portfolios/[slug]/route.js)
```

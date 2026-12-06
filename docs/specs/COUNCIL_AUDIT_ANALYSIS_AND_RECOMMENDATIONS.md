# COUNCIL AUDIT ANALYSIS & ARCHITECTURAL RECOMMENDATIONS (PHASE 1 & PHASE 2)

- **Source Reference:** `docs/ai/handoffs/SATPAM-STRESS-AND-GAP-AUDIT-QA.md`
- **Author:** Council (Orchestrator)
- **Target:** Arsitek (`wA:p4`)
- **Status:** INPUT FOR ARCHITECTURAL PLANNING & SPEC UPDATE

---

## 1. Konteks & Hasil Audit Satpam

Satpam (`wA:p3`) telah menyelesaikan stress testing, edge-case probing, dan gap analysis pada 7 area Fase 1 (BE Resilience) & Fase 2 (FE Search).
Hasil ringkas:
- **Frontend**: 23/23 tests PASS (`npm test`), Build PASS (`npm run build`).
- **Backend**: 30 PASS / 1 FAIL dari total 31 test (`tests/resilience-edge-cases.test.mjs:46-55`).
  - *Catatan Kritis*: Kegagalan 1 test ini adalah **inverted assertion** pada skrip uji coba yang dibuat Tukang. Regex produksi `backend/lib/ai/untrusted.js` menggunakan `<\s*\/?\s*${tag}\s*>`. Karakter `\s*` dalam JavaScript regex mencakup newline (`\r`, `\n`). Delimiter newline justru **berhasil dinetralkan**, sementara test salah mengekspektasikan bahwa newline lolos.
- **Rekomendasi Satpam**: `REVISION_REQUIRED` karena exit code runner backend adalah 1 akibat test tersebut, dan terdapat celah arsitektur penting yang perlu dirancang mitigasinya.

---

## 2. Rincian 7 Area Celah & Rekomendasi Council

### Area 1: Robust AI JSON Parser (`backend/lib/ai/extract-json.js`)
- **Masalah**: Menggunakan kebijakan *first valid JSON object wins*. Jika LLM mengembalikan draf lama diikuti draf baru yang sudah direvisi, parser mengambil draf lama.
- **Rekomendasi Desain**:
  - Tambahkan parameter validator opsional `extractFirstJsonObject(text, validatorFn = null)` atau skema predicate.
  - Parser memindai kandidat balanced braces dan mengembalikan kandidat pertama yang valid JSON DAN lolos `validatorFn` (misal memiliki property `skills`).

### Area 2: Untrusted Prompt Delimiter (`backend/lib/ai/untrusted.js`)
- **Masalah**: Test di `backend/tests/resilience-edge-cases.test.mjs:46-55` memiliki assertion terbalik (`expect(neutralized.includes('</untrusted_user_project\n>')).toBe(true)`), padahal regex produksi sudah menetralkannya.
- **Rekomendasi Desain**:
  - Ralat assertion di skrip test agar memvalidasi invariant positif: tidak boleh ada tag penutup yang lolos netralisasi.
  - Tegaskan batasan ancaman bahwa delimiter prompt adalah soft-boundary, dan validasi output server-side tetap merupakan pertahanan utama.

### Area 3: User AI Quota Limiter (`backend/lib/ai/quota.js`)
- **Masalah**:
  - `userQuotaMap` in-memory hanya memfilter array timestamp yang expired, tetapi key `userId` tidak pernah dihapus dari Map (`userQuotaMap.delete(userId)` tidak pernah dipanggil). Potensi memory leak unbounded jika user aktif ribuan dalam jangka panjang.
  - State per-process in-memory hilang saat restart dan tidak sinkron di multi-instance.
- **Rekomendasi Desain**:
  - **Immediate (Single-Instance)**: Tambahkan pembersihan key: jika `validStamps.length === 0`, panggil `userQuotaMap.delete(userId)`.
  - **Future Architecture (Clustered)**: Rancang arsitektur rate limiting Redis sliding window / token-bucket dengan TTL untuk deployment multi-worker.

### Area 4: Concurrency Protection & Advisory Lock (`backend/lib/ai/project-lock.js`)
- **Masalah**:
  - `DELETE /api/projects/[id]` sudah dicegah dengan advisory lock saat analisis AI berjalan.
  - Namun `PUT /api/projects/[id]` (edit data proyek) **tidak** memeriksa advisory lock. User bisa mengedit judul/deskripsi saat AI analisis sedang berjalan (hingga 30-120 detik), menimbulkan inkonsistensi antara prompt yang dianalisis AI dengan data proyek tersimpan.
  - Menahan koneksi MySQL dan advisory lock selama panggilan LLM berisiko connection pool exhaustion / `wait_timeout`.
- **Rekomendasi Desain**:
  - Tambahkan pemeriksaan advisory lock pada handler `PUT /api/projects/[id]`. Jika proyek sedang dikunci untuk analisis, kembalikan `409 Conflict` (misal: "Proyek sedang dianalisis oleh AI, data tidak dapat diubah sementara waktu").
  - Evaluasi pemisahan koneksi lock atau migrasi bertahap ke state machine job asynchronous (QUEUED -> PROCESSING -> COMPLETED).

### Area 5: Public Portfolio Anti-Caching (`public/portfolios/[slug]/route.js`)
- **Masalah**: Header `Cache-Control: no-store, max-age=0` sudah aktif, namun reverse proxy / CDN (Cloudflare) dapat mengabaikannya jika rule edge cache salah dikonfigurasi.
- **Rekomendasi Desain**:
  - Tambahkan header kompatibilitas `Pragma: no-cache`.
  - Buat pedoman arsitektur konfigurasi edge cache / Cloudflare rules yang mewajibkan bypass cache pada `/api/public/portfolios/*`.

### Area 6: Avatar URL Whitelist (`backend/lib/validation.js`)
- **Masalah**: Validasi ekstensi path berjalan baik. Server saat ini hanya menyimpan string URL (tidak ada fetch di backend, sehingga tidak ada celah SSRF saat ini). Namun pemuatan URL eksternal oleh browser klien dapat membocorkan referrer/IP pengunjung.
- **Rekomendasi Desain**:
  - Pasang atribut `referrerpolicy="no-referrer"` pada elemen `<img>` avatar di frontend.
  - Rancang roadmap arsitektur untuk penyimpanan avatar terkelola (internal upload / S3) di masa depan.

### Area 7: Frontend Global Search & Filter Synchronization
- **Masalah**:
  - Ketiadaan navigasi keyboard panah (`ArrowDown`, `ArrowUp`, `Enter`) pada popover hasil pencarian (`WorkspaceSearch.vue`).
  - Shortcut global `Escape` dan `Ctrl+K` dapat bentrok jika user sedang fokus pada input/textarea/modal lain.
  - Ketiadaan debouncing pada pengetikan cepat.
  - Cache staleness: Store Pinia tidak menginvalasi index pencarian saat proyek atau skill baru ditambahkan/diedit di view lain.
- **Rekomendasi Desain**:
  - Tambahkan implementasi combobox accessibility lengkap: `ArrowDown`/`ArrowUp` untuk memilih item, `Enter` untuk navigasi ke item terpilih, `Escape` hanya menutup dropdown/mengosongkan input saat search sedang aktif.
  - Tambahkan debouncing 150-200ms pada binding query search.
  - Guard shortcut: jangan picu Escape jika elemen fokus berada di modal lain atau form yang tidak terkait.
  - Tambahkan action invalidasi index pada Pinia store (`searchStore.invalidateIndex()`) yang dipanggil saat create/update/delete proyek atau skill.

---

## 3. Tugas untuk Arsitek (`wA:p4`)

1. **Susun Dokumen Spesifikasi Perencanaan Arsitektural Lengkap**:
   - Tuliskan di `docs/specs/PHASE_1_2_REMEDIATION_AND_HARDENING_SPEC.md` (atau perbarui `docs/specs/CRITICAL_SECURITY_AND_RESILIENCE_PLAN.md`).
   - Kategorisasikan perubahan menjadi tingkatan prioritas:
     - **P0 (Kritis / Hotfix)**: Ralat test assertion di `tests/resilience-edge-cases.test.mjs`, pasang advisory lock pada `PUT /api/projects/[id]`.
     - **P1 (Stabilitas & Usability)**: Inactive key pruning di `quota.js`, keyboard navigation (Arrow/Enter) & debouncing di `WorkspaceSearch.vue`.
     - **P2 (Robustness)**: Schema-aware JSON extraction predicate, search store cache invalidation hooks.
     - **P3 (Infrastruktur & Hardening)**: Referrer policy untuk avatar external, CDN bypass cache rules.
   - Cantumkan kontrak API, penanganan error (status HTTP + payload JSON error), skema state store, dan rencana file allowlist terstruktur untuk Tukang.

2. **Kirim Notifikasi Dua Arah**:
   - Setelah dokumen spec selesai ditulis, kirim sinyal Herdr balik ke Council:
     ```bash
     herdr agent prompt wA:p1 "ARSITEK-PLANNING DONE: planning siap di docs/specs/PHASE_1_2_REMEDIATION_AND_HARDENING_SPEC.md"
     ```
   - Kembali ke status IDLE.

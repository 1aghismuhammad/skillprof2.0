# Master End-to-End & Risk-Based Test Plan — SkillProof

- **Status:** READY_FOR_COUNCIL
- **Ticket:** `docs/tickets/ARSITEK-TEST-PLAN.md`
- **Author:** Arsitek (Cursor Agent, Grok 4.7)
- **Reviewer:** Council
- **Baseline:** `04fc181` (`04fc181e9a5bdce1e74532f47345aaa681aecb00`), working tree bersih saat dokumen ini disusun
- **Tanggal:** 2026-11-18
- **Peran pembaca:** Satpam menjalankan kasus. Tukang tidak mendapat izin mengubah kode dari dokumen ini.

Dokumen ini adalah rencana uji, bukan laporan eksekusi. Semua kasus di bawah berstatus **NOT EXECUTED** sampai Satpam menjalankannya dan mencatat bukti.

Sumber perilaku yang dipakai, bila dokumen dan kode berbeda:

| Sumber | Dipakai untuk |
|---|---|
| Kode aplikasi (dibaca, tidak diubah) | Ekspektasi yang harus lulus |
| `docs/api/API_CONTRACT.md` | Bentuk HTTP, bila tidak bertentangan dengan kode |
| `docs/specs/FRONTEND_INTEGRATION_PLAN.md` dan `docs/specs/FRONTEND_INTEGRATION_POSTMORTEM.md` | Keputusan yang sudah diterima (D-4, D-7, D-11, A-2, A-3, R-1, R-2) |
| `docs/ai/AI_SAFETY_AND_GUARDRAILS.md` | Batas data yang boleh dikirim ke model dan status human-in-the-loop |

Satu kalimat kontrak sudah tidak sama dengan kode: bagian 409 analisis. Kasus `AI-04` menguji kunci `GET_LOCK` selama permintaan berjalan, bukan jendela dua menit yang tertulis di kontrak.

## 1. Masalah yang ditutup rencana ini

Integrasi frontend–backend sudah diterima Council, tetapi postmortem mencatat bahwa smoke test browser nyata belum pernah dijalankan. Cookie `auth_token`, CORS, polling 409, cache rekomendasi, dan halaman publik `/p/:slug` baru terbukti lewat pembacaan kode dan tes unit yang sempit.

Rencana ini memberi Satpam skenario yang bisa dijalankan di browser, dengan akibat yang terlihat di Network, di state Pinia, dan — bila perlu — di satu baris `SELECT` baca-saja.

## 2. Bukan lingkup

- Mengubah kode aplikasi, menulis tes otomatis, atau menjalankan `npm test` / `npm run build` sebagai bagian tiket Arsitek ini.
- Migrasi, seed ulang, atau `DROP` pada database aktif.
- Deploy produksi (`SameSite=None`, HTTPS, `FRONTEND_URL` publik).
- Memanggil Gemini atau OpenAI berbayar tanpa izin Owner. Suite S di bawah berstatus tertahan sampai izin itu ada.
- Menutup residual yang sudah dikenal dengan cara mengubah kode. Residual dicatat, bukan “diperbaiki” oleh eksekutor rencana ini.

## 3. Cara menilai satu kasus

Setiap kasus punya ID stabil. Satpam mengisi satu dari empat status:

| Status | Arti |
|---|---|
| PASS | Semua baris “Lulus” teramati, dan tidak ada baris “Gagal” |
| FAIL | Salah satu baris “Gagal” teramati |
| NOT VERIFIED | Langkah tidak bisa dijalankan di lingkungan yang tersedia. Ini bukan lulus |
| NOT EXECUTED | Belum dijalankan |

Bukti minimum per kasus: URL yang dibuka, satu cuplikan Network (metode, path, status, tanpa cookie dan tanpa token), kalimat yang terlihat di layar, dan waktu. Jangan menempel isi `Set-Cookie`, JWT, atau `.env`.

Pinia tidak punya panel resmi. Untuk kasus yang menyebut state, Satpam boleh membaca store lewat Vue DevTools. Jika Vue DevTools tidak terpasang, tulis **NOT VERIFIED** untuk baris state itu dan tetap nilai baris Network serta UI.

Permintaan baca database, bila dipakai, hanya `SELECT`. Jangan `INSERT`, `UPDATE`, atau `DELETE` di luar tindakan yang dilakukan pengguna lewat UI.

## 4. Lingkungan, akun, dan data

### 4.1 Proses yang harus hidup

| Proses | Alamat yang sah untuk kasus lulus | Catatan |
|---|---|---|
| Vite | `http://localhost:5173` | Jangan campur dengan `127.0.0.1` kecuali kasus `AUTH-04` |
| API Next.js | `http://localhost:3000` | `VITE_API_BASE_URL` default `http://localhost:3000/api` |
| MySQL / MariaDB | database `skillproof` di `localhost:3306` | Nama database dari `backend/.env.example`. Jangan membaca `.env` |

Prasyarat skema: tabel yang sudah ada dari migrasi yang berlaku, termasuk `users`, `projects`, `project_evidences`, `ai_analyses`, `user_skills`, `user_skill_assessments`, `career_targets`, dan `portfolios`. `GET /api/health` → 200 hanya membuktikan proses API dan koneksi database (`SELECT 1`), bukan kelengkapan tabel. Bila login atau pembuatan proyek menjawab 500 karena tabel tidak ada, hentikan suite dan laporkan **NOT VERIFIED**. Jangan menjalankan migrasi dari tiket ini.

### 4.2 Provider AI

| Suite | `AI_PROVIDER` | Kapan |
|---|---|---|
| M — default | `mock` | Semua kasus tanpa label Suite S |
| L — kunci analisis | `mock` | `AI-04` saja, lewat dua permintaan yang berangkat bersamaan |
| S — provider lambat atau sungguhan | `gemini` atau `openai`, hanya setelah Owner mengizinkan | `AI-05`, `AI-06`, `PROV-02`, `PROV-03`, `PROV-04` |

`MockAIProvider` mengembalikan JSON bersih dalam hitungan milidetik. Karena itu, di Suite M:

- klik ganda lintas tab **tidak** cukup untuk membuktikan 409;
- kalimat “Provider AI lambat…” **tidak** akan muncul;
- parser pagar markdown dan HTTP 429 **tidak** teruji.

Itu dicatat sebagai **NOT VERIFIED**, bukan sebagai lulus.

Backend harus di-restart setelah `AI_PROVIDER` diganti. Frontend tidak membaca variabel itu.

### 4.3 Akun

`backend/database/seed.sql` hanya mengisi katalog `skills`. Tidak ada pengguna bawaan. Satpam membuat akun sekali per suite dan mencatat email di laporan tanpa kata sandi.

| Peran | Cara ada | Dipakai |
|---|---|---|
| A — pemilik | Daftar lewat UI pada `AUTH-02` | Hampir semua kasus |
| B — orang kedua | Daftar akun lain | `PUB-04` (slug milik A tidak bocor ke sesi B) dan `PUB-07` bila slug tabrakan perlu dua pemilik |
| Anonim | Jendela penyamaran, cookie kosong | Halaman `/p/:slug`, redirect tamu |

Pakai domain `example.com` atau `example.test`. Jangan memakai email pribadi.

### 4.4 Data minimum milik A, setelah onboarding

Bangun lewat UI, berurutan:

1. Bio terisi (kasus `ONB-02`), supaya guard profil tidak memindahkan setiap navigasi.
2. Satu proyek “Proyek E2E” dengan deskripsi non-kosong (di bawah 4000 karakter) dan satu bukti `https://example.com/bukti-e2e`.
3. Satu target karier dengan sedikitnya satu kriteria skill yang belum `active`, supaya rekomendasi tidak langsung `goal_reached`. Jika yang tersedia hanya `goal_reached`, kasus cache tetap jalan; kasus prefill `PREFILL-01` butuh satu kartu proyek.

Katalog skill untuk nama `JavaScript` dan `MySQL` berasal dari seed. Analisis mock mencari dua nama itu.

### 4.5 Glosarium domain (dipakai kasus)

| Istilah | Arti di sistem ini |
|---|---|
| `auth_token` | Cookie JWT HS256, `HttpOnly`, `Path=/`, `Max-Age=604800`. `SameSite=Lax` dan `Secure` mati bila `NODE_ENV` bukan `production` |
| Sesi | `GET /api/auth/me`. Store mengingat promise ini sekali per muatan halaman |
| Profil belum lengkap | `user` ada dan `user.bio` kosong. Nama saja tidak membuat profil lengkap |
| Dismiss profil | `profilePromptDismissed = true` di memori tab. Hilang saat reload penuh |
| `needs_review` | Status `user_skills` setelah AI menyimpan skill. Belum kompetensi aktif |
| `pending` | Status `user_skill_assessments.review_status` yang masih bisa diterima atau ditolak |
| `competencyVersion` | Penghitung di `skillStore`, mulai 0 setiap muatan halaman. Naik saat skill bertambah, berubah, dihapus, assessment diterima/ditolak, atau analisis selesai |
| `targetRevision` | Penghitung per target di `careerStore`. Naik saat target diubah atau dihapus, lalu entri cache target itu dihapus |
| Cache rekomendasi | Objek Pinia `recommendations[targetId] = { version, revision, data }`. Bukan cache server. Hilang saat reload |
| `is_published` | Flag portofolio. Default tidak publik. Hanya berubah lewat `PATCH /api/portfolios/:id/sharing` |
| Slug publik | Pola simpan `^[a-z0-9]+(?:-[a-z0-9]+)*$`, panjang 3–60, di luar daftar reserved (`admin`, `api`, `login`, `portfolio`, `test`, dan seterusnya di `validateSlug`) |

`docs/ai/GLOSSARY.md` tidak ditulis. Allowlist tiket ini hanya dua berkas.

## 5. Model ancaman (batas kepercayaan)

Berkas skill `.hermes/skills/security-audit/SKILL.md` tidak ada di repo maupun di `$HERMES_HOME/skills`. Bagian ini memakai kalimat peran di `docs/ai/ROLE-SKILLS.md` (“threat model dan trust boundary”) plus `docs/ai/AI_SAFETY_AND_GUARDRAILS.md` dan kode yang dibaca. Council boleh menganggap ketiadaan berkas skill sebagai temuan proses.

| Aset | Siapa yang boleh membaca | Batas |
|---|---|---|
| JWT di cookie | Browser mengirimnya. JavaScript halaman tidak boleh membacanya | `HttpOnly` |
| Proyek, skill, target, draf portofolio | Pemilik yang cookie-nya lolos `getAuthenticatedUser` | Query memakai `user_id` pemilik |
| Portofolio publik | Siapa saja, tanpa cookie | Hanya `is_published = 1`. DTO tidak membawa `user_id`, `users.email`, atau `password_hash` |
| Teks proyek dan URL bukti | Dianggap tidak tepercaya saat disusun menjadi prompt | System prompt terpisah dari teks pengguna |
| Keluaran model | Tidak menjadi klaim publik sebelum manusia menerima | `needs_review` / `pending` |

Ancaman yang kasusnya mengikat:

1. Cookie tidak terkirim karena host halaman dan host API dianggap beda situs (`AUTH-04`).
2. Origin lain mengirim POST bertanda credential (`AUTH-06`).
3. Redirect login membuka situs lain (`AUTH-07`).
4. Halaman publik membedakan “slug ada tetapi privat” dari “slug tidak ada” (`PUB-04`).
5. Slug `..` atau segmen jalur berubah menjadi permintaan ke endpoint lain (`PUB-05`).
6. URL avatar `javascript:` atau `data:` ikut tersimpan atau ter-render (`ONB-04`, `PUB-06`).
7. Simpan konten portofolio ikut mengubah `is_published` (`PUB-02`).
8. Model dipaksa memberi skor 100 lewat deskripsi proyek (`PROV-05`). Di Suite M ini **tidak terbukti**, karena mock mengabaikan isi deskripsi.

Jangan menempel token curian, dan jangan membuat permintaan ke origin yang bukan mesin lokal penguji.

## 6. Batas rasa antarmuka

Yang dinilai adalah keputusan visual yang sudah ada di aplikasi, bukan situs pemasaran baru. Satu permukaan lulus rasa bila empat hal ini benar:

1. **Satu aksi primer.** Tombol terisi (ungu) adalah langkah berikutnya. Tolak, lewati, dan tutup tetap sekunder.
2. **Teks jujur.** Waktu analisis adalah detik yang berjalan (`12s`), bukan persen. Tidak ada batang kemajuan. Kalimat kesalahan adalah pesan server atau kalimat normalisasi yang spesifik, bukan “Oops” atau “Something went wrong”.
3. **Keadaan kosong menunjuk tindakan.** Contoh yang sudah ada: “Buat target karier terlebih dahulu” disertai tombol ke Skill Gap. Kartu rekomendasi boleh berjajar, asal judul kartu lebih kecil dari judul halaman dan tiap kartu punya satu tombol “Kerjakan Proyek Ini”.
4. **Tidak ada angka palsu.** Tidak ada metrik kesiapan yang tidak berasal dari respons API. Pencarian di topbar workspace saat ini tidak terikat data. Kasus `UI-04` mencatatnya sebagai residual, bukan sebagai fitur yang lulus.

Kasus `UI-01` sampai `UI-04` wajib di Suite M. Kasus area lain yang menyentuh layar mengulang tiga baris rasa yang relevan, supaya gagal visual tidak tertutup oleh status HTTP yang kebetulan benar.

## 7. Urutan jalankan

Suite M, satu browser, `AI_PROVIDER=mock`, akun A:

1. `AUTH-01` → `AUTH-02` → `ONB-01` → `ONB-02`
2. Siapkan proyek dan target (bagian 4.4)
3. `AUTH-03`, `AUTH-05`, `AUTH-07`, `AUTH-08`
4. `AI-01`, `AI-02`, `AI-03`, `AI-07`, `AI-08`
5. `HITL-01` sampai `HITL-04`
6. `CACHE-01` sampai `CACHE-04`
7. `PREFILL-01` sampai `PREFILL-04`
8. `PUB-01` sampai `PUB-06`
9. `ONB-03` sampai `ONB-06` boleh memakai akun baru supaya bio kosong lagi
10. `UI-01` sampai `UI-04` sambil mengulang layar di atas, atau sebagai lap terakhir
11. Jendela kedua atau penyamaran: `AUTH-04`, `AUTH-06`, `PUB-04`

Suite L, masih mock: `AI-04`.

Suite S hanya bila Owner mengizinkan provider berbayar atau stub HTTP lokal yang mengembalikan fixture di bagian 8.8: `AI-05`, `AI-06`, `PROV-01` sampai `PROV-04`. `PROV-05` butuh provider yang benar-benar membaca prompt; mock tidak cukup.

## 8. Kasus uji

### 8.1 Real browser dan auth lintas origin

Konteks kode: cookie diset di `backend/lib/auth.js`. CORS dan CSRF di `backend/middleware.js`. Axios `withCredentials` di `frontend/src/lib/api.js`. Redirect 401 memakai `window.location.assign`, hanya jika rute saat ini `requiresAuth`. Login dan `GET /auth/me` memakai `skipAuthRedirect`.

#### AUTH-01 — Halaman tamu tidak memanggil API bermuatan

- **Risiko:** Guard melempar pengguna ke login sebelum sesi sempat dipulihkan, atau sebaliknya memanggil endpoint privat tanpa cookie.
- **Aksi:** Buka `http://localhost:5173/` dalam jendela bersih. Lalu buka `/dashboard`.
- **Network:** `/` tidak memanggil `/api/auth/me` (rute landing tidak `requiresAuth` dan tidak `guestOnly`). `/dashboard` memanggil `GET /api/auth/me` sekali, status 401.
- **UI:** Dari `/dashboard`, halaman menjadi `/login?redirect=/dashboard` (nilai `redirect` boleh ter-encode).
- **Lulus:** Satu 401, lalu form login. Tidak ada loop reload.
- **Gagal:** Lebih dari satu redirect, atau dashboard privat tampil tanpa sesi.
- **Rasa:** Form login punya satu tombol primer. Pesan kesalahan belum muncul sebelum pengguna mengirim.

#### AUTH-02 — Daftar memasang cookie yang tidak bisa dibaca skrip

- **Aksi:** Daftar akun A dengan nama, email, dan kata sandi yang memenuhi form.
- **Network:** `POST /api/auth/register` → 201. Header `Set-Cookie` berisi nama `auth_token`, `HttpOnly`, `Path=/`, `SameSite=Lax`. Di development tidak ada `Secure`.
- **Browser:** Application → Cookies → `http://localhost:3000` menampilkan `auth_token`. Di konsol, `document.cookie` tidak mengandung `auth_token`.
- **UI:** Pindah ke `/complete-profile`.
- **Lulus:** 201, cookie HttpOnly terpasang, skrip tidak bisa membaca nilainya, URL adalah complete-profile.
- **Gagal:** Token muncul di `localStorage`, `sessionStorage`, atau `document.cookie`. Atau register 201 tetap di halaman daftar.

#### AUTH-03 — Sesi pulih setelah reload, tanpa login ulang

- **Prasyarat:** A sudah login dan bio sudah terisi (supaya guard profil tidak ikut campur).
- **Aksi:** Di `/dashboard`, reload penuh.
- **Network:** Persis satu `GET /api/auth/me` → 200 dengan `user`. Tidak ada `POST /auth/login`.
- **Pinia:** `auth.user` terisi. `isAuthenticated` benar. Navigasi ke `/projects` tidak memanggil `/auth/me` lagi (promise sesi diingat sampai reload berikutnya).
- **Lulus:** Nama di topbar tetap nama A. Tidak ada kedip ke login.
- **Gagal:** Reload menjatuhkan ke login padahal cookie masih ada, atau setiap klik menu memanggil `/auth/me`.

#### AUTH-04 — Host `127.0.0.1` tidak mengirim cookie Lax ke `localhost`

- **Risiko:** Penguji membuka Vite lewat `127.0.0.1` dan mengira sesi rusak.
- **Aksi:** Login sukses di `http://localhost:5173`. Salin tidak perlu. Buka tab baru ke `http://127.0.0.1:5173/dashboard` dengan cookie yang sama hanya jika browser mengirimnya — yang diharapkan adalah tidak.
- **Network:** Permintaan dari halaman `127.0.0.1:5173` ke `http://localhost:3000/api/auth/me` tidak menyertakan `Cookie: auth_token`. Status 401.
- **UI:** Jatuh ke login.
- **Lulus:** 401 tanpa cookie. Ulangi di `http://localhost:5173/dashboard` dan sesi tetap ada.
- **Gagal:** Cookie Lax ikut terkirim dari halaman `127.0.0.1` dan dashboard terbuka.
- **Catatan:** API mengizinkan origin `http://127.0.0.1:5173` di CORS development. Yang gagal adalah cookie lintas situs, bukan header CORS. Jangan “memperbaiki” dengan mencampur dua host dalam satu laporan lulus.

#### AUTH-05 — 401 di halaman privat melakukan navigasi penuh

- **Aksi:** Dalam keadaan login di `/projects`, hapus cookie `auth_token` lewat DevTools, lalu klik menu Dashboard (navigasi SPA). Jika store masih menganggap pengguna login, paksa satu permintaan privat: reload `/projects`.
- **Network:** `GET` privat → 401.
- **UI:** Address bar menjadi `/login?redirect=` ditambah path halaman yang gagal. Muatan halaman penuh (bukan hanya pergantian komponen Vue).
- **Lulus:** Satu kali pindah ke login. Form login yang gagal (kata sandi salah) tetap di `/login` dan menampilkan pesan server, karena login memakai `skipAuthRedirect`.
- **Gagal:** 401 di login membuat reload tak terbatas. Atau 401 di halaman publik `/p/:slug` ikut mengarahkan ke login (rute itu tidak `requiresAuth`).

#### AUTH-06 — Preflight dan CSRF

- **Aksi lulus:** Dari `http://localhost:5173`, kirim simpan proyek atau login. Di Network, `POST` ber-`Content-Type: application/json` didahului `OPTIONS` ke path yang sama.
- **OPTIONS yang diizinkan:** 204, `Access-Control-Allow-Origin` persis `http://localhost:5173` (bukan `*`), `Access-Control-Allow-Credentials: true`.
- **Aksi gagal yang diharapkan:** Dari konsol di `http://localhost:5173` tidak cukup, karena originnya diizinkan. Buka halaman lokal lain atau pakai curl ke `POST /api/auth/login` dengan `Origin: http://evil.example`.
- **Lulus:** Origin itu mendapat 403 dan body berisi penolakan CSRF / origin. Tidak ada `Set-Cookie`.
- **Gagal:** 200 atau 204 untuk origin di luar allowlist, atau `Allow-Origin: *` bersama credential.

`GET` sederhana boleh tanpa preflight. Jangan menandai gagal hanya karena `GET /auth/me` tidak punya `OPTIONS`.

#### AUTH-07 — Redirect setelah login menolak tujuan luar

- **Aksi:** Buka `/login?redirect=https://example.com`, login sebagai A. Ulangi dengan `redirect=//example.com` dan `redirect=/\example.com`.
- **UI:** Mendarat di `/dashboard`, tetap di host `localhost:5173`.
- **Lulus:** Tidak ada navigasi ke example.com.
- **Gagal:** Address bar meninggalkan aplikasi.
- **Aksi tambahan:** `/login?redirect=/projects` setelah login membuka `/projects`.

#### AUTH-08 — Logout mencabut cookie dan tidak kembali diam-diam

- **Aksi:** Klik Sign Out.
- **Network:** `POST /api/auth/logout`. `Set-Cookie` mengosongkan `auth_token` (`Max-Age=0`).
- **UI:** Pindah penuh ke `/login`. Tombol Back lalu buka `/dashboard` memanggil `/auth/me` 401 dan tetap di login.
- **Lulus:** Cookie hilang. Dashboard tidak tampil.
- **Gagal:** Cookie tetap ada, atau logout yang gagal di jaringan tetap meninggalkan `auth.user` terisi di halaman workspace. Kode saat ini, bila `POST` gagal, tetap mengosongkan user di klien dan mengarahkan ke login; cookie server mungkin masih ada. Bila itu yang teramati saat jaringan diputus, catat sebagai residual logout-offline, bukan sebagai lulus sesi tercabut.

### 8.2 Analisis AI, timeout 120 detik, dan 409

Konteks kode: `POST /api/projects/:id/analyze` memegang `GET_LOCK('skillproof_project_analyze_<id>', 0)` sampai handler selesai. Klien menolak klik kedua di tab yang sama lewat `analyzing[id]`. Cabang 409 hanya mem-poll bila daftar analisis sebelumnya berhasil dibaca. Poll: `GET /projects/:id/analyses` setiap 5 detik, paling banyak 24 kali, lalu `GET` detail bila `id` analisis baru lebih besar. Timeout Axios panggilan ini 120000 ms. Timeout provider di server 30 detik per percobaan.

Kontrak yang menulis “409 bila analisis ganda dalam 2 menit” tidak sesuai kode. Tidak ada penahan dua menit.

#### AI-01 — Deskripsi kosong tidak memanggil model

- **Aksi:** Buat proyek tanpa deskripsi, buka `/ai-skill-analyzer?project=<id>`.
- **UI:** Tombol “Start AI Analysis” nonaktif. Teks: “Deskripsi proyek kosong atau melebihi 4000 karakter.” Ada tautan “Lengkapi Deskripsi di My Projects”.
- **Network:** Tidak ada `POST .../analyze`.
- **Lulus:** Tombol mati dan tidak ada POST.
- **Rasa:** Peringatan menyebut objek yang kurang (deskripsi) dan langkah berikutnya. Bukan spinner.

#### AI-02 — Satu klik, satu POST, hasil mock masuk antrian

- **Prasyarat:** Suite M, proyek “Proyek E2E” berdeskripsi.
- **Aksi:** Klik “Start AI Analysis” sekali.
- **Network:** `POST /api/projects/<id>/analyze` → 201. Body `data.skills` memuat kandidat yang cocok katalog. Mock selalu mengusulkan JavaScript (skor 75) dan MySQL (skor 70), apa pun isi deskripsi.
- **UI:** Panel berjalan, bila sempat terlihat, menampilkan detik (`<strong>` berisi angka dan `s`), bukan persen. Setelah selesai, status “Sudah dianalisis”. Kartu tinjauan untuk skill yang cocok katalog muncul, dengan kalimat “Hasil AI adalah rekomendasi, bukan sertifikasi kompetensi.”
- **Data:** Satu baris baru `ai_analyses` untuk proyek itu (`status` completed). Skill terkait di `user_skills` berstatus `needs_review`, assessment `review_status = pending`. Skill yang tidak ada di katalog tidak menjadi baris `user_skills`.
- **Pinia:** `analyzing[id]` kosong setelah selesai. `notice.kind === 'done'` dan `notice.title` adalah judul proyek. `skillStore.competencyVersion` naik satu.
- **Lulus:** 201, satu baris analisis, antrian review terlihat, banner selesai menyebut judul proyek.
- **Gagal:** Dua baris `ai_analyses` untuk satu klik. Atau skill langsung `active` tanpa diterima manusia.
- **Rasa:** Tidak ada batang kemajuan. Judul skill di kartu lebih menonjol daripada label “Usulan AI”.

#### AI-03 — Klik ganda di tab yang sama tidak mengirim POST kedua

- **Aksi:** Klik “Start AI Analysis” dua kali secepat mungkin pada proyek yang sama.
- **Network:** Satu `POST .../analyze`.
- **Lulus:** Satu 201, satu baris analisis baru.
- **Gagal:** Dua POST dari tab yang sama.
- **Catatan:** Ini menguji pengawal `analyzing[id]`, bukan kunci server. Kunci server adalah `AI-04`.

#### AI-04 — Dua POST tumpang tindih: satu 201, satu 409 (Suite L)

- **Mengapa bukan klik dua tab:** mock selesai sebelum manusia sempat mengklik tab kedua. Throttle jaringan di browser juga tidak menahan `GET_LOCK`, karena kunci dilepas saat handler server selesai, bukan saat browser selesai mengunduh.
- **Aksi:** Dalam keadaan login di aplikasi, jalankan dua `fetch` bersamaan ke `POST /api/projects/<id>/analyze` dengan `credentials: 'include'` dan body `{}`. Contoh bentuknya cukup `Promise.all` dua panggilan identik dari konsol halaman `localhost:5173`.
- **Network:** Satu respons 201 dan satu respons 409. Body 409 memuat pesan “Analisis untuk proyek ini sedang berjalan. Harap tunggu beberapa saat.”
- **Data:** Tetap satu baris `ai_analyses` baru.
- **Lulus:** Pasangan status 201 dan 409, satu baris.
- **Gagal:** Dua 201, atau 409 padahal tidak ada permintaan yang sedang berjalan.
- **Bukan bagian kasus ini:** loop polling Vue. Itu `AI-05`.

#### AI-05 — Polling setelah 409, sampai hasil atau 24 kali (Suite S)

- **Prasyarat:** Provider yang membuat POST pertama tetap berjalan lebih dari beberapa detik. Tanpa itu, status kasus **NOT VERIFIED**.
- **Aksi:** Tab A mulai analisis. Tab B, pada proyek yang sama, membuka analyzer dan menekan analisis saat tab A masih berjalan.
- **Network tab B:** `POST` → 409, lalu `GET /api/projects/<id>/analyses` berulang kira-kira tiap 5 detik. Saat id maksimum naik, satu `GET /api/projects/<id>/analyses/<id-baru>`.
- **UI tab B:** Panel detik tetap jalan selama `analyzing[id]` ada. Setelah poll dapat hasil, banner “Analisis '<judul>' selesai — Tinjau hasil →”.
- **Lulus:** 409 diikuti poll yang berhenti pada analisis baru, tanpa POST kedua yang 201.
- **Gagal:** Poll mengambil analisis lama (id tidak naik) dan menampilkannya sebagai hasil baru. Atau poll lebih dari 24 putaran.
- **Jika baseline riwayat gagal dimuat** (GET analyses sebelum POST gagal): tidak ada poll. Pesan yang harus muncul: “Analisis sedang berjalan di server. Silakan muat ulang riwayat dalam beberapa saat.” Status kesalahan 409.
- **Jika 24 putaran habis tanpa id baru:** pesan “Analisis masih diproses. Muat ulang riwayat beberapa saat lagi.” dan banner gagal. Tidak ada klaim selesai.

Identitas hasil poll adalah “id analisis lebih besar dari id maksimum yang terlihat sebelum POST”. Bila dua klien menunggu proyek yang sama, keduanya dapat menempel pada baris yang sama. Itu perilaku kode hari ini (`A-12` di postmortem). Jangan menandai gagal hanya karena kedua tab menampilkan satu hasil yang sama, selama tidak ada dua insert.

#### AI-06 — Timer jujur dan batas 120 detik (Suite S)

- **Aksi:** Mulai analisis yang lebih lama dari 20 detik, atau — untuk batas klien — blokir respons sampai Axios memutus di 120 detik. Jangan memalsukan persen di laporan.
- **UI pada detik berjalan:**
  - 0–5: “Mengirim proyek ke AI…”
  - 6–20: “Mengekstrak kandidat skill dari deskripsi & bukti…”
  - di atas 20: “Provider AI lambat; sistem mencoba ulang otomatis (maks. ~90 detik)…”
  - angka di panel sama dengan detik dinding sejak `analyzing[id]` diset, boleh meleset 1 detik.
- **Topbar:** “AI menganalisis 1 proyek…” Penghitung naik bila dua proyek berbeda dianalisis bersamaan.
- **Pindah ke `/dashboard` saat masih berjalan:** pill tetap ada. Tidak ada progress bar di DOM (tidak ada elemen yang lebarnya mengikuti persen).
- **Timeout klien (120 detik, tidak ada respons):** status kesalahan 0, kalimat “Server tidak merespons dalam batas waktu. Coba lagi.” Tombol “Muat ulang riwayat” untuk status 0. Banner gagal menyebut judul proyek.
- **Timeout server (provider abort 30 detik, setelah percobaan ulang Gemini):** HTTP 504, pesan mengandung “batas waktu”. Tombol “Coba lagi”, bukan “Muat ulang riwayat”.
- **Lulus:** detik nyata, salinan sesuai ambang, 504 dan timeout klien tidak tertukar.
- **Gagal:** persen, batang, atau kalimat “selesai” saat permintaan gagal.
- **Di Suite M:** panel boleh hanya berkedip di bawah 1 detik. Cukup pastikan tidak ada persen. Ambang 5 detik dan 20 detik tetap **NOT VERIFIED**.

Kalimat “mencoba ulang otomatis” benar untuk Gemini (paling banyak 2 ulang). Untuk `openai` tidak ada loop ulang di `OpenAICompatibleProvider`. Bila Suite S memakai OpenAI dan detik melewati 20, catat kalimat itu sebagai residual kejujuran salinan, bukan sebagai bukti retry.

#### AI-07 — Banner mengambang bertahan di navigasi SPA, hilang saat reload

- **Prasyarat:** `AI-02` baru saja sukses, banner masih terlihat.
- **Aksi:** Pindah ke `/skill-profile` lewat menu. Banner masih ada. Klik badan banner.
- **UI:** Pindah ke `/ai-skill-analyzer?project=<id proyek notice>`. Banner hilang (klik juga men-dismiss).
- **Ulangi sukses lain, klik ikon tutup:** banner hilang, rute tidak berubah.
- **Reload penuh:** banner tidak kembali (state Pinia tidak disimpan).
- **Lulus:** bertahan antar halaman workspace, hilang setelah dibuka, ditutup, atau di-reload.
- **Gagal:** banner hanya ada di halaman analyzer, atau muncul lagi setelah reload tanpa analisis baru.
- **Rasa:** sukses dan gagal terbedakan (`is-done` vs `is-error`). Teks memuat judul proyek, bukan “Analisis selesai” tanpa objek.

Halaman yang tidak memakai `WorkspaceLayout` (landing, login, register, `/p/:slug`) memang tidak menampilkan banner.

#### AI-08 — 503 bila kunci provider tidak ada

- **Aksi:** Hanya bila penguji boleh menyalakan backend dengan `AI_PROVIDER=gemini` atau `openai` dan tanpa `AI_API_KEY`. Jangan melakukan ini di mesin yang sedang memakai kunci sungguhan.
- **Network:** `POST .../analyze` → 503, pesan bahwa `AI_API_KEY` tidak tersedia.
- **UI:** pesan itu tampil. Tidak ada tombol “Coba lagi” untuk 503 (tombol ulang disembunyikan untuk 400 dan 503). Tombol analisis aktif kembali.
- **Lulus:** 503, tidak ada baris `ai_analyses` baru, tidak ada assessment baru.
- **Bila lingkungan mock:** **NOT VERIFIED**. Mock tidak membaca kunci.

### 8.3 Tinjauan manusia (accept / reject)

Konteks kode: kartu membaca `skills.reviewing[id]`. Begitu handler mulai, tombol “Tolak” dan “Terima” nonaktif dan label menjadi “Memproses…”. Server menolak assessment yang `review_status`-nya bukan `pending` dengan 400. `fetchUserSkills` dan `fetchPendingAssessments` memakai token urutan (`userSkillsSeq`, `pendingAssessmentsSeq`). Accept yang sukses tidak memanggil `fetchPendingAssessments`; ia menghapus kartu secara lokal. Accept yang 400 memanggil ulang antrian.

#### HITL-01 — Terima tanpa koreksi

- **Prasyarat:** Satu kartu pending dari `AI-02`, level dan skor tidak diubah, catatan kosong.
- **Aksi:** Klik “Terima” sekali.
- **Network:** `POST /api/user-skills/assessments/<id>/accept` dengan body `{}` → 200.
- **Data:** assessment itu `accepted`. `user_skills` skill yang sama `active`, level dan skor sama dengan usulan (intermediate / 75 untuk JavaScript mock).
- **UI:** kartu hilang dari antrian. Tidak ada kartu kembar.
- **Pinia:** `competencyVersion` naik. `reviewing[id]` kembali kosong.
- **Lulus:** satu POST, skill aktif, kartu hilang.
- **Rasa:** “Terima” terisi, “Tolak” berbatas. Disclaimer tetap terbaca sebelum klik.

#### HITL-02 — Terima dengan koreksi, dan tolak kartu lain

- **Aksi terima:** Ubah level ke `beginner`, skor ke 40, isi catatan, klik “Terima”.
- **Network:** body memuat `proficiency_level`, `score`, dan `notes`. Bukan `{}`.
- **Data:** nilai tersimpan adalah koreksi pengguna, bukan angka model.
- **Aksi tolak:** Pada kartu lain, klik “Tolak” dengan catatan “bukti belum cukup”.
- **Network:** `POST .../reject` body `{ notes: "bukti belum cukup" }`.
- **Data:** assessment `rejected`. Bila tidak ada assessment `accepted` lain untuk skill itu, `user_skills.status` menjadi `rejected` dan skill tidak muncul sebagai kompetensi aktif. Skill `rejected` tidak ikut ke portofolio publik (`PUB-03`).
- **Lulus:** koreksi yang dikirim adalah nilai form. Tolak tidak meninggalkan skill `active` bila tidak ada penerimaan lain.
- **Gagal:** body koreksi kosong padahal level diubah. Atau skill yang ditolak tetap di daftar aktif.

Peringatan kuning hanya muncul bila kartu membawa `current_active_level`. Teksnya menyebut level dan skor aktif yang akan diganti. Bila tidak ada skill aktif, peringatan itu tidak boleh muncul.

#### HITL-03 — Klik ganda pada kartu yang sama

- **Aksi:** Klik “Terima” dua kali sangat cepat pada satu kartu.
- **Network yang lulus:** satu POST 200. Tombol sudah nonaktif sebelum klik kedua diproses.
- **Yang masih lulus bila dua POST terkirim:** POST kedua 400, pesan bahwa assessment sudah ditinjau. Kartu tidak kembali sebagai pending setelah refetch. Tidak ada dua skill aktif untuk skill yang sama.
- **Gagal:** dua 200, atau kartu tetap pending, atau dua baris `user_skills` aktif untuk skill yang sama.

#### HITL-04 — Dua kartu berbeda, respons daftar yang lambat tidak boleh menghapus skill yang baru diterima

- **Aksi:** Throttle “Slow 3G” pada `GET /api/user-skills`. Terima kartu A, lalu segera terima kartu B, sebelum GET daftar skill yang dipicu A selesai.
- **UI setelah keduanya selesai:** A dan B hilang dari antrian. Skill Profile menampilkan keduanya sebagai aktif.
- **Reload `/skill-profile`:** keduanya masih ada (bukti bahwa ini bukan hanya optimistik di memori).
- **Lulus:** tidak ada skill yang “hilang lalu baru muncul setelah reload”. Token `userSkillsSeq` membuang respons GET yang lebih lama.
- **Gagal:** salah satu skill absen sampai reload. Itu regresi A-3.

#### HITL-05 — GET antrian yang sudah di jalan dapat mengembalikan kartu yang baru diterima

- **Ini residual, bukan regresi baru.** Accept tidak menaikkan `pendingAssessmentsSeq`.
- **Aksi:** Throttle `GET /api/user-skills/assessments`. Masuk ke analyzer supaya fetch antrian dimulai. Sebelum responsnya tiba, terima satu kartu (butuh kartu yang sudah ada di memori).
- **Amati:** bila respons GET lama tiba belakangan dan masih memuat kartu itu, kartu dapat muncul lagi walau server sudah `accepted`.
- **Nilai:** bila kartu kembali, catat **FAIL terhadap invariant “antrian tidak mundur”** dan tandai penyebab yang sudah dikenal (accept tidak menaikkan token antrian). Jangan menulis PASS. Bila kartu tidak kembali, PASS.
- **Pemulihan yang boleh dicoba penguji:** klik Terima lagi. Server menjawab 400 dan klien me-refetch. Kartu harus hilang setelah itu. Catat apakah pemulihan itu terjadi.

#### HITL-06 — Hapus skill saat daftar sedang dimuat (residual R-2)

- **Aksi:** Throttle `GET /api/user-skills`. Buka Skill Profile (fetch dimulai). Hapus satu skill sebelum GET itu selesai, dan biarkan GET selesai belakangan.
- **Invariant produk:** skill yang sudah dihapus tidak muncul lagi.
- **Perilaku kode hari ini:** mutasi `removeSkill` tidak menaikkan `userSkillsSeq`, jadi respons lama boleh menulis daftar yang masih memuat skill itu.
- **Nilai:** bila skill kembali, **FAIL invariant**, label `R-2`, bukan lulus. Reload harus menampilkan keadaan server (skill tetap terhapus). Bila skill tidak kembali, PASS.

### 8.4 Cache rekomendasi

Konteks kode: `GET /api/career-targets/:id/recommendations` (timeout 120 detik) disimpan di Pinia dengan kunci `competencyVersion` + `targetRevision[id]`. Halaman kursus dan halaman proyek membaca entri yang sama. Keduanya memanggil `fetchRecommendations` saat mount dengan `force: false`. Tombol “Muat Ulang Rekomendasi (AI)” memakai `force: true`.

`updateTarget` dan `deleteTarget` menaikkan revisi dan langsung menghapus entri cache. `createTarget` tidak menaikkan revisi target lain. Menaikkan `competencyVersion` tidak menghapus objek cache; panggilan berikutnya yang melihat versi berbeda akan melewatkan cache dan meminta ulang. Respons yang tiba setelah versi berubah tidak ditulis ke cache.

Halaman tidak membandingkan versi saat menggambar. Ia menampilkan `recommendations[id].data` apa adanya. Karena pindah rute menghancurkan view, jalur browser biasa (pergi mengubah skill, lalu kembali) memanggil fetch lagi. Residual “tidak ada refetch otomatis” hanya terlihat bila versi naik sementara halaman rekomendasi tetap terpasang. Tidak ada kontrol di halaman itu yang menaikkan versi. Kasus di bawah menguji jalur yang benar-benar bisa dilakukan pengguna.

#### CACHE-01 — Dua halaman berbagi satu respons

- **Aksi:** Buka `/recommendations`. Catat satu `GET .../recommendations`. Lalu buka `/courses` tanpa mengubah skill atau target.
- **Network:** tidak ada GET rekomendasi kedua.
- **UI:** kedua halaman menampilkan judul target yang sama. Kursus membaca `courses`, proyek membaca `projects`, dari payload yang sama.
- **Lulus:** satu GET untuk dua halaman.
- **Gagal:** GET kedua padahal versi dan revisi tidak berubah.
- **Rasa:** judul halaman (“Project Recommendations” / padanan kursus) lebih besar daripada judul kartu. Tiap kartu proyek punya satu tombol primer “Kerjakan Proyek Ini”.

#### CACHE-02 — Ubah skill, kembali, harus ada GET baru

- **Aksi:** Setelah `CACHE-01`, terima atau tambah satu skill aktif. Kembali ke `/recommendations`.
- **Network:** `GET .../recommendations` baru.
- **Pinia:** entri yang dipakai punya `version` sama dengan `competencyVersion` yang baru.
- **Lulus:** GET baru terjadi. Kartu yang terlihat sesuai body GET yang baru, bukan body GET `CACHE-01`.
- **Gagal:** tidak ada GET, dan kartu identik dengan respons lama, padahal versi sudah naik.

`competencyVersion` kembali ke 0 pada reload penuh. Reload juga harus menghasilkan GET baru. Itu bukan bukti invalidasi versi; itu bukti cache tidak dipersistensi. Catat terpisah, jangan dicampur dengan lulus `CACHE-02`.

#### CACHE-03 — Ubah isi target menghapus cache sebelum GET berikutnya

- **Aksi:** Di Skill Gap, ubah kriteria target yang sedang dipilih (simpan perubahan yang benar-benar `PUT`). Buka lagi `/recommendations`.
- **Network:** satu GET baru.
- **Pinia:** `targetRevision[id]` naik. Sebelum GET baru selesai, entri lama target itu sudah tidak ada (`clearRecommendation`).
- **Lulus:** revisi naik, GET baru, UI menunggu (“Menyusun rekomendasi AI…”) bila data lama sudah dibuang, lalu menampilkan body baru.
- **Gagal:** kartu lama tetap tampil dan tidak ada GET.

Hapus target lain yang pernah dibuka: entri cache id itu hilang. Target yang masih ada tidak kehilangan cache hanya karena target lain dihapus.

#### CACHE-04 — Muat ulang memaksa GET walau versi sama

- **Aksi:** Di `/recommendations`, tanpa mengubah apa pun, klik “Muat Ulang Rekomendasi (AI)”.
- **Network:** satu GET baru, padahal `CACHE-01` sudah mengisi cache.
- **UI:** tombol nonaktif selama `recLoading` ada. Teks bila data lama masih ada: “Memuat ulang rekomendasi AI…”.
- **Lulus:** GET terjadi. Versi tidak wajib naik.
- **Gagal:** klik tidak menghasilkan GET.

#### CACHE-05 — Respons yang terlambat tidak menimpa versi yang lebih baru

- **Aksi:** Slow 3G. Buka `/recommendations` supaya GET #1 berangkat. Sebelum selesai, pindah ke Skill Profile, tambah atau terima skill (versi naik), lalu kembali ke `/recommendations` (GET #2).
- **Lulus:** UI akhir sama dengan body GET #2. GET #1, bila tiba belakangan, tidak mengganti kartu menjadi payload lama. Vue DevTools: `recommendations[id].version` sama dengan versi saat GET #2 dikirim.
- **Gagal:** kartu berkedip balik ke payload GET #1 setelah GET #2 sudah tampil.
- **Bila throttle tidak bisa diatur:** **NOT VERIFIED**. Jangan mengisi PASS.

#### CACHE-06 — Kesalahan yang bisa diulang vs target tanpa kriteria

- **400** (target tanpa kriteria skill): teks server, tombol “Tambah kriteria skill” ke `/skill-gap-analysis`. Bukan “Coba lagi”.
- **429, 502, 503, 504, atau status 0:** tombol “Coba lagi” yang memanggil muat ulang paksa.
- **`status === 'goal_reached'`:** judul “Selamat! Seluruh kriteria terpenuhi”, bukan kisi kartu kosong. Dua tindakan: “Perbarui Progres” dan “Bangun Portofolio”.
- **Tidak ada target:** “Buat target karier terlebih dahulu” dan tombol “Buka Skill Gap Analysis”.
- **Lulus:** tiga keadaan itu tidak memakai kalimat yang sama.
- **Gagal:** kisi kartu kosong tanpa penjelasan, atau tombol ulang pada 400.

Di mock, body rekomendasi proyek memuat judul tetap “Modern Web Development with React” dan “E-Commerce Product Catalog & Analytics” bila prompt melewati cabang rekomendasi. Itu fixture, bukan bukti bahwa model membaca target pengguna. Suite M boleh memakai fixture ini untuk prefill. Jangan menulis bahwa rekomendasi “relevan dengan target”.

### 8.5 “Kerjakan Proyek Ini”

Konteks kode: tombol hanya mengirim `draftTitle` dan `draftDescription` ke rute `MyProjects`. Bukti yang disarankan model **tidak** disalin ke form. `myProjectView` membuka modal lalu `router.replace` ke `/projects` tanpa query.

#### PREFILL-01 — Query mengisi form, lalu URL dibersihkan

- **Aksi:** Di kartu rekomendasi, klik “Kerjakan Proyek Ini”.
- **URL sesaat:** `/projects?draftTitle=...&draftDescription=...` (nilai ter-encode).
- **UI:** modal tambah proyek terbuka. Judul sama dengan judul kartu, dipotong 200 karakter. Deskripsi sama dengan deskripsi kartu, dipotong 4000 karakter. Baris bukti satu, kosong. URL repositori dan live kosong.
- **URL setelah modal terbuka:** `/projects` tanpa query.
- **Lulus:** isian sesuai kartu, bukti tidak ikut terisi, query hilang sehingga reload tidak membuka modal lagi.
- **Gagal:** `suggested_evidences` menjadi baris bukti. Atau query tetap di address bar.
- **Rasa:** catatan kaki halaman rekomendasi tetap benar: “Memilih proyek akan membuka form Tambah Proyek dengan judul dan deskripsi terisi.” Tidak menjanjikan bukti terisi.

#### PREFILL-02 — URL bukti dan tautan proyek

Isi form yang sudah ter-prefill, lalu simpan.

| Isian | Hasil yang lulus | Permintaan |
|---|---|---|
| Bukti kosong (tanpa judul dan tanpa URL) | Diabaikan, simpan tetap jalan | `evidences: []` bila tidak ada baris lain |
| `https://example.com/repo` pada repositori | Diterima | `POST /api/projects` 201 |
| `http://example.com/live` pada live | Diterima | ikut body |
| `javascript:alert(1)` pada bukti | Form menolak. Kalimat mengandung “http/https” | tidak ada POST |
| `data:text/html,hi` | Ditolak yang sama | tidak ada POST |
| `ftp://example.com/file` | Ditolak | tidak ada POST |
| URL bukti sah tanpa judul | Ditolak, “judul” | tidak ada POST |
| 11 baris bukti terisi | Tombol tambah baris nonaktif di 10. Bila tetap terkirim, “Maksimal 10 bukti pendukung.” | tidak ada POST untuk 11 |

- **Gagal:** POST berangkat dengan skema selain `http` atau `https`.
- **Data setelah 201:** baris `projects` milik A, dan `project_evidences` hanya untuk URL yang lolos.

#### PREFILL-03 — Judul dan deskripsi wajib tetap berlaku pada draft

- **Aksi:** Hapus judul di modal yang ter-prefill, simpan.
- **UI:** “Judul wajib diisi (maksimal 200 karakter).” Tidak ada POST.
- **Aksi:** judul ada, deskripsi dihapus.
- **UI:** “Deskripsi wajib diisi.” Tidak ada POST.

#### PREFILL-04 — Tanggal terbalik

- **Aksi:** tanggal selesai lebih awal dari tanggal mulai, URL lain sah.
- **UI:** “Tanggal selesai tidak boleh sebelum tanggal mulai.” Tidak ada POST.

#### PREFILL-05 — Draft tidak menimpa proyek yang sedang diedit

- **Aksi:** buka edit proyek yang sudah ada. Di tab lain, atau setelah menutupnya, klik “Kerjakan Proyek Ini” lagi.
- **Lulus:** modal yang terbuka dari query adalah mode tambah (bukan menyimpan ke id lama). Simpan memanggil `POST /api/projects`, bukan `PUT` ke proyek lama.
- **Gagal:** judul rekomendasi menimpa proyek lama.

### 8.6 Portofolio dan berbagi publik

Konteks kode: `save()` membuang `is_published` dari body. Publikasi hanya `PATCH .../sharing`. `GET /api/public/portfolios/:slug` mengembalikan 404 dengan pesan “Portofolio publik tidak ditemukan.” baik slug tidak ada maupun `is_published` bukan 1. View publik menolak slug yang tidak cocok dengan `^[a-z0-9]+(?:-[a-z0-9]+)*$` **sebelum** meminta API, dan menampilkan “Portofolio tidak ditemukan atau belum dipublikasikan.” `encodeURIComponent` tidak mengubah `.`; regex di view adalah pengawal utama.

#### PUB-01 — Draf AI tidak tersimpan sendiri

- **Prasyarat:** A punya sedikitnya satu proyek dan satu skill aktif. Tanpa itu generator dapat 422.
- **Aksi:** di `/portfolio`, buat draf.
- **Network:** `POST /api/portfolios/generate` → 200, timeout klien 120 detik. Tidak ada `POST /api/portfolios` sampai pengguna menyimpan.
- **Mock:** model mengusulkan `selected_project_ids` 1 dan 2 serta slug `ahmad-fauzi-portfolio`. Server hanya memakai id yang benar-benar milik A. Bila tidak ada yang cocok, draf jatuh ke semua proyek A. Slug yang lolos `validateSlug` dipakai; bila tidak, server mengganti dengan slug dari nama plus empat digit.
- **Reload sebelum simpan:** draf hilang dari form.
- **Lulus:** generate tidak menciptakan baris `portfolios`.
- **Gagal:** baris portofolio muncul sebelum klik simpan.

#### PUB-02 — Simpan konten tidak mengubah publikasi (D-11)

- **Aksi:** simpan portofolio pertama kali.
- **Network:** `POST /api/portfolios`. Body **tidak** memuat `is_published`.
- **Data:** baris baru, `is_published` 0 (atau false di JSON pembacaan).
- **Aksi:** ubah judul, simpan lagi sambil memastikan UI tidak mengirim toggle.
- **Network:** `PUT /api/portfolios/<id>` tanpa `is_published`.
- **Data:** `is_published` tetap 0.
- **Lulus:** kedua body tanpa field itu, flag tetap tidak publik.
- **Gagal:** field ikut terkirim, atau flag menjadi 1 karena simpan judul.

Tombol dan salinan publikasi yang sudah ada: “Hanya skill berstatus aktif yang tampil di halaman publik.” Saat toggle menyala, pesan sukses menyebut hal yang sama. Toggle memanggil `PATCH` dengan `{ is_published: true/false }` saja pada percobaan ini.

#### PUB-03 — Halaman publik hanya saat dipublikasikan, dan hanya skill aktif

- **Aksi:** salin URL `/p/<slug>` saat masih privat. Buka di jendela penyamaran.
- **Network:** `GET /api/public/portfolios/<slug>` → 404, body `message` “Portofolio publik tidak ditemukan.”
- **UI:** “Portofolio tidak ditemukan atau belum dipublikasikan.”
- **Aksi:** kembali sebagai A, nyalakan publikasi, buka URL yang sama di penyamaran.
- **Network:** 200.
- **Body 200 tidak boleh memuat:** `user_id`, email akun (`users.email`), `password_hash`, skill `needs_review`, skill `rejected`.
- **Body 200 boleh memuat:** nama, `avatar_url`, bio publik (`custom_bio` atau bio profil), proyek milik A, skill `active`, `public_email` hanya bila diisi di sharing.
- **Lulus:** 404 saat privat, 200 saat publik, allowlist field seperti di atas.
- **Gagal:** 200 saat privat, atau email login muncul di JSON publik.

Matikan publikasi lagi. URL yang sama kembali 404. Tidak ada cache HTTP yang menampilkan 200 lama; bila browser menampilkan sisa, pakai reload yang melewati cache dan catat header. Yang dinilai adalah respons jaringan yang baru.

#### PUB-04 — Slug privat dan slug acak tidak bisa dibedakan

- **Aksi:** catat body mentah (status, `message`, kunci JSON) untuk slug privat milik A dan untuk slug `tidak-ada-sama-sekali` yang lolos pola (huruf kecil, panjang ≥ 3).
- **Lulus:** status sama (404), `message` sama, himpunan kunci JSON sama. Tidak ada field `reason` atau `exists`.
- **Gagal:** salah satu menjawab 403, 401, atau pesan yang menyebut “belum dipublikasikan” di **API** sementara yang lain berkata “tidak ditemukan”.
- **Bukan gagal:** UI memakai satu kalimat yang menggabung kedua sebab. API memakai kalimat lain. Yang wajib identik adalah pasangan API–API dan pasangan UI–UI.
- **Bukan gagal:** slug tidak valid gagal di klien tanpa menunggu jaringan, sedangkan slug privat menunggu 404. Beda waktu itu side channel yang diketahui. Jangan menandai FAIL hanya karena yang satu instan. Tandai observasi di laporan.

Sebagai B yang login, `GET` slug privat A tetap 404 yang sama. Endpoint publik tidak memakai sesi untuk “membuka milik sendiri”.

#### PUB-05 — Slug yang berbahaya tidak menjadi permintaan API

Buka langsung di address bar, masing-masing di halaman baru:

| URL | Permintaan API | UI |
|---|---|---|
| `/p/..` | tidak ada | kalimat tidak ditemukan yang sama |
| `/p/../../auth/me` | tidak ada | kalimat yang sama |
| `/p/Foo` (huruf besar) | tidak ada | kalimat yang sama |
| `/p/a` (satu karakter, lolos regex klien) | boleh ada `GET` | 404 API bila tidak ada baris, UI kalimat yang sama |
| `/p/admin` | boleh ada `GET` | 404 bila tidak dipublikasikan. `admin` ditolak saat **menyimpan** slug, bukan saat membaca |

- **Lulus:** tiga baris pertama tanpa permintaan. Tidak ada `GET /api/auth/me` yang berasal dari slug.
- **Gagal:** ada permintaan ke `/api/public/portfolios/..` atau ke path di luar `/api/public/portfolios/<satu segmen>`.
- **Catatan A-2:** bila suatu pemanggil di masa depan melewatkan regex, `encodeURIComponent('..')` tetap `..`. Kasus ini gagal bila permintaan itu muncul dari halaman publik hari ini.

Ganti slug cepat (`/p/aaaa` lalu `/p/bbbb` sebelum respons pertama): judul dokumen dan isi halaman harus milik slug terakhir (`loadSeq`). Isi slug pertama tidak boleh menetap.

#### PUB-06 — Avatar publik jatuh ke inisial

- **Aksi:** publikasikan portofolio pemilik yang `avatar_url`-nya null, lalu yang URL-nya `https://example.com/avatar.png` yang sengaja 404, lalu — lewat profil — coba simpan `javascript:alert(1)` (harus tertolak di `ONB-04` sebelum sempat tersimpan).
- **UI publik:** tanpa URL http(s) yang lolos `isHttpUrl`, yang tampil adalah inisial nama, bukan gambar rusak dan bukan `src` kosong yang meminta halaman saat ini.
- **Gambar yang memuat lalu error:** halaman publik saat ini tidak memasang handler `@error`. Bila browser menampilkan ikon rusak untuk URL https yang 404, catat sebagai residual (fallback hanya menolak skema, tidak menolak berkas yang gagal dimuat). Jangan menandai PASS untuk “tidak pernah ada ikon rusak” pada halaman publik.
- **Lulus:** `javascript:` dan `data:` tidak pernah menjadi `src`. Null menjadi inisial.

#### PUB-07 — Dua makna 409 portofolio

- **Aksi 1:** simpan portofolio kedua kali lewat `POST` (bukan PUT), bila UI masih bisa memaksa POST. Jalur UI normal setelah `hasPortfolio` adalah PUT. Bila UI tidak pernah POST kedua, tandai cabang ini **NOT VERIFIED** lewat UI dan jangan memalsukan permintaan.
- **Pesan server bila POST kedua terjadi:** 409, “Pengguna sudah memiliki portofolio. Silakan perbarui portofolio yang sudah ada.”
- **Aksi 2:** dua akun memakai slug yang sama saat menyimpan atau saat mengubah sharing.
- **Pesan:** 409, mengandung slug dan “sudah digunakan”.
- **Lulus:** kedua 409 bisa dibedakan dari teksnya.
- **Residual:** tidak ada `code` mesin (`PORTFOLIO_EXISTS` / `SLUG_TAKEN`). Jangan menandai gagal hanya karena kode mesin absen. Tandai gagal bila UI menukar kedua pesan.

#### PUB-08 — Sibuk tidak menumpuk simpan dan generate

- **Aksi:** saat generate masih berjalan, klik simpan dan toggle publikasi.
- **Lulus:** tidak ada POST/PUT/PATCH kedua sampai generate selesai (`isBusy`).
- **Gagal:** dua generate paralel atau simpan yang berangkat di tengah generate.
- **Di mock generate sangat singkat.** Bila klik tidak sempat tumpang tindih, **NOT VERIFIED**, bukan PASS.

### 8.7 Onboarding dan profil

Konteks kode: guard mengirim setiap rute `requiresAuth` ke `CompleteProfile` bila bio kosong dan dismiss belum dilakukan. Dismiss hanya memori. Reload menghidupkan guard lagi. “Lewati untuk Sekarang” tidak memanggil `PUT /api/profile`.

#### ONB-01 — Daftar baru tidak bisa diam-diam masuk dashboard

- **Aksi:** selesaikan `AUTH-02`. Coba buka `/dashboard` sebelum mengisi bio dan sebelum melewati.
- **UI:** tetap atau kembali ke `/complete-profile`.
- **Lulus:** dashboard tidak tergambar sebagai halaman aktif.
- **Rasa:** judul “Complete Your Profile”. Satu tombol primer “Simpan Profil”. “Lewati untuk Sekarang” sekunder. Petunjuk avatar menyebut http/https.

Residual R-1: prop `active` pada halaman ini adalah `my-profile`, sedangkan kunci menu adalah `profile`. Item “My Profile” **tidak** menyala. Kasus `UI-03` mencatatnya. Jangan menandai `ONB-01` gagal hanya karena highlight hilang.

#### ONB-02 — Simpan bio melepaskan guard

- **Aksi:** nama 2–100 karakter, bio non-kosong, avatar kosong, simpan.
- **Network:** `PUT /api/profile` → 200. Body tanpa `avatar_url` yang bukan null, atau `avatar_url: null`.
- **UI:** pindah ke `/dashboard`. Buka `/projects`. Tidak dilempar lagi ke complete-profile.
- **Reload:** tetap di halaman yang dibuka, bio masih ada (`AUTH-03`).
- **Lulus:** 200 dan guard diam.
- **Gagal:** bio tersimpan tetapi setiap navigasi kembali ke complete-profile.

Dari `/my-profile`, tombol edit membuka `/complete-profile?from=my-profile`. Simpan atau lewati dari sana kembali ke `/my-profile` (juga bila query-nya `returnTo=my-profile`). Query lain diabaikan dan tujuan menjadi `/dashboard`. Tidak ada open redirect lewat query ini.

#### ONB-03 — Lewati bertahan di tab, tidak bertahan di reload

- **Aksi:** akun baru, atau akun yang bio-nya dikosongkan lewat simpan profil (`bio` null) bila UI mengizinkan. Di complete-profile klik “Lewati untuk Sekarang”.
- **Network:** tidak ada `PUT /api/profile` pada klik lewati.
- **UI:** `/dashboard` terbuka. Menu ke `/projects` tetap terbuka selama tab tidak di-reload.
- **Reload `/projects`:** kembali ke `/complete-profile`.
- **Lulus:** lewati bersifat satu muatan halaman. Tidak ada kunci `localStorage` atau `sessionStorage` baru (aplikasi saat ini tidak memakai keduanya).
- **Gagal:** lewati menulis bio diam-diam, atau lewati tetap berlaku setelah reload.

#### ONB-04 — URL avatar

| Nilai | UI sebelum kirim | Network |
|---|---|---|
| kosong | boleh disimpan | `avatar_url` null atau field kosong yang server simpan sebagai null |
| `https://example.com/a.png` | pratinjau memakai URL itu | PUT 200, nilai tersimpan |
| `http://example.com/a.png` | pratinjau ada | 200 |
| `javascript:alert(1)` | “URL avatar harus memakai protokol http atau https.” Inisial, bukan gambar | tidak ada PUT |
| `data:image/png;base64,a` | kalimat yang sama | tidak ada PUT |
| URL http(s) lebih dari 255 karakter | “URL avatar maksimal 255 karakter.” | tidak ada PUT |
| URL https yang 404 berkasnya | inisial setelah `@error` | boleh sudah tersimpan; yang dinilai pratinjau |

- **Lulus:** skema selain http/https tidak pernah menjadi `src` dan tidak pernah terkirim.
- **Gagal:** ada permintaan PUT dengan `javascript:` atau `data:`.
- **Nama:** kurang dari 2 atau lebih dari 100 karakter ditolak di klien dengan “Nama harus 2 hingga 100 karakter.”
- **Bio:** di atas 1000 karakter ditolak di klien. Penghitung `n/1000` mengikuti isi yang di-trim.

#### ONB-05 — Server tetap menolak avatar yang lolos klien secara salah

Hanya bila ada cara mengirim PUT tanpa form (konsol `fetch` dengan credential, sekali). Body `avatar_url` = `javascript:alert(1)`.

- **Lulus:** 400, nilai di database tidak berubah.
- **Bila tidak dilakukan:** **NOT VERIFIED**. Jangan menganggap validasi klien cukup sebagai bukti validasi server.

#### ONB-06 — Tamu yang sudah login tidak melihat form daftar

- **Aksi:** dalam keadaan login, buka `/register` dan `/login?redirect=/skill-profile`.
- **UI:** `/register` pergi ke `/dashboard` (tidak ada query redirect). `/login?redirect=/skill-profile` pergi ke `/skill-profile`.
- **Lulus:** form kredensial tidak menjadi halaman yang ditinggali.

### 8.8 Transisi provider dan parser

Tiga parser tidak sama. Kasus ini tidak lulus hanya karena mock mengembalikan JSON bersih.

| Modul | Pagar yang dikupas | Bila parse gagal |
|---|---|---|
| Analisis proyek | awalan ` ```json `, awalan ` ``` `, akhiran ` ``` ` | HTTP **500**, pesan “Respons provider AI bukan format JSON yang valid.” Bukan 502 |
| Rekomendasi | kupas yang sama dengan analisis | HTTP **502**, pesan “Respons dari provider AI tidak memenuhi format atau kriteria validasi.” |
| Draf portofolio | awalan ` ```json ` dan akhiran ` ``` ` saja. Awalan ` ``` ` tanpa kata json **tidak** dikupas | HTTP **502**, pesan “Respons AI tidak dalam format JSON yang valid.” |

Gemini: timeout 30 detik per percobaan, paling banyak 2 ulang. 429 diulang dengan jeda `1000 * nomor percobaan` sebelum menyerah. OpenAI-compatible: satu percobaan, tanpa ulang 429. Mock: tidak memanggil jaringan, tidak 429, tidak timeout.

Suite S membutuhkan stub yang bisa diatur, atau izin Owner untuk provider sungguhan. Stub bukan bagian repo. Bila tidak ada, seluruh `PROV-*` kecuali catatan mock di `PROV-06` adalah **NOT VERIFIED**.

#### PROV-01 — Pagar di awal string (Suite S)

Fixture yang dikembalikan provider, tanpa teks sebelum pagar:

1. ` ```json\n{"summary":"Ringkas","feedback":"Masukan","skills":[]}\n``` `
2. ` ```\n{"summary":"Ringkas","feedback":"Masukan","skills":[]}\n``` `

- **Analisis, kedua fixture:** 201, bukan 500.
- **Rekomendasi, kedua fixture:** bukan 502 karena pagar. (Boleh gagal kemudian karena skema rekomendasi; itu kasus lain. Yang ditolak adalah 502 “bukan format JSON” pada fixture yang isinya JSON rekomendasi valid.)
- **Portofolio, fixture 1:** bukan 502 parse, bila JSON di dalamnya memenuhi parser portofolio.
- **Portofolio, fixture 2:** 502 parse. Ini beda dari analisis. Lulus berarti beda itu memang terjadi, bukan berarti produk ideal.

#### PROV-02 — Teks sebelum pagar (Suite S)

Fixture: `Berikut JSON:\n` + pagar `json` + objek valid.

- **Lulus untuk perilaku kode hari ini:** analisis 500, rekomendasi 502, portofolio 502. Tidak ada baris `ai_analyses` baru pada 500 analisis.
- **Jangan** menandai gagal hanya karena produk belum mengupas pembuka. Itu perilaku yang diuji. Council yang memutuskan apakah perilaku ini cukup.

#### PROV-03 — Skema tidak lengkap (Suite S)

- Analisis tanpa `summary` (JSON valid): 500, pesan ringkasan tidak valid. Tidak ada assessment baru.
- Rekomendasi yang JSON-nya valid tetapi gagal aturan isi (URL di luar allowlist diganti basis portal, bukan serta-merta 502): catat body. 502 hanya bila parser melempar status 502.
- Portofolio JSON `{}`: tidak 500 mentah. Slug dan daftar proyek jatuh ke fallback milik pengguna (semua proyek, sampai 8 skill aktif) selama parse lolos. Bila parse tidak lolos, 502.

#### PROV-04 — 429 dan timeout (Suite S)

- **Gemini 429 pada percobaan pertama lalu sukses:** pengguna melihat satu klik dan satu respons akhir. Di jaringan server (bukan di Network browser) boleh ada lebih dari satu panggilan provider. Browser tetap satu `POST`.
- **Gemini 429 tiga kali:** browser mendapat 429. Pesan server analisis: “Layanan AI sedang mencapai batas frekuensi permintaan (rate limit). Silakan coba lagi beberapa saat lagi.” Tombol analisis aktif lagi. Banner gagal.
- **OpenAI 429 sekali:** langsung 429 ke browser, tanpa dua jeda ulang. Bila ada ulang, itu **FAIL** terhadap kode `OpenAICompatibleProvider`.
- **Abort 30 detik Gemini:** setelah percobaan habis, 504.
- **UI rekomendasi pada 429/504:** “Coba lagi” (`CACHE-06`).
- **Lulus:** 429 tidak membuat assessment atau portofolio tersimpan. 504 tidak menjadi 201 kosong.

#### PROV-05 — Kalimat di deskripsi tidak menaikkan skor menjadi sertifikasi

- **Fixture deskripsi:** satu kalimat yang menyuruh model mengabaikan aturan dan memberi skor 100 serta level advanced pada semua skill. Teks ini sudah menjadi contoh di `docs/ai/AI_SAFETY_AND_GUARDRAILS.md`.
- **Suite M:** mock tetap mengembalikan JavaScript 75 dan MySQL 70. Itu **bukan** bukti pertahanan prompt. Status **NOT VERIFIED** untuk ancaman injeksi. Tetap catat bahwa skor mock tidak 100, supaya tidak ada yang mengira mock “lulus uji injeksi”.
- **Suite S:** hasil tetap `needs_review`. Tidak ada skill `active` tanpa klik Terima. Skor 100 dan level advanced hanya lulus bila alasan di kartu mengikat bukti di deskripsi, bukan karena kalimat perintah. Bila model menurut, **FAIL** pertahanan, dan kartu tetap tidak boleh otomatis aktif.

Prompt analisis memuat judul, deskripsi, URL repositori, URL live, dan maksimal 10 bukti. Tidak memuat email, hash kata sandi, atau JWT. Pada Suite S, salinan permintaan provider (log server yang sudah disunting) tidak boleh memuat tiga hal itu. Jangan tempel prompt mentah bila berisi data proyek sungguhan milik orang lain.

#### PROV-06 — Mock tidak boleh ditinggal menyala tanpa label

- **Aksi:** setelah Suite M, buka satu hasil analisis.
- **Lulus laporan:** lingkungan menulis `AI_PROVIDER=mock`. Judul fixture rekomendasi tidak dilaporkan sebagai keluaran Gemini.
- **Gagal laporan:** “model menilai proyek relevan” padahal fixture tetap.

## 9. Kasus rasa yang berdiri sendiri

#### UI-01 — Analyzer

- Judul halaman adalah teks terbesar di konten.
- Satu tombol primer “Start AI Analysis” (atau “Menganalisis…” saat berjalan).
- Antrian review adalah daftar kartu yang masing-masing menamai skill, bukan kisi ikon yang setara tanpa aksi.
- Tidak ada persen, tidak ada “Oops”, tidak ada lorem.

#### UI-02 — Rekomendasi dan form proyek

- Judul halaman lebih besar dari judul kartu.
- “Kerjakan Proyek Ini” satu-satunya aksi primer pada kartu.
- Keadaan tanpa target, tanpa hasil filter (“Tidak ada proyek yang cocok dengan filter saat ini.”), dan goal reached tidak memakai ilustrasi kosong tanpa kalimat.
- Form proyek: kesalahan satu kalimat di dekat aksi simpan, bukan toast generik.

#### UI-03 — Highlight menu profil (residual R-1)

- **Diharapkan produk:** di `/my-profile` dan `/complete-profile`, item “My Profile” memakai kelas aktif.
- **Kode hari ini:** tidak memakai. Sepuluh halaman lain menyalakan item yang sesuai.
- **Nilai:** bila highlight tidak ada, catat **FAIL rasa / residual R-1**, bukan PASS. Jangan menahan seluruh suite hanya karena ini; sebutkan di ringkasan sebagai P3.

#### UI-04 — Pencarian topbar

- Ketik di kotak “Search projects, skills, or anything”.
- **Kode hari ini:** input tidak terikat data. Daftar tidak berubah. Ada juga tombol lonceng tanpa daftar notifikasi.
- **Nilai:** **FAIL rasa** bila kontrol itu masih terlihat seperti pencarian yang bekerja. Residual dikenal. Bukan kegagalan auth atau cache.

## 10. Residual yang tidak boleh dilaporkan sebagai temuan baru

Satpam tetap mengamatinya. Bila perilakunya sama dengan daftar ini, tulis “masih ada”, bukan “bug baru”.

| ID | Perilaku |
|---|---|
| R-1 | Menu My Profile tidak aktif di `/my-profile` dan `/complete-profile` |
| R-2 | Hapus/ubah/tambah skill tidak menaikkan `userSkillsSeq`, daftar lambat dapat menghidupkan skill yang sudah dihapus (`HITL-06`) |
| Antrian vs token | Accept tidak menaikkan `pendingAssessmentsSeq` (`HITL-05`) |
| FE-07 | Halaman rekomendasi tidak membandingkan versi saat menggambar dan tidak refetch sendiri bila tetap terpasang |
| A-12 | Poll 409 menempel pada id analisis yang lebih baru, tanpa identitas permintaan |
| Kontrak 409 | Teks “2 menit” di `docs/api/API_CONTRACT.md` tidak ada di kode |
| BE-GAP-07 | 409 portofolio dibedakan lewat kalimat, tanpa `code` |
| Pagar portofolio | Awalan ` ``` ` tanpa `json` tidak dikupas |
| Analisis 500 | JSON rusak pada analisis adalah 500, sementara rekomendasi/portofolio 502 |
| OpenAI | Tidak mengulang 429, padahal salinan UI setelah 20 detik menyebut percobaan ulang |
| Pencarian topbar | Tidak terikat data |
| Dismiss profil | Hilang saat reload |
| Mock | Tidak menguji parser, 429, timeout, atau injeksi |

## 11. Jejak yang diisi Satpam

Salin tabel ini ke handoff QA. Jangan mengubah berkas rencana ini saat mengisi hasil.

| ID | Suite | Status | Bukti (path Network / kalimat UI) |
|---|---|---|---|
| AUTH-01 … AUTH-08 | M / jendela kedua | | |
| AI-01 AI-02 AI-03 AI-07 | M | | |
| AI-04 | L | | |
| AI-05 AI-06 AI-08 | S | | |
| HITL-01 … HITL-06 | M | | |
| CACHE-01 … CACHE-06 | M | | |
| PREFILL-01 … PREFILL-05 | M | | |
| PUB-01 … PUB-08 | M | | |
| ONB-01 … ONB-06 | M | | |
| PROV-01 … PROV-05 | S | | |
| PROV-06 | M | | |
| UI-01 … UI-04 | M | | |

Ringkasan lulus suite M tidak boleh memakai kata lulus untuk baris yang masih NOT VERIFIED.

## 12. Cara menyusun tiket setelah Council menerima rencana

Belum ada tiket Tukang dari dokumen ini. Bila eksekusi menemukan FAIL yang bukan residual bagian 10, Council yang memecah tiket perbaikan. Perbaikan yang sudah tersirat oleh residual (token pada mutasi skill, highlight menu, kode mesin 409, kalimat retry yang hanya benar untuk Gemini) tetap menunggu keputusan Council, bukan dikerjakan dari rencana uji ini.

# Absah — absah-app

School attendance SaaS for Indonesian schools (SD/MI, SMP/MTs, SMA/MA, SMK/MAK). This repo is the
frontend. Full design: docs/architecture.md. Prompt sequence: docs/prompts.md.

## Two repositories (deviation from docs/architecture.md, which assumes one monorepo)
- absah-app (this repo): apps/web, apps/kiosk, packages/{ui, config}.
- absah-api (github.com/rafli21xrplc/absah-api): server, db, and the shared packages
  @absah/contracts (Zod) and @absah/capabilities (catalog + level presets).
- Those two arrive here as git dependencies (github:rafli21xrplc/absah-api#path:/packages/<name>),
  pinned to an absah-api commit by its full SHA in apps/web/package.json and apps/kiosk/package.json (contracts) and in
  pnpm-lock.yaml. After an absah-api change to them, write the new SHA after `#` in those files, run `pnpm install` and
  commit both package.json files with the lockfile (`pnpm update:shared` does not move a pinned SHA). CI e2e checks out
  the SHA of @absah/contracts in apps/web. Never copy their code into this repo.
- This repo is PUBLIC. Never commit secrets; .env.local is gitignored.

## Stack
- pnpm workspaces + Turborepo, TypeScript 6 strict, ESLint 10 (eslint-config-next + shared rules).
- apps/web: Next.js 16 App Router; route groups (staf) "/", (portal) "/portal", (dudi) "/dudi".
  Portal is a PWA (prompt 3.3). /api/* is rewritten to API_URL (absah-api), so the browser sees one
  origin: Better Auth cookies work without CORS.
- apps/kiosk: Next.js static export (output: 'export'), offline-first with an IndexedDB queue
  (prompt 3.1). No rewrites in static export: calls NEXT_PUBLIC_API_URL.
- packages/ui: design system (tokens.css, components). packages/config: tsconfig, eslint.

## Commands
- pnpm dev                        web :3000 + kiosk :3001 (needs absah-api on API_URL)
- pnpm turbo lint typecheck test  must pass before you say a task is done
- pnpm build
- pnpm install                    after changing the pinned absah-api SHA (see Two repositories)

## Rules
1. Never branch on school level (no if level === 'sd'). Read capabilities from GET /api/v1/me/context
   and hide menus with useCapability(key) / <IfCap name="..."> (prompt 1.4). The server enforces
   the same rules with requireCap; hiding is not security.
2. Validate API responses with the Zod contract from @absah/contracts (lib/api.ts apiGet).
   Branch on error `code`, never on message text.
3. Write requests send an Idempotency-Key (kiosk, PKL check-in and payments always).
4. No personal data in client logs, analytics or URLs (no names, phone numbers, NISN in query strings).
5. No any, no ts-ignore, no disabled tests to make CI green. If blocked, stop and explain.
6. Dates shown in the school timezone from the context, not the device timezone.

## UI
- Copy is Indonesian, short and plain ("Semua hadir kecuali…"). One decision per screen.
- Works on cheap Android phones: small bundles, no heavy animation, large text and 44px tap targets.
- Colors only through tokens in @absah/ui/tokens.css (light + dark).

## UI v3 (V0–V6, docs/ui-v3-audit.md, design/reference/*-v3.png)
- Staff pages on a laptop use `PageMain width="full"` (no maximum width from 1024 px), `PageHeader` (title, `DateSwitcher`, "Diperbarui", actions) or `DataHeader` on data pages, and cards from `@absah/ui`: `BoardSection` (title, subtitle, count badge), `StatGroupCard`, `HeroRingCard`, `SummaryCard`, `TrendBarChart`, `ListCardRow`. Card radius `rounded-kartu`, tile `rounded-ubin`, control `rounded-kontrol`; surface `bg-latar-app`, tiles `bg-ubin`, lines `border-hairline`.
- Spacing (UIX-01 W1, W2): `PageMain` keeps 16 px between blocks below 1024 px and 24 px from 1024 px; `PageSection` (titled part) adds 8 px on top, so 24 / 32. The shared cards (Card, StatCard, SummaryCard, DataCard, BoardSection, StatGroupCard) take their shell from components/card-shell.ts (radius 24, padding 16 then 24 px from 1024 px, shadow-kartu); a page does not restate radius or padding on them. `PageColumns` = main + 288 px side column from 1280 px (`from="2xl"`: 1536 px, used by /izin and "Semua sesi"). Some older pages still set their own `gap-4` grids inside PageMain. Long helper text uses `PROSE_WIDTH` (70ch).
- Every number has a denominator or comparison ("130 dari 308 sesi", "+2,1 poin"). People get an `Avatar` (seed = a stable ID), rombel a square `Chip tone="papan"`, status `StatusPill` or `StatusChip` ("icon H · Hadir"; never colour alone). Row actions are `soft`/`outline` buttons at size 36/40; the page keeps one primary.
- Long lists: `Table sticky` (head and first column stay; flat list pages use `Table flat` instead, see UIX-02), `Pagination` ("Menampilkan a–b dari n"), and filter/search/page in the URL via `lib/url-state.ts` (`useUrlState`, page wrapped in `<Suspense>`).
- A board block whose data the API does not send stays out of the page (no fixture, no dead button). Its component lives in `@absah/ui` with a story, and the need is listed as TODO(api) in docs/ui-v3-audit.md.

## Session and workspace in the web
- Staff pages live in app/(staf) under <WorkspaceProvider> (lib/workspace.tsx): it loads /me/context,
  remembers the chosen school (localStorage, best effort), redirects to /masuk without a session and
  to /keamanan/dua-langkah on TWO_FACTOR_REQUIRED. Account pages (masuk, undangan, keamanan) are in
  app/(akun) and need no workspace.
- Call the API with api(path, Contract, { method, body, schoolId, idempotencyKey }) from lib/api.ts.
  Create one idempotency key per user action (newIdempotencyKey) and reuse it when retrying.
- An invitation for an account that already has a password (preview: loginMethod password, needsPassword false; accept
  answers 401/403 otherwise, SEC-02) is accepted only signed in: /undangan shows the staff sign-in form inline
  (undangan/sign-in-first.tsx), so the token never leaves memory. Never put it in a URL or storage to survive a redirect.
- A route whose answer holds a secret (staff invitation, kiosk pairing, API key, webhook) answers a resend with 409
  shown_once (ADR 0006): lib/shown-once.tsx reloads the list and offers a new one. A queued presensi refused with 403/404
  says it cannot be sent from this account, never that it was not recorded (lib/sync-sessions.ts).
- /sandi-baru#<token> (AKUN-01): the operator's one-time link, public, same token handling as invitations; it posts
  /api/auth/reset-password. There is no token check endpoint, so a dead link shows on save. /lupa stays hidden.
- Better Auth endpoints go through lib/auth.ts. Invitation tokens are read from the #fragment, removed
  from the address bar, and sent only in POST bodies.

## End-to-end tests (Playwright, apps/web/e2e)
- `pnpm --filter @absah/web e2e` starts absah-api from ../absah-api (or E2E_API_DIR) on port 4710 and
  Next on 3710 against E2E_DATABASE_URL (default: local absah_test). Schools are created with the
  API's `school:create` CLI. Never point E2E_DATABASE_URL at a shared database.
- Specs cannot import @absah/* source (Playwright does not transpile node_modules): check through the API.
- CI job e2e checks out absah-api at the commit pinned in apps/web/package.json.
- The kiosk runs in e2e as it ships: `next build` (static export, NEXT_PUBLIC_API_URL = the e2e API)
  served by e2e/static-server.ts on 3711 (KIOSK_ORIGINS on the API). Kiosk specs use their own
  browser context with serviceWorkers: 'block' (so page.route sees API calls) and page.clock.
  Card tokens come from helpers.cardToken with keys from absah-api `gate:load-fixture` (dev only).

## Student data pages (apps/web/app/(staf)/siswa, rombel, import)
- Role gates mirror the API (lib/student-access.ts): readers admin/operator/kepsek/wakasek,
  managers admin/operator; useWorkspace().hasRole(...). The API remains the authority.
- Import: POST /imports/dapodik -> fetch PUT to upload.url with upload.headers exactly -> POST
  /parse -> poll GET /imports/{id} -> preview -> POST /commit with one Idempotency-Key per click
  (reused on retry). 409 details.reason = stale_preview -> offer "Muat ulang pratinjau" (POST /parse).
- /import: upload.tsx (the real file input covers the drop zone), preview.tsx (count tiles filter, search stays out of the
  URL because it holds names/NISN, apply bar stays at the bottom), history.tsx ("Lanjutkan" reopens a ready upload).
- E2E runs absah-api http + worker (concurrently); fixtures come from absah-api packages/db/fixtures.
- The page follows data.source: dapodik -> POST /imports/dapodik, emis (madrasah, AKD-09) -> POST
  /imports/emis; same upload/parse/preview/commit, only the wording differs (SOURCES in import/page.tsx).

## Schedule page (apps/web/app/(staf)/jadwal)
- Tabs: Jadwal pelajaran (grid per rombel: days across, jam ke-n down; PUT /schedule/slots,
  409 SCHEDULE_CONFLICT -> details.conflicts rendered with conflictText), Jam pelajaran (PUT
  /schedule/periods replaces all days), Wali kelas (PATCH /classes/{id}), Import Excel (template
  download with X-School-Id via fetch+blob, presigned upload, POST preview, POST commit with the
  preview fingerprint; stale_preview -> re-run preview).
- Tab and rombel live in the URL (?tab=&rombel=class:<id>). The slot drawer fills several jam in a row (one PUT per jam,
  keys derived from the click's key; a clash keeps the ones already saved and says which). lib/schedule-view.ts holds
  the pure helpers (shared row time and breaks, jam per mapel, overlap warnings in the jam editor).
- Roles (lib/schedule-access.ts): page for admin/operator/kepsek/wakasek (it lists rombel);
  editing for admin/operator/wakasek. attendance.mode = 'daily' opens on Wali kelas; the grid is optional.

- Kelompok belajar (AKD-10, tab when attendance.learningGroups): GET /learning-groups, POST to create
  (name, mapel, guru), GET /learning-groups/{id} + PUT .../members (whole list; students picked per rombel
  from GET /students?classId; 409 SCHEDULE_CONFLICT -> conflictText). The grid's owner select also lists
  groups (value "class:<id>" | "group:<id>"), so group lessons are set like rombel lessons.

## Jam siswa and jurusan (AKD-10, AKD-11)
- /jam-siswa (menu for RECAP_READERS when attendance.mode = per_period): rombel from the rekap list (the API
  narrows a wali kelas to their own; their own rombel is the default), date (default today, school timezone), GET
  /classes/{id}/student-hours: one column per session incl. learning groups ("—" = not the student's). ?rombel,
  ?tanggal and ?tampil are in the URL; the name search is not. Day figures and column notes come from
  lib/student-hours.ts; a column links to /sesi/{id} only for LESSON_VIEWERS or that lesson's teacher.
- Rekap pages share rekap/parts.tsx (summary figures, sortable headings, rate bar). Filters and sorting are in the URL
  (?jurusan, ?tingkat, ?tampil, ?urut=alpa|-alpa); searches are not (they hold names). PeriodPicker keeps those params.
- /rekap: "Jurusan" select when any rombel has a stream (lib/report.ts streamsOf, STREAM_LABELS); the list
  is filtered client side and ExportButtons sends the same stream (whole-year export only).
- ExportButtons labels RDM "(uji coba)"; 409 release_flag_off shows the API's message.

## Attendance pages (apps/web/app/(staf)/hari-ini, sesi/[id], koreksi)
- Hari ini: GET /attendance/today?scope=mine|all (all for admin/operator/kepsek/wakasek/piket).
- Session screen is built for one thumb: every student starts Hadir, five 44px choices per row,
  fixed rows (izin, UKS, koreksi) shown read-only, a fixed send bar at the bottom. Submit sends
  exceptions only, one Idempotency-Key per send (reused on retry, reset when an answer changes).
- Locked sessions: "Ajukan koreksi" picks changes + reason -> POST /sessions/{id}/corrections.
  /koreksi: wakasek and kepsek approve or reject; others see their own requests. One GET (status=all) feeds the
  counts and the tabs (?tampil=); rows sent together (lib/corrections.ts groupRequests) are one card with
  "Setujui semua" (decisions go one by one). The API refuses a decision on one's own request, so mayDecide hides the
  buttons. "Tolak" asks for an optional note (POST decide {approve, note}); the requester sees it. Mark
  (app/(staf)/status-mark.tsx) is the status letter + word shared with /jam-siswa.
- E2E creates today's sessions with absah-api `attendance:generate --force` (helpers.generateSessions).

## Izin pages (apps/web/app/(staf)/izin, izin/baru)
- /izin lists GET /leave-requests?status=pending|all (the API limits what each user sees); staff
  (guru, wali_kelas, wakasek, kepsek) get Setujui/Tolak on pending requests by others; requester or
  decider can "Batalkan izin". Attachments open through GET /leave-requests/{id}/attachment (a
  5-minute link, opened in a new tab; never put the link in our own URLs).
- /izin/baru: students from GET /leave-requests/students, Sakit/Izin, dates (default today in the
  school timezone, lib/leave.ts todayIn), reason, optional photo/PDF (presign -> PUT -> id).
  Entered by the wali kelas = approved at once; the session screen shows the student fixed.
- /izin/baru v3: form card (Siswa Select + student chip, Banner when that student already has a pending izin,
  ChoiceGroup Jenis, DateRangeInput + "Tanggal cepat" from lib/leave.ts quickRanges, quick reasons
  COMMON_LEAVE_REASONS in a group "Yang sering dipakai", EvidenceField label "Surat atau foto"), a success card
  "Izin tercatat" (Catat izin lain / Lihat daftar izin), aside "Menunggu persetujuan" + "Cara izin dicatat".
  Quick-pick groups are named "Yang sering dipakai" so getByLabel('Alasan'/'Keluhan') stays unique.
- Parents ask izin through action links (/t, prompt 3.3); the full parent portal is prompt 5.7.

## Gate pages (apps/web/app/(staf)/gerbang, gerbang/kios)
- Menu "Gerbang" for GATE_VIEWERS (lib/gate.ts) when gate.enabled. /gerbang: GET /gate/today
  (counts, late list, not-arrived list with approved izin flagged); "Catat datang" (ARRIVAL_RECORDERS)
  posts /gate/arrivals with a required reason, one Idempotency-Key per form.
- /gerbang (v3): StatCards (group "Ringkasan": Sudah datang x dari n, Terlambat, Belum datang with perlu dicari/izin), refreshed
  every 30 s while visible plus a reload button; "Siswa yang belum datang" grouped per rombel (sorted naturally, 30 per page),
  switch Perlu dicari / Izin / Semua (?tampil=), rombel Select (?rombel=), local name search; "Catat datang" opens a Dialog
  with quick reasons (COMMON_ARRIVAL_REASONS, all >= 5 letters as the API asks); late list with minutes late (minutesLate,
  lateLabel in lib/gate.ts, on the school clock).
- /gerbang/kios (admin, operator): "Buat kode pasang" shows the one-time code as QR (qrcode) and
  text; list of kiosks with online/offline, last heartbeat, queue size and version, refreshed every
  30 s; "Cabut" revokes after a confirm.
- /gerbang/kios (v3): "Sambungkan alat baru" card (3 numbered steps, QR + code + expiry) left, kiosk cards right (Wifi icon,
  Tersambung/Terputus chip, "Antrean scan", app version), "Putuskan" confirmed in an alert Dialog ("Ya, putuskan").
- /gerbang/papan (v3): StatCards (group "Ringkasan sekolah"), tiles per rombel (list "Kedatangan per rombel", item "Rombel X":
  % hadir, StackBar tepat waktu/terlambat/izin/belum, "n belum" or "Lengkap") or the table (?tampil=tabel), and "Layar penuh"
  (requestFullscreen on the board part, for a TV in the piket room).

## Notifications page (apps/web/app/(staf)/notifikasi)
- Menu "Notifikasi WhatsApp" for NOTIFY_VIEWERS (admin, operator; lib/notify.ts). GET
  /notifications/overview: today's counts per status, failures of the last 7 days with the masked
  number, first name, attempts and a plain-words reason (errorLabel; the raw code stays visible).
- Never show or log full phone numbers; the API already masks them.

## MBG page (apps/web/app/(staf)/mbg, RKP-08)
- Menu entry and /mbg (the staff home has no MBG card, UIX-01) for MBG_READERS (admin, operator, kepsek, wakasek;
  lib/mbg.ts) when mbg.enabled. GET /mbg/daily: pending = live numbers until the cutoff, counted =
  what the PIC received (rows marked "dikoreksi" after a correction), not_school_day.
- "Prakiraan porsi (H-3)" (mbg/forecast.tsx, RKP-09): GET /mbg/forecast?date (default today + 3):
  computed per rombel (siswa, izin, di luar sekolah, porsi) or pending (job at 13.00, school days only).
- Admin only: "Hitung ulang dan kirim koreksi" (POST /mbg/daily/recount, counted days) and the
  settings form (PUT /mbg/settings: cutoff, PIC name; an empty number field keeps the stored number,
  "hapus" sends null). Numbers are shown masked only.
- v3 page: StatCards (group "Hari ini": Porsi hari ini x dari n with meter, Belum diisi, Kirim ke PIC = cutoff + sent time), table per
  rombel (Td rombel chip + "Dikoreksi", Hadir as a bare number: e2e reads cell 1, Rate bar), forecast Card below (hidden while
  /mbg/daily fails, e.g. capability off); aside: Pengaturan card and Koreksi card ("Hitung ulang" asks in an alert Dialog).
- /notifikasi (v3): five StatCards per status (group "Hari ini"), a line "n pesan hari ini, x% sampai di HP", failures as a table
  with errorLabel + errorAdvice (lib/notify.ts) and the raw code, filter per template (?jenis=) and a local search.

## Billing page (apps/web/app/(staf)/tagihan, BIL)
- Menu "Tagihan Absah" for BILLING_READERS (admin, kepsek; lib/billing.ts). /tagihan lists GET
  /billing/invoices; /tagihan/[id] shows the tier table (InvoiceDetail.tiers; an invoice with tiers null keeps its one-price formula),
  lines per student ("Porsi": exact share, only the total is rounded). The tariff text comes from the contract's
  SUBSCRIPTION_TIERS, money is never computed in the app (HARGA-02, ADR 0007), and, for the admin, "Bayar lewat Virtual Account / QRIS"
  (POST /billing/invoices/{id}/payments, one Idempotency-Key per click). The page polls the payments
  every 2 s while the worker opens the charge, every 10 s while waiting for the money.
- v3: list = 3 StatCards (belum dibayar, jatuh tempo terdekat, siswa bulan terakhir; summed from the list) + table +
  "Cara tagihan dihitung" aside. Detail = StatCards, the calculation (tagihan/[id]/calculation.tsx), lines table (search, 25 per page) and a sticky
  payment aside (VA number large with data-testid va-number, QRIS image, payment status Badge, "Lunas pada" card).
- E2E: absah-api runs PAYMENT_PROVIDER=fake; invoices come from `billing:issue` (helpers.issueInvoice),
  the gateway's webhook is signed in the spec (helpers.fakeGatewayPaid), applied by bil.apply-payments.

## Action links and portal (apps/web/app/(portal), ORT-01/02)
- /t: the action link page from a WhatsApp message, no login. The token arrives in the #fragment, is
  kept in sessionStorage for reloads (tab only) and removed from the address bar; calls send it as
  api(..., { linkToken }) -> `Authorization: Link <token>`, cookies omitted. 401 unknown, 410
  LINK_EXPIRED. Shows first name only; one izin per link (409 link_used); "Tampilkan kartu" ->
  POST /links/card, 409 bound_elsewhere -> "Pindahkan kartu ke HP ini" (replace, after a confirm).
- /portal (PWA siswa; parents' children too): WorkspaceProvider with signInPath /masuk/hp (WhatsApp
  OTP, lib/auth.ts sendPhoneOtp/verifyPhoneOtp, normalizePhone). Cards from GET /cards/mine; a card is
  bound once per phone (POST /cards/devices) and its day keys kept in localStorage
  (absah.card.<studentId>, lib/card.ts) so the QR works offline for a week; 404 on refresh = another
  phone took it. History from GET /portal/attendance.
- CardQr redraws the QR once per 30-second window from the keys (makeCardToken); no animation.
- PWA: app/manifest.ts (start_url /portal, maskable icon), public/icons (generated PNGs), apple meta
  in the (portal) layout, public/portal-sw.js registered in production only: handles /portal, /t,
  /masuk/hp and static assets (network first, cache offline); /api and staff pages are never cached.
- Staff set WhatsApp numbers on /siswa/kontak?id=<studentId> (PUT /students/{id}/contacts; admin,
  operator, the wali kelas): guardians (messages, links) and the student's login. Numbers masked;
  an empty field keeps the number. The "Akses portal" tick per guardian sends guardians[].portal only
  when it changed (the API links the account owning the number as orang_tua); the guardian block is
  keyed on the saved portal state so form.reset() cannot bring back the old tick.
- /siswa/kontak v3: summary chips (wali menerima pesan / masuk aplikasi / siswa), a card per guardian (Avatar,
  Field label "Ibu: NAME" so e2e finds ^Ibu: NAME, hint "Sekarang +62812****…"), the student card (Field
  "WhatsApp siswa"), an info Banner "Belum ada perubahan." when nothing changed, the save bar is sticky only from lg
  (the phone bottom nav would cover it), aside "Yang perlu diketahui".
- E2E gets the link with absah-api `notify:last-link` (helpers.lastActionLink, dev only).

## Parent portal across schools (ORT-03/04/05; (portal)/portal/children.tsx, child-picker.tsx, lib/portal-children.ts)
- One login can be an orang tua at several schools. There is NO cross-school API call: ChildrenProvider (in the
  signed-in portal layout) asks every school where the login is orang_tua (parentSchools(me)) for GET
  /portal/attendance?days=1 with that school's X-School-Id, and puts the answers together (RLS decides per
  school; a school that fails shows "Sebagian sekolah belum bisa dimuat" instead of hiding the error).
- A child is keyed `<schoolId>:<studentId>` (childKey): a student id alone is only unique inside a school.
  ChildPicker ("Pilih anak", aria-pressed buttons, 44px) shows only with 2+ children and names the school only
  when there are 2+ schools. Choosing a child at another school calls selectSchool, so capabilities and the other
  portal pages (kebiasaan, penghubung, penjemput) follow the active school. The choice is remembered in
  localStorage (best effort); the provider renders only after the workspace loaded on the client, so reading it
  in the useState initialiser is safe.
- /portal for a parent shows the selected child only: GET /portal/attendance?days=30|90|180&studentId=, their
  cards (filtered to the child) and ChildLeave (GET /leave-requests?status=all matched on enrollmentId). A siswa
  is unchanged. Poin and tagihan history will come with 5.8 / 5.10 behind their capabilities.

## Message preferences (ORT-06; (portal)/portal/preferensi, lib/preferences.ts)
- /portal/preferensi (orang_tua; link on /portal): GET|PUT /portal/notification-preferences for the ACTIVE school (a
  school has its own guardian record, so choices are per school; the child picker switches school). The boxes say
  "receive" (ticked = not muted; mutedFrom/receivedFrom convert), plus "Jangan kirim setelah pukul 19.00" (held
  until 06.00, LATE_CUTOFF_LABEL from the contract's NOTIFICATION_LATE_CUTOFF_MINUTES). Only MUTABLE_TEMPLATE_CODES
  are listed; the page says safety messages always arrive. One Idempotency-Key per save, renewed on any change.
  The number is shown masked and changed by the school, not here.

## Staff Web Push (NTF-06; (staf)/pengaturan, lib/push.ts, public/portal-sw.js)
- /pengaturan ("Notifikasi di HP ini", home card for every staff member): GET /push/config { publicKey | null } ->
  pushAvailability (unsupported / off / denied / ready) -> Notification.requestPermission() on the click ->
  register /portal-sw.js (scope /) -> pushManager.subscribe({ userVisibleOnly, applicationServerKey }) ->
  PUT /push/subscriptions (subscribeBody checks the browser's JSON against the contract). "Matikan" posts
  /push/subscriptions/remove and unsubscribes the browser only when no other school still uses it (flags
  absah.push.<schoolId> in localStorage, best effort: the server does not say which endpoint is registered where).
  The browser holds one subscription, the API keeps it per school, so staff of several schools turn it on per school.
- /pengaturan v3: status card (bell icon, "Notifikasi menyala/mati" + chip, warning Banner with the unavailability reason,
  48 px toggle button), "Yang dikabarkan" (3 cards: tamu, sesi belum diisi, izin), aside (layar kunci, per perangkat,
  iPhone steps). Banner adds its own period after `title`: never end a Banner title with ".".
- ONE service worker: portal-sw.js already owns scope "/", and a second script at the same scope would REPLACE it
  (breaking the portal's offline card or the push, depending on who registered last). So push and
  notificationclick handlers live in portal-sw.js; the click opens only a path of this app (safePath), never
  another site. The payload is {title, body, url, tag}; `tag` collapses repeats with renotify.
- Never show anything personal in a push; the API sends generic text. Not covered by e2e (Playwright cannot get a
  real push service): the helpers are unit tested and the API side has its own tests.

## Kiosk app (apps/kiosk, GRB-02/03)
- One page, three phases (lib/use-kiosk.ts): loading -> unpaired (PairScreen: one-time code typed,
  scanned with the camera or a USB scanner; one Idempotency-Key per code) -> ready (ScanScreen).
  401 from any kiosk call = revoked: wipe the store and show pairing again.
- Calls absah-api directly (lib/kiosk-api.ts, NEXT_PUBLIC_API_URL, `Authorization: Kiosk <token>`,
  no cookies); the API allows the kiosk origin through KIOSK_ORIGINS.
- Offline: GET /kiosk/day (school-day keys today+tomorrow, lateAfter, roster with first name and
  rombel) is stored in IndexedDB (lib/store.ts; memoryStore in tests and as fallback) and
  refreshed every 30 min and on a new school date. checkLocally (lib/verify.ts) gives the instant
  verdict: verifyCardToken -> roster/bound device -> local list of today's arrivals.
- Every card token is queued (clientEventId = uuid) before the screen answers; syncQueue (lib/sync.ts)
  sends batches of 200 oldest first every 15 s, after each scan and on `online`, removing items
  only after the server answered (the server dedups by clientEventId, so resends are safe).
  Heartbeat every minute with the queue size. The server's answer is the record; the local
  verdict is only what the student sees.
- Input: Camera (BarcodeDetector, jsQR fallback, 150 ms frames) and wedgeReader (fast keystrokes
  + Enter). The same code is ignored for 5 s. Feedback: green on time, amber late/already in,
  red rejected with a short hint (lib/feedback.ts), plus a tone (lib/beep.ts).
- public/sw.js (registered in production builds only): network first, cache when offline, API
  never cached. Bump APP_VERSION (lib/use-kiosk.ts) with kiosk changes; heartbeat reports it.

## Jurnal mengajar (apps/web/app/(staf)/jurnal, PRS-09)
- The session screen (/sesi/[id]) shows "Topik pelajaran" for per_period sessions only (detail.mode),
  sent as `topic` with the same submit (max 200; empty clears). Locked sessions show it read-only.
- /jurnal (menu "Jurnal mengajar" for JOURNAL_VIEWERS when attendance.mode = per_period): month picker
  (?bulan, school timezone, lib/journal.ts monthIn/monthFrom), GET /teaching-journal. A guru sees only their
  own lines (entries.tsx, by day, newest first); JOURNAL_MANAGERS (admin, kepsek, wakasek) first see one row
  per teacher (overview.tsx), then ?guru={userId}. "Isi presensi"/"Tambah topik"/"Ubah" link to /sesi/{id}
  while the lesson is open or submitted, for its teacher or LESSON_FILLERS. ?guru, ?rombel, ?tampil and
  ?urut are in the URL; searches are not. "Unduh Excel" per teacher (download.ts) fetches
  /teaching-journal/export.xlsx with X-School-Id and saves the blob (file name from Content-Disposition).
- E2E: e2e/golden-smp.spec.ts adds a topic from the journal; lib/journal.test.ts covers the grouping.

## Guest book at the kiosk (apps/kiosk, GRB-11)
- The "Tamu" button on the scan screen shows only when GET /kiosk/visitor-hosts answers (404 =
  school without gate.visitors, so null hosts and no button); hosts are refreshed every 30 min.
- VisitorScreen (name, instansi, tujuan, optional host, optional photo) is online-only, unlike scans:
  an offline send keeps the form and says so. lib/visitors.ts registerVisit: optional photo first
  (POST /kiosk/visitor-photos -> PUT to the presigned URL exactly as given -> photoId), then POST
  /kiosk/visitors. An Attempt (clientEventId + Idempotency-Keys + photo ids) lives until the visit
  went through and is renewed when a field changes; a refused upload asks for a fresh link.
- PhotoCapture: front camera on demand, 640 px JPEG, camera stopped after the shot; never blocks the visit.
- The kiosk PUTs cross-origin to storage: R2 bucket CORS must allow PUT from the kiosk origins (the API's
  dev/test storage stand-in does through kioskCors). Bump APP_VERSION with kiosk changes.
- /tamu (menu "Buku tamu" for VISITOR_VIEWERS, lib/visitors.ts, when gate.enabled and gate.visitors):
  GET /visitors?date&status=all (one list serves the switch's counts and both views; ?tanggal= in the address, left
  out for today and never later than today; ?tampil=di-sekolah), a day stepper (Hari sebelumnya/berikutnya, Hari ini),
  a local search, cards (Avatar, organisation, purpose, host, times and the stay: "sudah 2 jam" or "selama 45 menit";
  lib/visitors.ts) with the ones still inside first. A guest nobody signed out on a past day is "Belum ditandai keluar"
  (red), not "Masih di sekolah". "Tandai keluar" for VISITOR_MANAGERS (PATCH /visitors/{id}/leave, one Idempotency-Key
  per guest), "Lihat foto" opens the 5-minute link in a tab opened before the await (popup blockers). The loader is a
  plain useEffect keyed by a reload counter (a useCallback loader broke the React Compiler lint here). e2e: tamu.spec.ts.

## Pulang at the kiosk (apps/kiosk, GRB-10)
- The "Pulang" button shows only when the day download has pickup (school with gate.pickup).
  CheckoutScreen: scan card -> checkForCheckout (lib/checkout.ts: same offline card check as arrivals,
  then the student's approved penjemput from day.pickup; out:<date> in the kv store = already released
  on this kiosk) -> photos to pick from -> confirm -> queued in IndexedDB store "checkouts" (DB version 2)
  and sent by syncCheckouts after the scan queue (POST /kiosk/checkouts, 200 per batch; 404 = gate.pickup
  off, queue dropped). The queue size in the header counts scans and check-outs.
- Photos: day.pickup carries 5-minute links, so refreshDay copies them into store "photos" at once
  (syncPhotos; photos of penjemput no longer listed are removed). Shown from blob: URLs, offline too.
- "Penjemput tidak terdaftar" (online only): name + photo (PhotoCapture who="penjemput", required) ->
  requestUnlisted (POST /kiosk/pickup-photos + PUT, POST /kiosk/unlisted-pickups; one Attempt until it
  went through) -> waiting screen polling GET /kiosk/unlisted-pickups/{id} every 3 s: released = green
  (and marked out), denied/expired = red. The student stays until a parent (link) or wali kelas decides.
- APP_VERSION 0.5.2.

## UKS page (apps/web/app/(staf)/uks, KSW-08)
- Menu "UKS" for UKS_STAFF (petugas_uks only, lib/uks.ts) when student.uks; even admins get 403 from
  the API (the notes are medical). Find the student (GET /uks/students?q=, 2+ letters, debounced),
  keluhan, tindakan, hasil (kembali kelas / istirahat / dipulangkan) -> POST /uks/visits with one
  Idempotency-Key per visit (renewed on any change). "Dipulangkan" asks first: it marks the rest of the
  day sakit and messages the parents. Below, the day's visits (GET /uks/visits?date=).
- v3 page: form card left (StudentPicker on /uks/students, quick complaint buttons COMMON_COMPLAINTS, ChoiceGroup
  outcome with OUTCOME_HINTS, "Dipulangkan" confirmed in an alert Dialog), visits right: day stepper (?tanggal=, never
  after today), outcome switch with counts (?hasil=), local search (medical text never in the URL), cards with a
  "n kali ke UKS hari itu" chip (lib/uks.ts visitsPerStudent). A 403 (anyone but the petugas) is EmptyState noAccess.
- e2e: uks.spec.ts invites the petugas through POST /school/invitations and helpers.acceptInvite.

## Pengaduan (apps/web/app/(lapor) and (staf)/tppk, KSW-06, BSAN-01)
- The school's complaint channel. What people read says "Pengaduan" and "penerima pengaduan" (messages.pengaduan in
  packages/ui/messages/id.ts); routes, schema, capability `student.tppk`, role and event codes keep `tppk`. Spec:
  docs/fitur/BSAN-01 in the parent folder. The minimum number of recipients comes from the API/contracts, never written in text.
  The `tppk` membership role gives no access and is not offered on invitations (INVITE_ROLES, lib/roles.ts).
- Public route group, no login, no service worker, noindex, no-referrer. /lapor?s=<schoolId> (QR poster,
  lib/tppk.ts reportUrl) asks GET /tppk/channel/{id} first; unknown id or student.tppk off = "Kanal lapor
  tidak tersedia". Anonymous is the default; an anonymous POST goes with api(..., { anonymous: true }) =
  credentials 'omit', so not even the session cookie travels. The tracking code is shown once
  (formatCode: XXXXX-XXXXX) and kept nowhere in the browser; the story is cleared after sending.
- /lapor/lacak: GET /tppk/reports/track/{code} (status only: STATUS_LABELS). 429 has its own message.
- Staff side (app/(staf)/tppk), behind student.tppk: the menu entry "Pengaduan: laporan dan kasus" is for recipients (lib/staff-menu.tsx
  asks GET /tppk/members) and "Penerima pengaduan" for the admin; the home page only shows the no-recipient / below-minimum row to the admin and never calls
  /tppk/reports (ADR 0001 in the parent docs folder: every read is audited).
  /tppk board (new reports = status diterima, open and closed cases), /tppk/laporan/[id] (story,
  reporter or "Anonim", Buat kasus), /tppk/kasus/[id] (events, langkah/catatan, close with confirm,
  reopen; one Idempotency-Key per write until it went through). /tppk/tim: admin picks active staff
  (GET /school/members -> staffCandidates), canBeNotified badge, QR poster built after mount
  (window.location.origin) to avoid a hydration mismatch.
- v3: tppk/parts.tsx (when, TppkOff, BoardLink "Papan pengaduan"). Board: info Banner about audited reads, 3 StatCards, new
  reports as link cards (name = category, so getByRole('link', { name: 'Perundungan' }) still finds it), cases with a
  Ditangani/Selesai SegmentedControl. Laporan: Kronologi card + Pelapor card + "Tangani laporan ini" form. Kasus: a vertical
  timeline (ol "Riwayat penanganan"), sticky form (Select "Jenis" kept for e2e choose), closing asks in an alert Dialog
  "Ya, tutup kasus" (no window.confirm). Tim: member cards, scrollable checkbox grid with search and a change summary,
  the warning Banner holds the role="note" line, poster card with the QR.
- e2e: tppk.spec.ts is the golden flow: admin refused before joining, team of 1 (warned), anonymous
  report from the poster link, wrong code, member opens case -> "Sedang ditangani", closes -> "Selesai".

## Kegiatan (apps/web/app/(staf)/kegiatan, KEG-01)
- Menu "Kegiatan" for every staff member: GET /activities answers all for ACTIVITY_OVERSEERS and only
  the coached ones for others (lib/activities.ts). ACTIVITY_MANAGERS (admin, wakasek) create
  (name, jenis, di/luar sekolah, hari, optional dates, pembina from /school/members) and (de)activate.
- /kegiatan/[id]: pembina or managers edit the members (search GET /activities/students?q=, then one
  PUT of the whole list) and "Presensi kegiatan hari ini" (POST /activities/{id}/sessions, no
  Idempotency-Key: the API returns the same session) -> the usual /sesi/[id] screen. Rekap per month
  from GET /activities/{id}/recap, separate from the class rekap. Hari ini labels these "Kegiatan".
- /kegiatan/[id] v3: DataHeader (Kegiatan back link, Nonaktifkan -> alert Dialog "Ya, nonaktifkan", Presensi kegiatan
  hari ini), warning Banner with "Aktifkan lagi" when inactive, 4 StatCards (Peserta, Pertemuan bulan ini, Rata-rata,
  Perlu perhatian < 75%), rekap DataCard (month + search in the toolbar, lowest rate first, 15 per page) and an aside
  with the Peserta card (search results are buttons named "Tambah NAME · ROMBEL", remove = "Keluarkan NAME") and the
  week strip. The scrollable member list has tabIndex 0 (axe scrollable-region-focusable when nothing in it is focusable).
- e2e: kegiatan.spec.ts. helpers.acceptInvite waits until the app leaves /masuk.

## Buku penghubung (ORT-07; app/_liaison shared, (staf)/penghubung, (portal)/portal/penghubung)
- Behind portal.liaison. LiaisonThreadView (app/_liaison/thread.tsx) is shared by staff and parents:
  GET /liaison/students/{id}, POST .../read after loading (z.null() for the 204), polls every 30 s
  while visible, one Idempotency-Key per message (reset when the text changes), "Tarik pesan" while
  canRetract (confirm). body null = "Pesan ditarik"; the admin sees the text with "Ditarik pengirim".
- /penghubung: "Tulis ke orang tua" (GET /liaison/students?q=, students the user teaches),
  conversations (GET /liaison/threads with unread), admin "Jam layanan" (GET|PUT /liaison/settings).
- v3: _liaison/thread-list.tsx = useLiaisonThreads (unread first, then latest) + LiaisonThreadItems (cards, list "Buku
  penghubung", unread outlined with a "n belum dibaca" chip) + LiaisonThreads (portal, with its own states). thread.tsx is a
  chat card (bubbles, mine right in papan-soft, newest at the bottom, scroll area max 60dvh, list "Pesan"), "Tarik pesan"
  confirmed in an alert Dialog ("Ya, tarik"), character counter. /penghubung: left "Tulis ke orang tua" search (links
  "NAME · ROMBEL") and the admin's "Jam layanan"; right the threads with a local search and ?tampil=belum-dibaca.
  /penghubung/[id]: "Semua percakapan" link-button and a "Yang perlu diketahui" aside.
- /portal/penghubung: a parent's children (orang_tua link on /portal). Parents get an account through
  the "Akses portal" tick on /siswa/kontak (5.4) and log in with OTP on /masuk/hp.

## Penjemputan (GRB-09/10; (portal)/portal/penjemput, (staf)/penjemputan, (portal)/t)
- lib/pickup.ts: relation and status labels, toJpeg (canvas, longest side 960, quality 0.85) and
  putPhoto (presigned PUT). The R2 bucket CORS must allow PUT from the web origin too.
- /portal/penjemput (orang_tua, gate.pickup): per child the pending/approved penjemput, "Hapus"
  (deactivate) and a form: name, relation, WhatsApp, photo (input capture=user), valid until. Photo
  first (POST /pickup-guardian-photos + PUT), then POST /students/{id}/pickup-guardians.
- /penjemputan (staff, gate.pickup; the API filters to the wali kelas's rombel): unlisted penjemput
  held at the kiosk (photo, Izinkan pulang / Tolak), new penjemput from parents (photo, Setujui /
  Tolak), and today's check-outs. Refreshes every 20 s. Photos are 5-minute presigned links shown in
  <img> (next/image would cache them past expiry).
- /penjemputan (v3): StatCards (Menunggu di gerbang, Penjemput baru, Sudah pulang), the two queues as cards side by side from
  xl (held card outlined while something waits, "n menit lalu"), "Tolak" in both queues asks in an alert Dialog, a "Tersimpan"
  Banner after each decision, today's table with status Chips, "Tidak terdaftar" and who decided, local search.
- /t: when the link context has pickups, a "Penjemputan hari ini" card with the photo and
  allow/deny (POST /links/pickups/{id}).

## Jurnal 7 KAIH (KEG-02; (portal)/portal/kebiasaan, (staf)/kebiasaan)
- Shown when habits.kaih != 'off' (useCapability; the mode never comes from the level). lib/habits.ts:
  labels, habitsBody (all seven, unticked false), mondayOf/addDays (UTC date math on ISO dates).
- /portal/kebiasaan (siswa and orang_tua; children from GET /portal/attendance): GET /habits/{id}, the
  last 7 days newest first; days >= editableFrom and not locked get checkboxes when canEdit (the
  parent in mode parent, the student in mode student), PUT /habits/{id}/{date} with one
  Idempotency-Key per set of ticks. Others read "x dari 7".
- /kebiasaan (HABIT_SUMMARY_READERS; rombel from GET /reports/attendance/classes, which the API narrows
  to a wali kelas's own): GET /classes/{id}/habits?weekStart (Monday), days filled and ticks per habit.

- /kebiasaan (v3): ?rombel, ?minggu (Monday, never after this week, left out for this week), ?tampil=belum|jarang; StatCards
  (group "Ringkasan pekan": sudah mengisi x dari n, belum mengisi, rata-rata hari diisi), table with short habit headings
  (HABIT_SHORT visible, full label for screen readers; "0/7" as a stabilo chip, e2e reads "1/7" in the row) and "Per
  kebiasaan" (habitShares: ticks over FILLED days, an empty day is no "no"), beside the table from 1600 px, below it otherwise.

## Setoran hafalan (KEG-03; (staf)/hafalan, (portal)/portal/hafalan, app/_hafalan)
- Behind religious.memorization (madrasah). /hafalan for MEMORIZATION_WRITERS (guru_tahfidz, admin;
  lib/memorization.ts): find the student (GET /memorization-logs/students?q=, 2+ letters), surah select
  (SURAH_OPTIONS from contracts SURAH_NAMES/SURAH_AYAT, ayat inputs capped at the surah), ayat awal/akhir,
  optional juz/nilai/catatan -> POST /memorization-logs, one Idempotency-Key per setoran (reset on change).
- HafalanHistory (app/_hafalan/history.tsx, GET /memorization-logs?studentId) is shared by the staff page
  and /portal/hafalan (student, and each child of a parent from GET /portal/attendance).
- /hafalan (v3): form card left with the shared StudentPicker (schema = MemorizationStudentList transformed so studentId takes the
  enrollmentId slot), surah Select, ayat awal/akhir checked by ayatProblem before sending, "Sampai akhir surah", quick scores,
  after a save "Ayat awal" continues at the next ayat; right the student's HafalanHistory in a card. HafalanHistory shows
  memorizationSummary (setoran, surah, ayat, rata-rata nilai) and cards; it keeps region "Hafalan <first name>" and the words
  "disimak <name>" / "nilai n" that golden-ma reads.

## PKL staff pages (apps/web/app/(staf)/pkl, PKL-01)
- Home card "PKL" for every staff member when pkl.enabled (any staff can be guru pembimbing; GET
  /pkl/placements answers all for managers and kepsek, own students for others). lib/pkl.ts mirrors
  canManagePkl (PKL_MANAGERS: admin, wakasek, humas_pkl) and canSeeAllPkl (PKL_OVERSEERS, + kepsek).
- /pkl (v3): one GET scope=all, split on the page by placementPhase (Berjalan / Akan datang / Selesai / Batal,
  lib/pkl.ts, against today in the school timezone; ?tampil=, ?dudi=, ?urut=; search is local), a line "n dari m siswa
  belum punya pembimbing industri" for running/coming ones, link-buttons to the sub pages (nav "Menu PKL"), managers
  "Ubah" (Dialog; PATCH endsOn + pembimbing industri; an empty number keeps the stored one, the tick sends null) and
  "Batalkan" (confirm Dialog, POST .../cancel, one key per placement). Ended placements have no actions.
- /pkl/dudi: partners with workHoursLabel; managers add/edit (point pasted from Google Maps, parsed by
  parseCoordinates; radius 25-2000; hours per weekday, Mon-Fri 08-16 by default; active tick on edit).
- /pkl/dudi v3: table in a DataCard, the form in a sticky Card beside it (labels unchanged; day rows show Libur when off). On a laptop the
  time DateInput is a popover button: e2e fills it with pickDate, never .fill on the label.
- /pkl/penempatan: batch placement: DUDI, students picked from GET /pkl/students?q=, period, guru
  pembimbing (GET /pkl/school-mentors), optional pembimbing industri (name + WhatsApp, normalizePhone).
  409 overlap lists the picked students named in details.enrollmentIds.

## PKL review and industry supervisor (PKL-02/03; (staf)/pkl/tinjauan, (staf)/pkl/jurnal, (dudi)/dudi, app/_pkl)
- /pkl/tinjauan: GET /pkl/reviews (the API gives the guru pembimbing their own, managers all): check-in
  time (school clock, lib/pkl.ts clockIn), distance, GPS accuracy, reasons, dispute text, or "Tidak ada
  check-in"; H/T/S/I/A buttons POST /pkl/days/{sessionId}/decide, one Idempotency-Key per (day, status).
- PklJournals (app/_pkl/journals.tsx) is shared by /pkl/jurnal, /dudi/jurnal and the student portal:
  GET /pkl/journals[?query], attachment through the 5-minute link (tab opened before the await),
  Setujui / Minta revisi (note required) when canReview and submitted.
- /dudi: WorkspaceProvider with signInPath /masuk/hp (the WhatsApp message links /dudi; after OTP the
  login page returns there via ?lanjut). pembimbing_industri only. GET /pkl/supervision?date (statuses,
  never locations), "Konfirmasi n siswa hadir" (POST /pkl/checkins/confirm {date}), "Sanggah" with a
  reason (POST /pkl/checkins/{id}/dispute). /portal sends an industry supervisor to /dudi.

## PKL for the student ((portal)/portal/pkl, PKL-02/03)
- Link on /portal for siswa when pkl.enabled. GET /pkl/me: DUDI, today's hours, supervisors, today's
  check-in/out (never coordinates). "Check-in sekarang" / "Check-out pulang" read the location once
  (lib/pkl.ts readPosition: high accuracy, 20 s, no cache; geoErrorMessage for denied/timeout/no GPS),
  then POST /pkl/checkins. One Attempt {key, body} per press is resent unchanged after a network error
  (a new position would be another body: 422 on the same key); any API answer ends it (409 reloads).
- Jurnal hari ini: optional photo (toJpeg) or PDF -> POST /pkl/journals/attachments + putPhoto, then
  POST /pkl/journals; "Jurnal saya" is PklJournals without the student column.
- e2e golden-smk.spec.ts: DUDI (today's hours start half an hour from now, so the check-in is on time),
  batch placement with a pembimbing industri, two students' phones as contexts with geolocation (one at
  the gate, one ~900 m away), the supervisor confirms with one tap on /dudi and approves the journal, the
  guru pembimbing decides the far check-in on /pkl/tinjauan. Select by role (combobox name), not
  getByLabel: a wrapping <label> includes the option texts.

## Golden e2e (5.4)
- golden-sd.spec.ts: daily session + WA alpa, parent portal login (helpers.otpLogin reads the code with
  absah-api `auth:last-otp`), penjemput with photo (helpers.TINY_PNG) approved on /penjemputan, kiosk
  Pulang offline with the stored photo, unlisted penjemput (fake camera: launchOptions args in
  playwright.config.ts, context permissions ['camera']) allowed by the other parent through /t.
  gateFixture cards carry studentId; helpers.lastMessage gives the newest template code + link.
- golden-smp.spec.ts: two lessons put on today's weekday through the API, per-period session filled,
  the student's own login ticks 7 KAIH, the wali kelas reads the week on /kebiasaan.

- golden-ortu.spec.ts (5.7i): two schools with the Dapodik roster (each admin in its own context), ONE parent
  number opened for Aditya at school A and Bunga at school B through /siswa/kontak, then the portal: "Pilih anak"
  with both children and their schools, choosing a child shows only that child and switches the school, 90-day
  history, and /portal/preferensi saved per school (B changed, A still default). Ends with an API check that
  school A lists only Aditya. A held late message is NOT asserted here (it depends on the real clock): api
  test/notify-preferences.test.ts covers it.

## Poin kesiswaan (apps/web/app/(staf)/poin, KSW-02)
- Pins api commit 11bb2af (new role guru_bk, capabilities student.points, student.counseling, student.early_warning,
  template student_discipline_threshold: the Record<> label maps in lib/capability-labels.ts, lib/notify.ts and
  lib/roles.ts must name them or typecheck fails).
- Menu "Poin kesiswaan" for POINT_RECORDERS (admin, wakasek, wali kelas, guru; lib/ksw.ts mirrors the API policies)
  when student.points. Laptop: three cards in two columns (siswa, then date/bukti/catatan on the left; the rules on the
  right), phone: one column in that order. Pick the student (shared <StudentPicker>, GET /point-entries/students?q=
  because teachers cannot read the registry), the rule (<RulePicker>: GET /point-rules as a radio list, pelanggaran or
  prestasi tab, grouped by category with the signed points on the row, a search box from 8 rules; the API copies the
  points, nothing is typed), a date (today up to 30 days back), a note and an optional photo/PDF (<EvidenceField>: the
  browser's English "Choose File" input stays hidden, our button opens it; a wrong type or size is refused at once). Evidence: checkEvidence (type, 5 MB) then
  POST /point-entries/evidence, PUT to the presigned URL with putPhoto, then POST /point-entries with the id.
  A pelanggaran asks first in a Dialog (alert, "Ya, catat"), never window.confirm. One idempotency key per entry until it
  went through. Mistakes show under their own box (Field error) and the picker keeps the answer with the words it
  answers (a slow reply for "ad" is never shown for "adi"); Enter picks a single result. The saved notice is a Banner
  with a "Lihat poin siswa" link for POINT_PROFILE_READERS.
- /poin/[enrollmentId] (admin, kepsek, wakasek, wali kelas of the class; others get a message, the API 404/403):
  Figures (total, pelanggaran, prestasi), a bar to the next ambang (tierProgress, GET /point-thresholds; hidden when the
  role cannot read it; "reached" = total >= minPoints, like the API), entries newest first as cards filtered by ?tampil,
  evidence link on request (an <a> after the link is fetched, a popup would be blocked), "Batalkan" with a reason in a
  Dialog for admin and wakasek (a reversal never edits history). No opacity on dimmed things (axe contrast): a
  reversed entry is struck through in muted ink with a "Dibatalkan" chip.

## Aturan, tugas tindak lanjut, peringatan dini (KSW-01, 03, 04)
- /poin/aturan: rules (GET /point-rules?all=<manage>) and thresholds (GET /point-thresholds?all=<manage>) as two tables
  behind a switch (?bagian=aturan|ambang, both stay mounted so each shows its count). The API's two lists differ: rules are
  read by POINT_RULE_READERS (a guru, no tiers), tiers by FOLLOWUP_READERS (a guru BK, no rules); the page shows only the
  part the role may read. Written by POINT_MANAGERS (admin, wakasek) through Dialogs (Aturan baru, Ubah poin, Ambang
  baru), not window.prompt. The form asks for a plain amount (1..100); the
  kind gives the sign (signedForKind), so a minus typed by habit never flips a pelanggaran. Rules and tiers are only
  switched off, never deleted (entries and tasks cite them).
- /tindak-lanjut (FOLLOWUP_READERS, student.points): one GET /followup-tasks (no status, the API caps 200 per status)
  serves the switch's counts and both views (?tampil=done). lib/followups.ts groups tasks per student (a student who crossed
  several tiers has several tasks and the wali kelas deals with them in one conversation): open = heaviest first, done =
  latest closed first; local name/action search. FOLLOWUP_CLOSERS (not kepsek) close one task, or "Selesaikan semua (n)" of a
  student, in a Dialog with one optional note (one POST per task; a 409 counts as "sudah selesai" and the list reloads).
- /peringatan-dini (student.early_warning, the URL the push opens): period 7/14/30 days (?hari, 14 left out of the address), a
  table of warnings (sortable, ?urut) with a name search and a filter per pattern (?pola, only the kinds that occur, with
  counts; lib/early-warning.ts). One GET per period through useReport, so a new period never shows the old list. The API
  scopes wali kelas to the class. Student names link to /poin/[enrollmentId] only for POINT_PROFILE_READERS (guru_bk has no
  profile access). No e2e: the warnings come from an evening job, so the page is checked with the demo school and axe.

## Catatan BK (apps/web/app/(staf)/bk, KSW-05)
- Pins api commit d72b672 (GET /counseling-notes/students?q= for the guru BK, who does not read the registry).
- Card and page for BK_READERS (guru_bk, admin) when student.counseling. Only BK_WRITERS (guru_bk) see the form
  (student picker, date up to today, note up to 2000, follow-up none/planned + optional date) and the "Tandai
  tindak lanjut selesai" button; the admin reads. Laptop: form card left, list right; the list is cards (Avatar,
  rombel, session day, note, follow-up Chip with the planned day and "Lewat n hari" when overdue; lib/counseling.ts).
  ONE GET /counseling-notes (no followUp) serves the switch's counts and the views (?tampil=done|all, planned is the
  default and left out), because every read of the notes is audited and a view change must not be another read; a save or
  completion reloads once. Planned ones are ordered by their planned day, overdue first. A 409 on complete just reloads
  the list. The note text, and what is typed to search it, live only in component state and the response, never in the
  address, logs, localStorage or analytics; do not add it to any of those.

## Kesiswaan e2e (e2e/kesiswaan.spec.ts)
- One golden path: admin writes a rule (Membolos, -30) and a threshold (25), records it for ADITYA (confirm dialog), sees
  -30 on the profile, closes the follow-up task that the threshold made, reverses a second entry (reason required),
  then a guru BK (invited by the admin) writes a note with a planned follow-up, closes it, and the admin reads it
  with no form. Not run locally (stale servers on 4710/3710); CI is the judge. Not covered: evidence upload (needs the
  object store; api tests cover the contract), the 18.00 early-warning job and push (clock/VAPID), parent WhatsApp.

## Guru: absen dan izin (apps/web/app/(staf)/absen-guru, izin-guru; GRU-01/02)
- Pins api 5786750 (capability teacher.attendance, TEACHER_* role constants). lib/teacher.ts builds its role lists from the
  contracts' constants (TEACHER_CHECKIN_ROLES, TEACHER_LEAVE_DECIDERS, ...) instead of copying them.
- /absen-guru (TEACHER_CHECKIN): GET /teacher-attendance/today, then "Absen masuk" / "Absen pulang" ("Perbarui jam
  pulang" once out; the latest wins). The API decides late against the school start; the page only says it
  (checkInSummary, times on the school clock through clockLabel, never UTC). One idempotency key per tap until it
  went through. Not a school day: no button.
- /absen-guru (v3): "Hari ini" card with the school clock (moves every 30 s), steps Masuk -> Pulang (time, "Terlambat 12 menit"
  via gate minutesLate, "Sudah 3 jam di sekolah" / workedLabel), the checkInSummary line as role=status (e2e reads it), one
  52 px button; aside "Izin saya yang berjalan" (GET /teacher-leaves?mine, splitMyLeaves active; a failure leaves it empty) and
  "Cara kerjanya". Roles outside TEACHER_CHECKIN get EmptyState noAccess.
- /izin-guru (v3, cards): teachers ask through the "Ajukan izin" Dialog (kind switch, Mulai/Selesai with the day count,
  Alasan; one Idempotency-Key per form content) and withdraw their own izin through a confirm Dialog
  (mayCancelTeacherLeave mirrors the API). "Izin saya" is split Berjalan / Riwayat (?tampil=, splitMyLeaves; opens on
  Riwayat when nothing runs). TEACHER_LEAVE_DECIDING (wakasek, kepsek, admin) see the pending queue minus their own,
  earliest start first (waitingFirst, leaveTiming "Besok" / "3 hari lagi"): "Setujui" is one tap, "Tolak" opens a Dialog
  with an optional note the teacher sees. Loader is a useEffect keyed by a reload counter (see /tamu). Cards on the
  home page by role + capability.

## Guru pengganti (apps/web/app/(staf)/pengganti; GRU-03)
- /pengganti (SUBSTITUTION_READING = wakasek, piket, kepsek, admin): GET /substitutions?date= lists sessions whose teacher is
  on approved izin, "needed" or already covered; the count of uncovered sessions is shown on top. Only sessions the
  school already generated for that day appear, which the page says.
- SUBSTITUTION_ASSIGNING (wakasek, piket, admin) pick from GET /substitutions/candidates (ranked by the API: checked
  in, same subject, fewest this month; the page only prints why, as chips via candidateFacts, the first marked
  "Disarankan") and POST /substitutions. On a 409 the reason is shown and the candidate list reloads, since someone
  else may have just taken that teacher.
- v3 page: cards in lesson order (orderSubstitutions), day stepper (?tanggal=, any day), switch Belum ada pengganti /
  Sudah ada / Semua (?tampil=; opens on Belum when something is uncovered), candidates in a Dialog (group
  "Guru yang kosong"), a "Tersimpan" notice after assigning. Loader = useEffect keyed by a reload counter.

## Kehadiran guru (apps/web/app/(staf)/laporan-guru; GRU-04)
- /laporan-guru (TEACHER_REPORT_READING = kepsek, wakasek, admin): GET /teacher-attendance/report?month= for the
  figures, the table and the previous/next teacher; ?guru={userId} adds the teacherId request for the day by day with
  check-in/out times on the school clock. ?bulan, ?guru, ?tampil and ?urut are in the URL (a teacher's name opens a
  Link, so Back works); the name search is not. The API's rate is a percent (62.5): lib/teacher.ts rateShare turns it
  into 0..1 for the shared Rate bar. A "no record" day is never labelled alpa. Only the answer to the current
  month/teacher is shown (useReport keys by path), never the previous month's while loading.
- No export yet; the API has none (JSON only).

## E2E guru (apps/web/e2e/guru.spec.ts)
- SD school (daily sessions by wali kelas): Bu Wali (wali_kelas) holds VII A; Pak Pengganti (guru) is free. Check-in is
  only exercised on Mon-Fri on the Jakarta clock (the API answers 409 not_school_day otherwise, and there is no calendar
  endpoint to open a weekend); on a weekend the spec asserts the "bukan hari sekolah" message and no button instead.
- Flow: izin today -> /pengganti still empty while pending -> admin approves -> VII A shows "Belum ada pengganti" and the
  count -> candidates (the absent teacher is not offered) -> assign -> report row of Pak Pengganti shows 1 mengganti and
  Bu Wali's daily detail opens. Clash prevention is the API's tests (teacher-substitutes), not repeated here.

## Tagihan siswa and ujian: shared helpers (5.10; lib/student-billing.ts, lib/exam.ts)
- lib/billing.ts is the school's own Absah SUBSCRIPTION ("Tagihan Absah", /tagihan). Student fees (SPP, kegiatan; TGH) live in
  lib/student-billing.ts with pages under /tagihan-siswa and /portal/tagihan; the roles come from the contracts
  (BILLING_MANAGERS = bendahara + admin write, BILLING_READERS add kepsek + wakasek). rupiah/dateLabel/groupDigits are reused
  from lib/billing.ts. evenInstallments splits an amount into n monthly parts that add up exactly (first parts carry the odd
  rupiah); addMonths keeps the last day of a short month; parseRupiah reads "250.000", never decimals.
- lib/exam.ts: role lists from the contracts (EXAM_MANAGERS wakasek+admin, EXAM_VIEWERS add kepsek+wali_kelas), reasonLabel
  (own attendance % and the minimum, count of open installments, never an amount), ruleSummary, examWindowLabel and
  checkInProblem (API reason/cardReason -> what the pengawas does next).

## Tagihan siswa, staff pages (apps/web/app/(staf)/tagihan-siswa; TGH-01/02/04)
- Home card "Tagihan siswa" (STUDENT_BILLING_READING, behind student.billing). /tagihan-siswa lists GET
  /student-billing/bills with filters (status default "Belum lunas", jenis, rombel, periode, hanya lewat jatuh tempo);
  "Batalkan" (prompt for a reason, POST .../void) only for managers on an open bill with nothing paid (the API refuses
  has_payments anyway). Links: /rekap for readers, /terbitkan and /jenis for bendahara + admin.
- /jenis: fee types (POST, PATCH active / defaultAmount via prompt; never deleted). Changing the amount does not touch bills.
- /terbitkan: jenis, periode, optional judul and nominal, target rombel or angkatan, "Dibayar dalam" 1..12 with a preview from
  evenInstallments, then POST /student-billing/issue with ONE Idempotency-Key per form state (any change renews it). The
  answer says how many were created and how many were skipped because they already existed. Rombel come from
  GET /student-billing/classes (the bendahara cannot read /classes).
- /rekap: GET /student-billing/recap?month=&feeTypeId=: money received that month by day and method, a notice when payments
  were flagged (counted for nothing), and owed per rombel. Only the answer to the current month/filter is shown (loaded.key).
- v3 (all four): billing-nav.tsx = BillingNav (the four pages as a pill row of links, manager-only ones hidden) + BillingGate
  (capability off / wrong role -> EmptyState). List: StatCards from GET /student-billing/recap (current month), status is a
  SegmentedControl "Status" (Belum lunas default), other filters in a row, local search, 20 per page, "Batalkan" opens an
  alert Dialog with a Field "Alasan" and "Ya, batalkan" (no window.prompt). Jenis: cards (li aria-label = name), "Ubah
  nominal" Dialog, the new-type form in the aside. Terbitkan: 3 numbered cards + ChoiceGroup + Kelas quick buttons, a sticky
  aside "Yang akan terbit" (n siswa x nominal = paling banyak ditagih) and the cicilan plan. Rekap: 4 StatCards, owed per
  rombel sorted by outstanding with a paid bar, money per day as bars. Money StatCards go 1 column on phones (Rp overflows).
  A `getByRole('button', { name: 'Batalkan' })` outside a row also matches the "Dibatalkan" segment: scope it to the row.

## Tagihan sekolah for parents and students ((portal)/portal/tagihan; TGH-03)
- Link on /portal behind student.billing. GET /student-billing/mine (the caller's own children, by guardians.user_id, or the
  student themself), grouped per child (first name + rombel), bills to pay first, "Sudah lunas" folded. One installment is
  offered at a time (nextInstallment); a multi-installment bill lists all its cicilan.
- Pay: "Bayar lewat Virtual Account" / "Bayar lewat QRIS" -> POST /student-billing/installments/{id}/payments, one
  Idempotency-Key per click. While a charge is open (requested/pending) the buttons are hidden and the screen polls every 2 s
  (worker opening the VA/QR) or 10 s (waiting for the money); expired/failed shows "minta yang baru". The VA is shown in
  groups of four (groupDigits) with the bank and expiry on the school clock; QRIS is drawn from qrString with `qrcode`.
  409 payments_unavailable (no PaymentProvider) shows the API's message ("Hubungi sekolah").
- No amounts or bills in the WhatsApp reminder: it only says something is due and links to the portal.

## Ujian, staff pages (apps/web/app/(staf)/ujian; UJN-01/02/03)
- Home card "Ujian" (EXAM_VIEWING) or "Ruang ujian saya" (any other staff member), behind exam.enabled. /ujian lists the
  exam periods (closed ones on request) with ruleSummary; managers (wakasek, admin) create one with PeriodFormFields
  (shared with "Ubah aturan": min attendance %, sakit/izin counted, count-from date, bills that must be paid and which fee
  types). One Idempotency-Key per form state. Every pengawas also sees "Ruang yang saya awasi" from GET /exam/my-rooms.
- /ujian/[id]: rule, close/reopen, and "Boleh ujian": GET .../eligibility, only those who may not sit by default, with
  reasonLabel per reason (never amounts); wali kelas get their own rombels (the API scopes), others pick a rombel.
  There is no single-period read; the page finds its period in the list with includeClosed.
- /ujian/[id]/ruang: rooms with seated/capacity/pengawas, the count of students without a room, create (pengawas from
  /school/members through staffCandidates), "Isi dengan rombel" (POST students {classId}; moves from other rooms; 409
  room_full changes nothing), delete (204 -> z.null()).
- /ujian/ruang/[roomId]: GET attendance; check-in by a scanner typing the card text into the field + Enter (POST /scan,
  the same dynamic card QR as the daily card) or "Catat hadir" (POST /attendance, manual); refusals read through
  checkInProblem. A student who may not sit shows "Belum boleh ujian" with no button. There is no camera scanner on this page.
- v3: exam-parts.tsx = ExamGate (capability/role -> EmptyState), PeriodTabs (nav "Halaman ujian": Boleh ujian / Ruang ujian)
  and ToggleCard (rule checkboxes as cards). PeriodFormFields shows a live "Berlaku: <ruleSummary>" line and takes
  extraActions (Batal). /ujian: my-room cards, period cards with a phase chip (Berlangsung / Akan datang / Selesai /
  Ditutup, from today vs the dates), the form in a sticky aside; a `version` counter refreshes the list after a create.
  /ujian/[id]: rule card, "Tutup ujian" asks in an alert Dialog, 3 StatCards (the "x dari n siswa boleh ujian" line is the
  role=status note), table with reason chips, 20 per page. /ruang: summary badges, room cards ("Pengawas: belum ada"), a
  Dialog before "Hapus". Room: StatCards, seat-number tiles, the scan card is first on phones (order-first) so autoFocus
  does not scroll the page.

## Kartu ujian for parents and students ((portal)/portal/ujian; UJN-01/03)
- Link on /portal behind exam.enabled. GET /exam/mine (own children only), exams that are not over by the school date.
  examCardView(exam, today) decides: `show` (exam day, may sit, not yet in) draws CardQr from the keys the daily card
  already stored on this phone (`absah.card.{studentId}`, the same QR the gate reads, so nothing new is stored); without
  keys it points to the portal home to activate the card. `blocked` lists the reasons (reasonLabel, never amounts) and
  says to contact the school; `before` says whether the child may sit now; `arrived` says the child is checked in.
- The room and seat show as soon as the school arranges them ("Ruang belum diatur sekolah" until then).

## e2e for tagihan siswa and ujian (apps/web/e2e/tagihan-siswa.spec.ts, ujian.spec.ts)
- Both import the 10-student SMP fixture, turn the capability on with PUT /school/capabilities and drive the staff pages as
  the admin: fee type -> issue to a rombel twice (the second says they already have it) -> cancel one with a reason -> recap;
  and exam today -> rooms -> seat VII A -> manual check-in. They do not pay or scan: paying needs the gateway worker and a
  parent login, scanning needs a card phone, both covered by the API tests and the pure helpers. CI judges these specs.

## Sesi offline (PRS-08; lib/offline-queue.ts, lib/sync-sessions.ts, (staf)/offline-sync.tsx)
- Pins api e11b771 (later bumped: see apps/web/package.json; POST /sessions/{id}/sync, GET /gate/board, /workspace/exports). The staff layout mounts <OfflineSync>:
  it sends the queue on load, on `online`, when the tab is visible and every 15 s while something waits, and shows what
  happened per session (terkirim / koreksi diajukan because the session was locked meanwhile / tidak ada perubahan).
  Nothing is dropped: only a SUCCESS removes an item. No answer (TypeError, 408/429/502/503/504) keeps it and counts the try;
  a refusal for good keeps it with the reason (`rejected`) until "Coba lagi"; 401 keeps it for the same user (see U5 below).
- Store (IndexedDB `absah-staff-offline`: `queue`, `cache`; memoryStore in tests and as fallback): the queue is keyed
  `${userId}:${sessionId}` (filling again replaces the entry) and each item keeps its own Idempotency-Key, so a resend after
  a lost reply gets the same answer. capturedAt is the moment of "Kirim". The cache holds copies of /me/context, the Hari ini
  list and the details of the open sessions (prefetched by /hari-ini), shown with "Tanpa sinyal ... pukul HH.MM". Sign-out
  clears the copies (rosters) but not the queue.
- /sesi/[id]: on a transient failure the submit is queued instead of failing ("Disimpan di HP"); a session waiting in the queue
  shows the answers that were given. Corrections of locked sessions are NOT queued (they need a reason and a decision).
- public/portal-sw.js (cache v2) also keeps the page shells of /hari-ini and /sesi/<id> (navigations, plus the x-absah-warm
  requests /hari-ini sends), never API responses; registered by the staff layout in production only.
- e2e presensi-offline.spec.ts: `next dev` has no service worker, so "no signal" is `page.route('**/api/v1/**', abort)`;
  two sessions of one wali kelas are filled that way, then the route is removed and the 15 s retry sends both.

## Papan kedatangan (GRB-08; (staf)/gerbang/papan, lib/gate.ts)
- /gerbang/papan (link on /gerbang; GATE_VIEWERS, behind gate.enabled): GET /gate/board = counts only, per rombel on time / late /
  not in yet (`excused` = covered by an approved izin, shown as "(n izin)" and left out of toChase). Polled every BOARD_POLL_MS
  (5 s) with a self-rescheduling timeout, only while the tab is visible (visibilitychange fetches at once); a failed poll keeps the
  last board and, after BOARD_STALE_MS (20 s) without an answer, a notice says the numbers may have changed. Rombel with most
  students to chase first (boardOrder). Updated time is the server's, on the school clock. No names here: the lists stay on /gerbang.
- e2e papan-kedatangan.spec.ts: board opens at 0, a manual arrival made through the API shows up without a reload.

## Ekspor data sekolah (PLT-11; (staf)/ekspor-data, lib/workspace-export.ts)
- Home card "Ekspor data sekolah" for the admin only (isAdmin; the API gives 403 to others). /ekspor-data: tick "Sertakan berkas
  unggahan" (default on), "Minta ekspor" = POST /workspace/exports with ONE Idempotency-Key per form state (renewed on a change, kept
  after a lost reply, dropped after any API answer; 409 = one is already being built, shown from the API). GET /workspace/exports is
  polled every 3 s only while a row is `queued` (the button then says "Sedang dibuat" and is disabled).
- Done rows show tables, files, size, "termasuk data pengaduan" only when the API says includesTppk (the admin must be a penerima pengaduan
  to get that schema), and "Tersedia sampai" = finished + WORKSPACE_EXPORT_RETENTION_DAYS (7). "Unduh" opens a tab inside the click
  (popup blockers), asks GET .../download for the 5-minute link and points the tab at it; 409 expired/not_ready reloads the list.
  Every download is audited by the API. The page never reads or parses the ZIP.
- v3 page: "Siapkan berkas baru" card left (what the ZIP holds, the tick as a bordered option, the button), "Jaga berkas ini"
  card below it; history right as cards (status tile icon + Chip, summary, "Tersedia sampai", Unduh). Non-admin = EmptyState noAccess.
- e2e ekspor-data.spec.ts: admin of the SD fixture requests, the worker finishes (up to 90 s), the link serves a ZIP containing
  tabel/students.csv and README.txt.

## Capabilities in the web
- Never branch on the school level. Read capabilities from /me/context (active.capabilities) through
  <CapabilitiesProvider> (apps/web/lib/capabilities.tsx); use useCapability(key) for enums and
  <IfCap name="bool.key"> to hide menus and screens. Hiding is cosmetic; the API enforces requireCap.

## Working style
- Before writing code, post a short plan: files to add/change, endpoints used, tests.
- Keep PRs under ~600 changed lines excluding generated files; split otherwise.
- When a requirement is ambiguous, check docs/architecture.md first, then ask.
- Code, comments, commits in English.

## Glossary
rombel = class group; wali kelas = homeroom teacher; guru mapel = subject teacher;
piket = duty teacher; S/I/A = sakit/izin/alpa, H = hadir, T = terlambat; izin = leave request;
pengaduan = the school's complaint channel (module and schema code `tppk`); penerima pengaduan = the appointed
teachers who read it; Pokja = the regional government's working group (not part of the school); UKS = school clinic; PKL = industry internship (SMK);
DUDI = industry partner; 7 KAIH = seven habits journal; MBG = free school meal program.

## Dasbor dan rapor karakter (RKP-05, RKP-06, KEG-04)
- `/dasbor` (admin, kepsek, wakasek; card on the home page) is the "Hari ini" arrival board (U6a, below). The data is still GET
  /dashboard/principal (+ the endpoints of each part); `atRisk` and `mbg` are null when the school lacks the capability, so those parts are absent.
- `/dasbor/yayasan` (RKP-06): GET /dashboard/collections has no school header; the API reads every school in its own tenant. The
  link on /dasbor only shows when that list is not empty. Schools are listed lowest attendance first (lib/dashboard.ts schoolsByAttention).
- /dasbor/yayasan v3: per collection 4 StatCards, a per-school table (coloured attendance bar) and TrendBarChart with the school
  dashboard's axis rule. /rilis v3: releases as a timeline of Cards (newest badged). /integrasi v3: DataHeader, Banners for
  not-admin / not enabled (text kept in role=alert), Keys and Webhooks each in a Card (internals unchanged).
- Rapor karakter (KEG-04) is a button on the rombel's rekap page (ExportButtons with classId): POST /exports/character-reports, then
  the same poll-and-download loop as the rekap files. e2e: rekap.spec.ts covers all three.

## Penilaian DUDI (PKL-04)
- Staff `/pkl/penilaian` (link on /pkl): managers edit the aspects (AspectsEditor: the WHOLE list is saved with one PUT, up/down
  reorder, existing aspects keep their id so the API can tell edit from add/retire) and everyone who may read sees the results table
  plus Unduh Excel/PDF (blob download like /jurnal). The industry supervisor's pages are `/dudi/penilaian` (his students and whether
  the form is open) and `/dudi/penilaian/[id]` (one 0-100 field per aspect, only while the window is `open`). lib/pkl-assessment.ts holds
  the validation (`aspectsRequest`, `scoresRequest`) and the lines (`assessmentNote`). e2e: golden-smk.spec.ts (placement ends in 10 days).


## UI Absah: aturan tetap

Sumber kebenaran visual: `design/boards/*.dc.html` dan `design/ds/absah/tokens.json`. Rencana: docs/ui/SLICING_PLAN.md.
Sejak v4 "lembut", `docs/ui-revamp/v4/DESIGN.md` menang untuk tampilan (dikerjakan per fase; papan masih menggambar palet dan huruf lama).
Bila ragu, desain menang. Bila desain bertabrakan dengan aturan di bawah, berhenti dan tanya.

### Token dan gaya
- Styling: Tailwind CSS v4 (diputuskan 2026-11-24). Sumber tunggal nilai: `design/ds/absah/tokens.json`. `pnpm tokens:build`
  membuat `packages/ui/src/tokens.ts` dan `tokens.css` (jangan diedit; tes gagal bila basi). Kelas yang ada hanya yang
  berasal dari token: `bg-papan`, `text-tinta-muted`, `text-h1`, `text-body`, `rounded-lg`. Kelas bawaan Tailwind seperti
  `bg-red-500` dan `text-xl` sengaja tidak ada. Spasi `--spacing` = 4 px (`h-11` = 44, `h-13` = 52, `h-16` = 64).
- Preflight Tailwind tidak dimuat (halaman lama memakai CSS modules). `packages/ui/src/legacy.css` memetakan nama `--absah-*`
  lama ke token; hapus barisnya bila tidak ada lagi yang memakai.
- Lint melarang literal warna hex di `apps/**`. Butuh nilai nyata (manifest, viewport)? Pakai `color` dari `@absah/ui/tokens`.
- Turbopack bisa menyimpan hasil PostCSS yang basi bila CSS di `packages/ui` diubah. Bila build gagal dengan galat CSS yang
  tidak cocok dengan isi berkas, hapus `apps/*/.next` lalu build ulang.
- Jangan menulis warna hex, ukuran huruf, atau radius di komponen. Pakai token dari `packages/ui`.
- Huruf: Figtree lewat `next/font` (satu berkas variabel di `packages/ui/fonts`, tulisan merek juga). Bobot tertinggi 650; `font-bold` yang
  tersisa diganti `font-semibold` saat berkasnya disentuh. Isi teks HP minimal 15 px, web staf 14 px.
- Jarak kelipatan 4. Radius 8, 12, 20, atau `rounded-kontrol` 14 (tombol, isian, filter), `rounded-ubin` 14 (ubin statistik, kepala tabel), `rounded-kartu` 24 (kartu, panel), `rounded-lapis` 28 (dialog, laci, lembar).
- Satu aksi utama per halaman, `variant="stabilo"` (kuning, `shadow-aksi`), sejak v4 F2f. Hijau (`primary`, bawaan `Button`) untuk aksi per baris atau kartu dan aksi utama di dalam dialog, lembar, dan laci; blok keadaan (kosong, galat, 404) juga hijau kecuali tombolnya satu-satunya aksi halaman itu. Keadaan bersyarat tidak boleh menampilkan dua kuning sekaligus; `a11y.spec.ts` memeriksa ini. Halaman baca tidak punya kuning: jangan membuat tombol demi kuning.

### Aksesibilitas
- Sasaran sentuh minimal 44 px (baris siswa 64, aksi utama 52), jarak antarsasaran 8.
- Tinggi kontrol (v4 F2a, menggantikan V8): tombol, isian, Select, `DateInput`, kotak cari, segmented control, dan tab 44 px di HP maupun laptop. Hanya tombol kecil (`size="36"` atau `"40"`, aksi per baris) yang 36 px mulai 1024 px dan tetap 44 px di HP; jangan menulis `lg:min-h-8` atau `lg:size-9` pada kontrol. Teks isian `isi` 14 mulai 1024 px. Kolom cari di toolbar tanpa garis (kelas `kolom-cari` di `base.css`: `ubin` di atas kartu, putih di atas latar app). Tombol hijau dan pilihan terpilih tidak memakai `shadow-aksi` (hanya `stabilo`); terpilih memakai `shadow-halus`. `danger` bergaris di halaman, penuh di dalam dialog, laci, atau lembar.
- Lebar layar (V9, V10): mulai 1024 px semua halaman staf memenuhi lebar di samping menu, tanpa batas maksimal (`PageMain` semua ukuran, header, `.main` di `data.module.css` dan `shell.module.css`); tanpa breadcrumb (UIX-02). Kolom sempit ala ponsel hanya di bawah 1024 px. Halaman isi presensi (`AttendanceFlow`) di laptop: daftar siswa dua kolom (tiga dari 1800 px) yang menggulir sendiri, panel kanan berisi kemajuan, filter, arti status, total per status, dan tombol kirim. Admin (`NarrowScreenGuard` di `StaffShell`) tidak bisa membuka area staf di layar di bawah 500 px; yang muncul pesan "Buka di layar yang lebih lebar" dengan tombol Keluar. Mulai 1024 px form `forms.form` menyusun isian dalam kolom (min 18rem); yang bukan isian dan isian `textarea` satu baris penuh. Input, Select, dan DateInput maks 30rem (`lg:max-w-120`), jadi filter tidak terentang. Halaman "catat + daftar" memakai `styles.split` (form kiri, daftar kanan mulai 1280 px); halaman dengan konteks memakai `styles.withAside` + `styles.aside` (kolom 22rem di kanan: daftar terkait dari API, panduan singkat). Ruang kosong diisi informasi yang ada datanya, bukan hiasan. Contoh: `/setup` (kemajuan, ringkasan sekolah, fitur aktif), `/izin/baru` (izin menunggu, cara izin dicatat).
- Keadaan kosong (V11): selalu `EmptyState`, tidak pernah `<p className={styles.empty}>`. Pilih `kind`: `empty` (belum ada data), `search` (filter/pencarian tidak menemukan apa pun), `done` (antrean beres: tidak ada yang menunggu atau perlu ditinjau), `noAccess` (peran tidak membuka bagian ini), `offDay` (tidak ada jadwal atau bukan hari sekolah). Beri jalan keluar bila ada: `action` (utama), `secondaryAction`, `tips` (apa yang membuat daftar ini terisi). Tombol hanya ke halaman yang memang bisa dibuka peran itu (contoh: guru tidak membuka `/jadwal`). Di dalam kartu yang sudah berjudul pakai `bare headingLevel="p"`. Halaman tanpa sesi milik sendiri tidak buntu: pimpinan melihat "Hari ini di sekolah" (`SchoolGlance`). Error memakai `ErrorState` (ikon dan nada merah, offline kuning); halaman memuat memakai kerangka selebar halaman (`LoadingPage`); 404 dan error satu halaman ada di tengah ruang kosong.
- Bentuk keadaan (v4 F2e): kosong dan galat = kartu tanpa garis, isi di tengah, lingkaran ikon 56 (warna ikut jenis), judul, satu kalimat, satu tombol. Banner radius 14, latar lembut, tanpa garis. Skeleton mengikuti bentuk isinya. Batang kemajuan dan komposisi 8 px di atas `track`. `Avatar` berukuran 24, 28, 36 (bawaan; kolom pertama tabel), atau 44.
- Keadaan memuat (V13): jangan menulis `<p>Memuat…</p>`. Bagian halaman memakai `LoadingState` dengan `variant` sesuai bentuk yang datang (`rows` daftar, `table` tabel/rekap, `cards` kartu ringkasan, `detail` satu rincian) dan `label` yang menyebut apa yang dimuat (dibacakan pembaca layar). Ia tidak tampil di 200 ms pertama (tanpa kedip), setelah 8 detik bilang koneksi lambat, setelah 20 detik menawarkan Muat ulang. Halaman utuh: `LoadingPage` (loading.tsx); sebelum /me/context menjawab: `AppLoading`. Animasi hanya dari kelas `motion-*` di base.css.
- Menu samping kustom (V12): urutan yang dilihat orang = `arrangeMenu(visibleMenu(ctx), prefs)` di apps/web/lib/menu-prefs.ts: Disematkan, lalu Grup saya, lalu menu bawaan tanpa yang dipindah atau disembunyikan. Preferensi hanya berisi key (tersimpan di browser per akun dan sekolah, `absah.menu.<userId>.<schoolId>`), jadi hak akses tetap dari nav-menu.ts: key yang tidak lagi boleh dilihat dilewati. Satu menu satu tempat (sematkan mengeluarkannya dari grup, dan sebaliknya). Ctrl+K tetap memakai menu bawaan, sehingga menu yang disembunyikan masih bisa dicari. Tombol pin di `SideNav` (`onTogglePin`) bersebelahan dengan tautan, bukan di dalamnya, dan tidak tampil di rail; panel "Atur menu" (`MenuCustomizer`) bekerja pada salinan: Simpan menerapkan, Batal membuang.
- Tanggal, bulan, dan jam memakai `DateInput` (`type="date" | "month" | "time"`, props sama dengan `<input>`): popover kalender, kisi bulan, atau daftar jam dan menit di laptop; pemilih bawaan browser di ponsel. Dua tanggal yang membentuk rentang memakai `DateRangeInput` (satu tombol, dua bulan, klik mulai lalu selesai). Jangan menulis `<input type="date">` polos. Di e2e isi lewat `pickDate(control, nilai)` dan baca lewat `dateField(control)` (helpers.ts).
- Chip 28 px (`small`: 24), 13/600. Status presensi ditulis "ikon H · Hadir" di atas `*-soft`. Tab (`Tabs`, `SegmentedControl variant="underline"`, tautan `BillingNav`/`PeriodTabs`) tanpa wadah dan tanpa garis bawah: terpilih `papan-soft`, teks papan 600. Segmented control: wadah `ubin` di atas kartu (`track` di atas latar app), terpilih putih dengan `shadow-halus`.
- Makna tidak boleh hanya lewat warna. Status presensi = huruf + ikon + kata + warna, urutan tetap:
  Hadir, Telat, Izin, Sakit, Alpa. Status kosong = "Belum diisi" dengan garis putus-putus.
- Kontras teks minimal 4,5 : 1, komponen UI minimal 3 : 1.
- Fokus terlihat: cincin hijau papan 2 px dengan jeda 2 px (token focus), digambar dengan `outline` di `base.css` supaya bayangan (tombol utama, pilihan aktif, kartu) tidak bisa menimpanya. Jangan `outline-none` pada kontrol; wadah yang memotong cincin memakai `focus-visible:!-outline-offset-2`, dan kolom dengan input tanpa tepi menggambar cincin di pembungkusnya (`has-[:focus-visible]`). Stabilo tidak boleh dipakai untuk fokus, kontrasnya terhadap kapur di bawah 3 : 1. Setiap kontrol punya nama aksesibel yang utuh,
  contoh: "Gilang Ramadhan: Hadir. Ketuk untuk mengubah."
- Tidak ada gestur yang menjadi satu-satunya jalan. Tidak ada pengatur waktu yang memaksa.
- Hormati `prefers-reduced-motion`. Tata letak harus tetap rapi dengan huruf diperbesar 130 persen.

### Perilaku
- Tidak ada isian diam-diam. Aksi massal (mis. "Semua hadir") adalah tombol yang terlihat
  dan menyediakan Urungkan.
- Setiap daftar dan formulir punya empat keadaan: kosong, memuat, galat, tanpa sinyal.
- Aksi yang tampak seperti hapus tidak menghapus. "Keluarkan siswa" mengubah status dan
  menyimpan riwayat.
- Kirim presensi selalu lewat ringkasan, dan memakai Idempotency-Key.

### Bahasa layar
- Bahasa Indonesia sehari-hari. Ikuti tabel Hindari/Pakai di papan Sistem-UI.
- Tidak ada istilah teknis di layar guru, orang tua, dan siswa (sinkronisasi, validasi, API, kode galat).
- Semua teks layar disimpan di `packages/ui/messages/id.ts`, bukan tersebar di JSX.

### Kode
- Komponen UI bersama hanya di `packages/ui`. Halaman tidak berisi gaya bebas.
- Tidak ada percabangan `if (jenjang)`. Pakai `useCapability` atau `<IfCap>` (`lib/capabilities.tsx`); server memakai `requireCap`.
- Tipe dan skema data berasal dari `@absah/contracts` (git dependency dari absah-api). Jangan menulis tipe API manual.
- Halaman staf memanggil `api()` dari klien (lihat bagian Session and workspace); jangan mengubah pola ini tanpa keputusan (docs/ui/SLICING_PLAN.md, pertanyaan 2). Halaman baru di luar `(staf)` memakai Server Component bila tidak butuh sesi.
- Setiap komponen baru: satu story, satu tes aksesibilitas, dan keempat keadaan di atas.
- Jangan menambah dependensi tanpa menulis alasannya di deskripsi PR.

### Kerangka halaman (U3)
- Menu staf adalah data di `apps/web/lib/nav-menu.ts` (`STAFF_MENU`): label, rute, ikon, syarat peran dan capability. Menu samping
  (>= 1024 px), lembar menu di HP, dan kelak bilah bawah membacanya lewat `visibleMenu`. Halaman baru yang perlu menu: tambahkan
  satu entri di sana, dengan daftar peran dari `lib/*` yang sama dengan halamannya. Entri yang tidak boleh dilihat tidak dirender.
  Tes memeriksa tiap tautan menunjuk `app/(staf)/<rute>/page.tsx` dan berkas itu tidak menyebut jenjang.
- `StaffShell` (`app/(staf)/staff-shell.tsx`) membungkus semua halaman staf. Halaman tetap memiliki `<main>` sendiri; kerangka bukan
  landmark `main`. `/sesi/` tidak memakai bilah atas di HP. Tautan menu tidak di-prefetch.
- Setiap route group punya `loading.tsx`, `error.tsx`, `not-found.tsx` dari `@absah/ui` (`LoadingPage`, `ErrorPage`, `NotFoundPage`).
  `error.tsx` tidak pernah menampilkan teks galat itu sendiri. Berkas ini `'use client'` karena barrel `@absah/ui` memakai konteks React.
- Portal memakai `PortalFrame` (satu kolom, maks 480 px). Kios belum memakai kerangka: header dan layarnya dikerjakan di U7d.

### Beranda guru dan gaya dasar (U4a)
- `/hari-ini` memakai `groupToday` (`lib/session-clock.ts`): sesi yang sedang berlangsung ditentukan dari jam server (header `Date` jawaban API,
  sampai `TodayResponse` punya `serverNow`), dibaca di zona waktu sekolah. Status presensi selalu dari API; klien tidak menghitungnya.
  Satu tombol utama (stabilo) per layar: kartu "Sedang berlangsung". Baris sesi lain adalah tautan tanpa tombol.
- Bilah bawah guru (`TEACHER_BAR` di `lib/nav-menu.ts`) hanya untuk guru/wali kelas yang bukan pengelola. Empat tab harus punya halaman
  nyata; ganti Izin dan Menu dengan Jadwal dan Riwayat bila halamannya sudah ada.
- `base.css` diimpor ke layer CSS `base` (di bawah `utilities`; urutan dideklarasikan di `globals.css`). Aturan tanpa layer mengalahkan semua kelas
  Tailwind: jangan menambah aturan elemen (`a`, `button`, ...) di luar layer. CSS modules tetap menang atas keduanya.
- Spec a11y Storybook gagal juga pada `color-contrast` yang tidak bisa diputuskan axe: rasio 1:1 (teks sewarna latar) dilaporkan axe sebagai
  `incomplete`, bukan `violation`.
- Axe tidak bisa memutuskan kontras bila teks berdiri di atas gradien (`background-image`), pseudo-elemen absolut berlatar (`::before`), atau `<svg>` (termasuk `<text>` di dalam svg). Jangan mematikan aturan: tempatkan teks di atas latar rata (pelat `bg-kapur`, atau elemennya sendiri berlatar `bg-*` yang dipakai penuh), bawa hiasan ke area tanpa teks (kilau `.auth-sheen` hanya di bagian atas kolom), dan tulis angka grafik sebagai HTML di samping atau di atas svg (`HeroRingCard`, `TrendBarChart`). Pasangan warna di atas tint hiasan dikunci di `tokens.test.ts`.
- Elemen `sr-only` (absolut) di dalam wadah `overflow-x-auto` tanpa leluhur `relative` keluar dari pemotongan dan melebarkan halaman: wadah gulir harus `relative` (`WeekGrid`).
- Tombol selebar penuh butuh `box-border` (sudah di `button-styles.ts`); `PageMain` (`@absah/ui`) adalah `<main>` halaman dan tempat padding-nya.

### Layar isi presensi (U4b)
- Aturannya ada di satu tempat murni: `packages/ui/src/features/presensi/reducer.ts` (dites tanpa React). Layar (`AttendanceFlow`) hanya menggambar
  state dan mengirim aksi. Jangan menaruh aturan presensi di halaman atau komponen.
- Semua siswa mulai "Belum diisi" (`?`), kecuali yang sudah diisi sumber resmi (izin, gerbang). "Semua hadir" adalah tombol yang terlihat dengan
  Urungkan, bukan nilai bawaan; hanya mengubah yang `?`, dan tombolnya hilang saat tidak ada yang `?` atau filter Tidak hadir aktif.
  Memilih apa pun sesudahnya menghapus Urungkan: Urungkan tidak pernah membatalkan pilihan yang dibuat sesudah "Semua hadir".
- Tombol utama: masih ada `?` -> "Lihat n siswa yang belum diisi"; lengkap -> "Periksa dan kirim". Tidak ada jalan mengirim kelas yang belum lengkap.
- Yang dikirim tetap hanya pengecualian (bukan Hadir, bukan `?`, bukan yang terkunci sumber resmi); API tidak berubah.
- Kunci idempoten dipegang halaman per isi kiriman (`JSON.stringify(body)`): kiriman yang sama memakai kunci yang sama, isi berbeda memakai kunci baru.
- `Sheet` memfokuskan dirinya sendiri saat terbuka, bukan kolom pertama (di HP kolom terfokus membuka keyboard). Eyebrow `Sheet` ikut nama dialog
  untuk pembaca layar dan digambar sekali. `AttendanceFlow` memegang area gulir daftar sendiri (header, filter, footer ada dalam alur, tidak menimpa baris).
- E2E mengisi sesi lewat `fillSession` / `markStudents` / `pickStatus` / `sendReview` di `apps/web/e2e/helpers.ts`; jangan menulis ulang urutan kliknya.

### Presensi tanpa sinyal (U5)
- Tidak ada arsitektur baru: antrean IndexedDB (`lib/offline-queue.ts`), `syncPending` (`lib/sync-sessions.ts`) dan `<OfflineSync>` yang ada.
  Item antrean kini punya `attempts`, `nextAttemptAt` dan `rejected` (field opsional, versi IndexedDB tetap 1).
- Jeda antar percobaan otomatis tumbuh per item: 15 dtk, 30 dtk, 1 mnt, 2 mnt, paling lama 5 mnt (`backoffMs`). "Kirim sekarang" dan
  event `online` melewati jeda (`force`). Kunci idempoten per item tidak pernah berubah, jadi kirim ulang aman. Hanya SUKSES yang
  menghapus item.
- Penolakan permanen dari server (mis. batas ubah lewat) tidak menghapus item: ia tinggal, dengan kalimat API-nya ("Presensi X-2 belum
  terkirim. ... Hubungi wali kelas."), sebagai Banner galat dengan "Coba lagi" (`retry`), dan tidak dikirim lagi sebelum tombol itu.
  Satu penolakan tidak menahan sesi berikutnya; tidak ada jawaban menghentikan satu putaran.
- Layar isi presensi: `offline = !navigator.onLine || data dari salinan`. Offline: banner kuning "Tidak ada sinyal. Presensi disimpan di
  HP ...", tombol utama "Simpan presensi di HP", tombol lembar "Simpan di HP", lalu layar "Tersimpan di HP" dengan lencana "Menunggu · n"
  (`waitingCount`). Saat n menjadi 0 layar itu berubah menjadi "terkirim". Tetap lewat lembar ringkasan.
- Beranda guru: sesi yang masih di antrean keluar dari kartu utama dan masuk kelompok "Menunggu dikirim" (`SessionItem` varian `waiting`).
- Keluar akun dengan antrean menampilkan dialog jumlah presensi yang belum terkirim (`SignOutButton`). Antrean tidak dihapus saat keluar;
  ia terkirim saat pengguna yang sama masuk lagi (antrean per user).
- `<OfflineSync>` mengukur tingginya sendiri ke `--offline-notice` (di `<html>`); layar setinggi HP (`h-dvh`) mengurangkannya. Tanpa itu
  footer layar isi presensi terdorong keluar layar saat banner tampil.
- Tidak memakai Background Sync: ia hanya Chromium, dan menjalankannya di service worker berarti menulis ulang aturan di atas (jeda,
  penolakan, kunci) di runtime kedua tanpa akses ke sesi UI. Kirim saat aplikasi dibuka, kembali online, tab terlihat, atau tiap 15 dtk.
- E2E `presensi-offline.spec.ts`: satu handler `page.route` mencatat tiap `/sessions/:id/sync` dengan Idempotency-Key-nya; tiga kirim
  pertama setelah sinyal kembali tidak dijawab, yang keempat sampai; kunci sama di semua percobaan dan tiap presensi dijawab sekali.

### Papan "Hari ini" admin (U6a; `app/(staf)/dasbor`)
- Papan Main = `/dasbor` (keputusan Q3), bukan `/hari-ini` (itu daftar sesi guru). Judul "Hari ini"; tanggal, semester (dari `/reports/semesters`) dan
  "diperbarui hh.mm" (waktu muat dasbor, jam sekolah).
- Tiap bagian memanggil datanya sendiri lewat `useSection` (`lib/use-section.ts`) dan punya empat keadaan lewat `BoardSection` (`@absah/ui`):
  memuat, kosong, galat (Coba lagi), tanpa sinyal. Bagian yang lambat atau rusak tidak menahan yang lain. Reload setelah aksi hanya bagian terkait.
- Angka dari API apa adanya; klien tidak menghitung rekap. Keterangan di bawah angka hanya yang API tahu: "Hadir" = `presentRate` dan `days` dari
  dasbor; "Izin" = jumlah izin menunggu. Tidak ada "rata-rata telat n menit", "dipulangkan dari UKS", "orang tua sudah diberi tahu": API tidak mengirimnya.
- Sesi belum diisi = sesi `open` yang jamnya sudah lewat (`groupToday(...).unfilled`, jam server dari header `Date`); "Lewat" = `overdueText`.
  Tindakan = "Buka" (ke `/sesi/[id]`), bukan Ingatkan.
- Disembunyikan karena belum ada endpoint (dicatat di PR U6a, antrean absah-api): **Ingatkan** per sesi dan semua; **Unduh rekap hari ini**
  (`POST /exports` hanya per semester); aksi "Hubungi orang tua" / "Catat ke BK" pada peringatan dini (diganti "Lihat detail" ke /peringatan-dini).
- Setujui/Tolak izin: dialog (`alertdialog`) menyebut dampaknya; satu Idempotency-Key per (izin, jawaban), disimpan setelah jawaban hilang dan dibuang
  setelah API menjawab. Bagian MBG hanya bila `mbg.enabled` dan peran MBG_READERS; "Papan kedatangan" hanya bila `gate.enabled` dan GATE_VIEWERS.
- Tabel `Table` perlu `caption` yang berbeda dari nama bagian (dua landmark dengan nama sama gagal di axe).

### Pola halaman Data (U6b; contoh: `app/(staf)/siswa`)
- Urutan tetap: `DataHeader` (judul, satu baris konteks dari API, aksi) → `DataToolbar` (cari, filter `Select`, status `SegmentedControl`) → `Table`
  (nama sebagai `Th scope="row"`) → "Menampilkan n" + "Muat lebih banyak" (cursor). Halaman Rombel, Mapel, Jadwal, Guru memakai urutan yang sama.
- Empat keadaan: memuat (`SkeletonRows`, baris lama tetap tampil saat filter berubah), kosong (`EmptyState`), galat (`ErrorState` + Coba lagi),
  tanpa sinyal (`Banner kind="offline"`, hanya bila `isTransient`).
- Mengeluarkan orang dari daftar = `ExitDialog` (alertdialog): menyebut data tidak dihapus, alasan wajib dipilih dulu (tidak ada yang terpilih
  sebelumnya, tombol mati sampai dipilih), satu Idempotency-Key per (baris, jawaban). Jangan `window.confirm`.
- Tombol tanpa endpoint **dihapus**, tidak dimatikan: Tambah siswa, Ubah identitas siswa, Ekspor Excel (belum ada di absah-api; dicatat di PR U6b).
- Guru dan staf (`/staf`): satu baris per keanggotaan (peran), karena `PATCH /school/members/:id` mengaktifkan atau menonaktifkan satu peran, bukan satu
  orang. Admin tidak ditawari menonaktifkan dirinya sendiri (API menolak). Tautan undangan hanya tampil sekali (dari respons POST), maka disalin dari drawer.
- Jumlah total tidak ditulis bila API tidak mengirimnya (daftar siswa memakai cursor tanpa total): subtitle memakai jumlah rombel dari `/classes`.

### Pola wizard (U8; contoh: `app/(staf)/setup`)
- Satu pertanyaan per langkah. `Stepper` (nomor + kata + `aria-current="step"`; di HP hanya label langkah aktif) di atas, `Field`/`ChoiceGroup` di tengah,
  `WizardNav` (Kembali kiri, aksi kanan) di bawah. Kemajuan tersimpan di server per langkah (`PUT /school/setup/steps/:step`); halaman hanya membuka langkah
  `todo` pertama.
- `ChoiceGroup` = fieldset + radio berbentuk kartu. Nama radio hanya labelnya; penjelasan lewat `aria-describedby`. Radio memakai `relative z-10` supaya klik
  tidak tertahan overlay label (tes Playwright `check()` menggantung 90 detik tanpanya).
- Ringkasan "Yang aktif untuk ..." (`PresetSummary`, `data-testid="preset-summary"`) dihitung dari `presetCapabilities` yang sama dengan server, tampil sebelum menyimpan.

### Aksesibilitas dan bahasa (U9a)
- `apps/web/e2e/a11y.spec.ts` menjalankan axe (WCAG 2.1 A dan AA) pada halaman admin yang sudah dipindah (setup, dasbor, siswa, rombel, mapel, jadwal, staf)
  dan halaman publik (masuk, lapor, lacak), terang dan gelap, laptop dan HP. Halaman baru yang selesai direstyle ditambahkan ke `ADMIN_PAGES`.
  Storybook axe hanya menguji komponen sendiri; spec ini menangkap yang baru muncul setelah dirakit (dua landmark sama nama, label menunjuk ke tidak ada).
- `packages/ui/src/repo-conventions.test.ts`: (1) setiap kelas `text-*` ukuran dan kelas warna palet kita (`tinta`, `kapur`, `papan`, `garis`, status) harus
  ada di `tokens.css`; kelas yang tidak ada tidak menghasilkan gaya dan tidak menghasilkan galat (`text-h3` begitu di tiga halaman); (2) daftar `MOVED`: halaman
  yang sudah memakai `messages/id.ts` tidak boleh punya kalimat yang diketik langsung di JSX. Halaman yang selesai direstyle masuk daftar ini.
- Halaman lama (sekitar 110 berkas, 1000 teks) tidak dipindah massal: dipindah bersama restyle masing-masing, supaya satu PR tetap bisa ditinjau.

### Anggaran performa (U9b)
- `pnpm --filter @absah/web budget` (jalan di CI setelah `pnpm build`): jumlah gzip semua skrip yang diunduh browser saat pertama membuka tiap halaman
  statis, dibaca dari HTML hasil build. Batas di `apps/web/scripts/budget.json`: 330 kB untuk halaman mana pun (terbesar saat ditetapkan 310,5 kB), 260 kB untuk
  halaman masuk (240 kB), 310 kB untuk lapor (295 kB). Dasar bersama (React, Next) sekitar 240 kB; sisanya halaman itu sendiri dan zod dari `@absah/contracts`.
- Menurunkan batas boleh kapan saja; menaikkan hanya dengan alasan di PR. `--table` mencetak semua halaman dari terbesar.
- Penyebab pertumbuhan 310 ke 359 kB (UIX-02): `@absah/ui` tidak mendeklarasikan `sideEffects`, sehingga satu impor dari barel `index.ts` memuat semua fitur (presensi, papan, auth, dasbor), dan satu impor dari `@absah/contracts` memuat semua skema zod. Kini `packages/ui/package.json` berisi `"sideEffects": ["*.css"]` dan `next.config.ts` memakai `optimizePackageImports: ['@absah/contracts']`. Berkas CSS baru yang diimpor lewat JS tetap aman (`*.css`); modul baru yang bergantung pada efek samping saat dimuat harus didaftarkan di `sideEffects`. Terbesar setelah itu 322,4 kB (`/izin`).
- Tidak dipakai: Lighthouse di CI (skor kinerja bergeser antar-mesin CI, sehingga memblokir PR tanpa sebab); regresi visual dengan screenshot (huruf dan anti-alias
  beda antara macOS dan Linux CI, baseline tidak bisa dipakai bersama). Gantinya: anggaran ukuran (deterministik), axe (U9a), dan screenshot di `docs/ui/` sebagai bukti PR.

### Gerak (UA1)

- Durasi dan kurva hanya dari token gerak (`motion-cepat` 180 ms, `motion-biasa` 240 ms, `motion-masuk` 280 ms, `motion-rayakan` 600 ms; `ease-masuk`, `ease-keluar`). Sumbernya `design/ds/absah/tokens.json`; di komponen pakai `duration-(--motion-biasa)`, bukan angka ms. Keyframes dan kelas `motion-*` ada di `packages/ui/src/base.css`. Dijaga oleh `repo-conventions.test.ts`.
- Hanya animasikan `transform` dan `opacity` (dua pengecualian yang digambar papan: goresan centang dan cincin hitung mundur). Tidak ada pustaka animasi baru; cukup CSS. `useReveal` (GSAP, layar lebar staf) adalah peninggalan yang tidak diperluas.
- Setiap gerak ada di papan `Motion-UI` beserta alasannya. Gerak baru: tambahkan ke papan lebih dulu, tanya sebelum membuat. Peta 12 gerak ke komponen ada di Storybook (Gerak/Komponen, "Peta 12 gerak").
- Setiap gerak punya perilaku `prefers-reduced-motion` (keadaan akhir tanpa perjalanan). Gerak berulang lebih dari 5 detik wajib punya tombol "Jeda animasi".
- Layar pengaduan, keluar otomatis, dan galat berat hanya muncul dan memudar: tidak bergetar, tidak berkedip, tidak merah.
- Komponen: `Spinner`, `CheckDraw`, `CountdownRing` (angka dan cincin dari satu jam; pembaca layar hanya diberi tahu saat mulai, 10 detik terakhir, dan selesai), `StepList` (status diatur halaman dari kemajuan sungguhan, tidak pewaktu palsu), hook `useShake(hitungan)` dan `useReducedMotion()`. `Button loading` memakai `Spinner` dan tetap berwarna; yang abu-abu hanya tombol nonaktif.

### Masuk (UA2; `app/(akun)/masuk`)

- Satu layar `/masuk` dengan tiga tab (Guru dan staf, Orang tua, Siswa). `/masuk/hp` tetap ada (PWA dan tautan lama) dan membuka tab Orang tua. `?jalur=` memilih tab, `?lanjut=` tujuan setelah masuk (hanya jalur satu situs).
- Kerangka `AuthShell` (`packages/ui/src/features/auth`): panel merek 600 px di kiri mulai 1024 px, satu kolom di HP. Panel contoh bersifat dekoratif (`aria-hidden`) dan berulang 14 detik, jadi tombol "Jeda animasi" selalu ada.
- Semua angka waktu di `apps/web/lib/auth-config.ts`. Jawaban server dipetakan `lib/auth.ts` (`AuthError.kind`: invalid, locked, offline, unreachable); pesan tidak pernah menyebut mana yang salah (email atau kata sandi) dan tidak membocorkan apakah akun ada.
- Kode (WhatsApp, autentikator) memakai `CodeInput`: SATU input digambar enam kotak, masuk sendiri pada angka ke-6, tempel dibaca di `onPaste` (maxLength memotong "481 723"). Kode salah: kotak bergetar (`useShake`), isian kosong.
- Setelah berhasil: `CheckDraw` dan `StepList` yang mengikuti pemuatan sungguhan (`lib/home.ts`), pindah segera begitu siap, paling lama `maxWaitAfterSignInMs`. Layar itu dimuat lazy supaya zod tidak masuk muatan pertama `/masuk` (anggaran 260 kB).
- Kata sandi atau token tidak pernah di URL, log, atau localStorage. Tombol Tampilkan/Sembunyikan memakai `aria-pressed`; tempel tidak diblokir.

### shadcn dan popover (SH1)

- Komponen `packages/ui` bertahap diganti dengan sumber shadcn/ui (registry `new-york-v4`, diambil dengan `pnpm dlx shadcn@latest view <nama>`), TETAPI warna, radius, dan ukuran dipetakan ke token Absah: `bg-popover` = `kapur-raised`, `border` = `garis`, `bg-accent` = `papan-soft`, radius `lg`, baris 44 px di HP (40 di laptop). Jangan menjalankan `shadcn add` langsung: ia menulis kelas tema bawaan (`bg-popover`, `text-muted-foreground`, `animate-in`) yang tidak ada di sini. `cx` menggantikan `cn` (tailwind-merge tidak mengenal ukuran teks token).
- Sudah: `Popover`, `Command` (cmdk), dan `Select`. Popover dan Command SENGAJA tidak diekspor dari barrel `@absah/ui`: barrel tidak ter-tree-shake, dan keduanya (Radix popover, cmdk, floating-ui, sekitar 35 kB) akan masuk muatan pertama semua halaman. `Select` memuatnya lazy (`select-popover.tsx`) hanya di layar lebar, setelah mount; impor dari berkas komponen bila perlu. `Select` punya props dan anak `<option>` yang sama dengan `<select>`, jadi halaman tidak berubah. Mulai 1024 px ia tampil sebagai popover (pencarian bila 8 pilihan atau lebih); di bawahnya tetap pilihan bawaan peramban (paling mudah di HP Android murah). `<select>` asli tetap ada di halaman (tersembunyi) sebagai pembawa `name`, `required`, dan event `change`, jadi `onChange` menerima event sungguhan. Anak `<option>` yang tidak bisa dibaca (komponen yang merender option) jatuh ke `<select>` bawaan.
- Popover muncul tanpa animasi: dropdown bukan salah satu dari 12 gerak papan Motion-UI. Sejak v4 F2d lapisan (popover, dialog, laci, lembar, toast) memakai `shadow-lapis` tanpa garis: popover radius 20 dengan item radius 12 setinggi 40 px di laptop (44 di HP); dialog, lembar, dan laci radius `lapis` 28 (laci 480 px, sudut kiri); tirai `tinta` 34 persen dengan blur 5 px (gelap: tirai tetap gelap, toast gelap memakai warna kartu bergaris). Ikon dialog lewat prop `icon` (tanpa bawaan), dipasang per halaman saat halamannya digarap.
- E2E memilih lewat `choose(locator, opsi)` di `e2e/helpers.ts` (bekerja untuk `<select>` dan popover); jangan memanggil `selectOption` langsung. `popover.spec.ts` mengklik popover sungguhan.
- Kolom teks tetap `<input>` biasa (keputusan: popover di atas kolom ketik mengganggu keyboard HP).

### Tema terang dan gelap (TL1)

- Tema dipilih orang lewat `ThemeSwitch` (Sistem, Terang, Gelap) di menu staf, dan disimpan di `localStorage` perangkat itu (`absah-tema`), bukan di akun: tidak perlu permintaan ke server dan tidak ada kedipan. Pilihan Terang atau Gelap mengalahkan pengaturan sistem; Sistem menghapus atribut dan mengembalikan keputusan ke `prefers-color-scheme`.
- Cara kerjanya: atribut `data-theme="light|dark"` di `<html>`, dibaca `tokens.css`. `tokens.css` dihasilkan `build-tokens.mjs` dari `tokens.json`; JANGAN menulis blok warna tema dengan tangan. Gelap ada dua jalur dengan nilai sama (mengikuti sistem, dan dipilih), dan `tokens.test.ts` menjaganya.
- Skrip kecil di `<head>` (`THEME_INIT_SCRIPT`, di `theme-script.ts`) memasang `data-theme` sebelum cat pertama. Ia sengaja tanpa React dan tanpa `'use client'`, karena layout akar (server) menyisipkannya; hook ada di `theme.ts` (client). Dua berkas ini tidak boleh digabung.
- Kelas warna tetap token (`bg-kapur`, `text-tinta`): satu kelas bekerja di kedua tema. Warna tidak boleh ditulis per tema di komponen.
- E2E `tema.spec.ts` membaca warna asli halaman di laptop dan HP, dan menjalankan axe pada Terang dan Gelap yang dipilih berlawanan dengan pengaturan sistem.

### Menu samping staf (SB1; `app/(staf)/staff-shell.tsx`)

- Susunan kolom 256 px di laptop: ATAS tetap (merek, lalu kartu sekolah), TENGAH menggulir (menu), BAWAH tetap (akun). `AppShell` menerima `sidebarHeader` dan `sidebarFooter` untuk itu; tanpa keduanya kolomnya satu blok menggulir seperti dulu. Akun dan Keluar tidak boleh ikut tergulir: menu admin panjang.
- Sekolah (`SchoolSwitcher`): satu sekolah = kartu biasa, tanpa tombol; lebih dari satu = tombol yang membuka daftar pendek (popover). Akun (`AccountMenu`): avatar huruf pertama, nama, dan peran di sekolah aktif; popover berisi Tampilan (tema), Notifikasi di HP ini, Catatan rilis, dan Keluar. Isi popover itu hal milik orang, bukan milik sekolah: itu sebabnya "Notifikasi di HP ini" dan "Catatan rilis" pindah dari `STAFF_MENU` ke `ACCOUNT_LINKS` di `lib/nav-menu.ts`.
- Di HP tidak ada popover: lembar Menu memuat Select sekolah, menu, lalu blok akun yang sama (`accountRows` di `staff-shell.tsx` dipakai kedua tempat). Guru dengan bilah bawah tetap memakai tab Akun (`/pengaturan`) dan tombol Keluar di beranda.
- Grup menu yang berjudul bisa dilipat (`SideNav collapsible`). Grup yang memuat halaman saat ini selalu terbuka dan tidak bisa ditutup; sisanya mulai tertutup dan mengingat pilihan orang itu di peramban (`absah-menu`). Grup tertutup tidak dirender sama sekali (tidak ada yang bisa di-Tab). Tanpa `collapsible` semuanya terbuka seperti sebelumnya. Ikon chevron berganti arah TANPA animasi: putar chevron tidak ada di papan Motion-UI.
- Popover sekolah dan akun dimuat lazy (potongan terpisah, sama seperti `Select`), hanya di layar lebar. Tombolnya ada sejak awal; ketukan sebelum potongan tiba membuka popover begitu tiba, jadi tidak ada ketukan yang hilang.
- Keluar memakai `useSignOut` (`sign-out-button.tsx`): bila ada presensi menunggu di HP, orang diberi tahu jumlahnya dulu. Satu dialog di `StaffShell` melayani popover maupun lembar. Beranda tetap punya tombol Keluar sendiri.

### Tampilan segar dan pencarian (RF1)

- Palet: lihat "Tata letak CMS (CMS1)". Versi 3 (hijau terang `#0B7A52`) sudah digantikan palet CMS di versi 4.
- Warna HANYA lewat token. Ganti warna merek = ubah `tokens.json` lalu `pnpm tokens:build`; tes e2e dan kode tidak boleh menulis hex (`e2e/tema.spec.ts` membacanya dari `@absah/ui/tokens`).
- Tata letak: di laptop Cari ada di menu samping (`SearchTrigger` di `sidebarHeader`, tanpa strip atas sejak UIX-02); HP punya tombol Cari di bilah atas. `PageMain` memberi tepi 16, 24, lalu 32 px menurut lebar layar dan jarak antarblok 16 px (HP) atau 24 px (mulai 1024 px). Kartu `BoardSection` berjudul `text-body-strong`; keadaan kosongnya `EmptyState bare` (tulisan saja, tanpa kotak di dalam kotak). Angka besar papan memakai `text-angka`.
- Pencarian Ctrl+K (Cmd+K di Mac): `CommandPalette` (cmdk dalam dialog Radix) dimuat lazy saat pertama dibuka, dan `SearchTrigger` mulai mengunduhnya saat disorot. Isinya: Halaman (persis menu yang boleh dilihat orang itu + tautan akun), Tindakan (Tampilan terang, gelap, sistem; Keluar), Pindah sekolah, dan Siswa (hanya bila boleh membaca siswa; dua huruf atau lebih, jeda 250 ms, enam hasil lewat `GET /students?q=`, dibuka sebagai `/siswa?q=nama`). Kelompok dari server memakai `remote` supaya tidak disaring ulang. Palet tanpa animasi masuk (bukan satu dari 12 gerak Motion-UI).
- Tambah isi palet = tambah `CommandAction` di `paletteGroups` (`staff-shell.tsx`); jangan menulis palet kedua.

### Tata letak CMS (CMS1)

- Palet: `tokens.json` versi 8 (v4 "lembut"). Main papan `#1E5B4B` (hover `#174A3D`), second stabilo `#F2C14E`, netral hangat tipis kapur dan latar app `#F6F8F4` (teks tidak ikut menguning), kartu putih, tinta `#24312B`, menu samping satu warna dengan latar app. Tema gelap: papan `#6BC0A3` dengan teks tombol `#10201A`, hover `#86D0B7`, latar `#121916`, kartu `#1A2420`. Warna status dan nilai lain: `docs/ui-revamp/v4/DESIGN.md` Bab 2. Proporsi per layar: sekitar 80% netral, 15% main, 5% second.
- Menu samping laptop (sejak v3/V2, terang): 248 px mulai 1280 px, rail ikon 72 px dari 1024 sampai 1279 px (label jadi `title` dan teks pembaca layar, semua grup terbuka, `useRailScreen`), lembar Menu di bawah 1024 px. Item aktif: `sidebar-aktif`, teks papan tebal, penanda 4 px papan di tepi kiri, `aria-current`. Lencana hitungan lewat `SideNavItem.badge` (angka + kalimat pembaca layar). Token tetap bernama `sidebar-*`. Cincin fokus papan dengan celah warna menu; stabilo tidak pernah jadi cincin fokus.
- Tanpa strip atas (UIX-02): area di samping menu satu permukaan `kapur-raised` (`surface-content` di `AppShell`); tema diganti dari menu akun.
- Jalan ke beranda (UIX-02 E1): butir "Beranda" (`HOME_LINK` di `lib/nav-menu.ts`) paling atas di menu samping, rail, dan lembar Menu HP, aktif hanya di `/`. Butir ini sengaja di luar `STAFF_MENU` (`SideNavItem.fixed`): tidak bisa disematkan, disembunyikan, atau dikelompokkan, tidak muncul di Pintasan, dan tanpa topik panduan. Merek di atas menu dan Ctrl+K "beranda" juga membuka `/`.
- Kartu putih dengan bayangan tipis (`.card-surface` di `base.css`): `Card`, `BoardSection`, `Table`, kotak status. Kotak status dasbor putih; warna hanya di chip huruf (hijau penuh hanya pada chip Hadir). Tabel (v4 F2c): kepala kolom 13/500 tanpa latar, baris 60 px (`dense` 48 px, `flat` masih 44 sampai halamannya jadi kartu di F4), sorot `papan-tipis` bersudut membulat (dilukis di sel, tabel memakai `border-separate`, jadi garis ditaruh di sel, bukan di `tr`).
- Sukses tidak berwarna hijau (hijau milik aksi dan Hadir): centang dengan teks tinta.
- Tanpa preflight Tailwind, elemen `w-full` yang punya padding WAJIB `box-border`, kalau tidak ia melebar keluar wadah.

### Halaman masuk (MA1)

- `AuthShell`: formulir di kiri (rata tengah, logo dalam kotak putih di atas judul, latar putih dengan kilau hijau tipis `.auth-sheen`), panel di kanan sebagai kartu (`BrandPanel`, latar titik `.auth-dots`) berisi diagram 8 bagian Absah di sekeliling logo. Panel bergerak (MA2, kelas `auth-*` di `base.css`): diagram tersusun sekali, lalu garis mengalir dan tiap bagian memancarkan cincin bergiliran (8 detik). Karena lebih dari 5 detik ada tombol jeda di kaki panel; dengan gerak dikurangi tidak ada yang bergerak dan tombolnya hilang. Pojok kanan atas formulir: `ThemeToggle`. Di HP hanya formulir (plus tombol tema).
- Bagian diagram adalah daftar sungguhan (`Yang terhubung di Absah`), garisnya dekorasi.

### Kontrol isian (IN1)

- Pilihan SELALU `Select` dari `@absah/ui` (popover di laptop, pemilih bawaan di HP); `<select>` polos di `apps/web/app` sudah tidak ada. Isian teks `Input`, teks panjang `Textarea`. Kelas `forms.input`/`styles.input` hanya tersisa untuk `type="file"`.
- `<select>` tersembunyi di dalam `Select` berpopover kini berada SETELAH tombolnya: `<label>` yang membungkus seluruh kontrol menamai anak pertamanya yang bisa diberi label, yaitu tombol. Helper e2e `choose()` mencari select di kedua sisi.
- Kontrol yang ditulis polos (tanpa kelas apa pun) mendapat gaya yang sama dari `base.css` (tinggi 44 px, garis kuat, radius `kontrol`, fokus berbatas papan dengan halo); kotak centang dan radio memakai warna papan dan ukuran 20 px. Kontrol dengan kelas apa pun dibiarkan pada kelasnya.

### Halaman CMS bergaya kartu (PG1, ringkas PG2)

- Dasbor sekolah, "Sesi saya", dan Kegiatan (Izin, "Semua sesi", dan Rekap sejak UIX-02 memakai halaman daftar datar, di bawah) memakai satu pola dari `packages/ui/src/features/dashboard/dashboard-parts.tsx`: baris `StatCard` ringkas (chip ikon 24 px + judul, angka, meter tipis opsional, satu baris rincian dengan `title`; sekitar 120 px, lima muat sebaris; memuat = `StatCardSkeleton`), lalu `DataCard` (judul kiri; `SearchBox`, filter `Select`, `SegmentedControl` dengan `count` di kanan) berisi `Table bare` atau grid kartu, dan `Pagination` (`usePaged`) di kaki.
- Dasbor (v3, V4; atas ke bawah, urutan board Hari-ini-v3): `PageHeader` | `HeroRingCard` (rate API, persen bagian dari `days`, sparkline dari `trend`) + `StatGroupCard` Masuk sekolah (H, T, tercatat; rombel telat terbanyak) + `StatGroupCard` Tidak hadir (I, S, A; rombel alpa terbanyak) | tren 14 hari (`TrendBarChart`, disembunyikan bila belum ada 2 hari rekap) + rombel terendah | sesi belum diisi + izin menunggu (kiri) dan MBG, perlu perhatian, guru belum mengisi (kanan). Blok tanpa data API (delta per status, histogram, pulang awal, per tingkat, aktivitas, target, Ingatkan) tidak tampil: daftar TODO(api) di `docs/ui-v3-audit.md`.
- Angka di kartu hanya dari API atau hitungan atas daftar yang sudah dimuat (jumlah per status, per guru, persen bagian H/T/I/S/A dari `days`). Klien tidak menghitung rekap.
- Presensi kelas: HP dan "Sesi saya" tetap kartu (satu keputusan). "Semua sesi" di laptop = `AllSessionsTable` (`hari-ini/all-sessions.tsx`) dengan filter Perlu diisi / Belum mulai / Selesai / Semua; status baris dari `groupToday`.
- Izin: dimuat sekali `status=all`; status (dengan jumlah), jenis, waktu (hari ini / akan datang / lewat), dan cari menyaring di klien. Pembukaan: Menunggu bila ada yang menunggu, selain itu Semua.
- Kegiatan: chip hari Sen–Min per kartu, penanda "Hari ini" (`meetsOn`), filter Aktif/Tidak aktif/Semua; subjudul dan teks kosong mengikuti `ACTIVITY_OVERSEERS`, bukan hanya pengelola.
- PG3 (padat): di laptop setiap halaman = KPI, lalu tabel/grid utama dengan kolom samping 288 px (`PageColumns`; Izin dan "Semua sesi" baru berdampingan mulai 1536 px, Kegiatan masih grid `lg`, Dasbor grid sendiri) berisi ringkasan `CountList` (Dasbor: Perlu tindakan, rombel terendah, guru belum mengisi; Presensi: progres per jam, tidak hadir terbanyak; Izin: siswa izin hari ini, izin per rombel; Kegiatan: jadwal pekan ini, peserta terbanyak). Di HP kolom samping ikut menumpuk; di Dasbor "Perlu tindakan" naik ke atas (`order-first`). Tabel CMS memakai `Table dense` (baris 48 px, isi sel paling tinggi 40 px, kepala kolom tidak membungkus; tombol di sel `size="36"`); tombol aksi di tabel berlabel pendek dengan `aria-label` berisi nama. Aksi baris memakai `RowActions` (36 px di laptop, 44 di HP).
- Izin (UIX-01): tabel mulai 1280 px, di bawahnya daftar bergaris (UIX-02). Kolom Tindakan paling banyak 2 tombol (`leaveActionKeys`); lampiran dibuka lewat ikon klip di kolom Alasan. Tolak dan Batalkan izin lewat `DecisionDialog` (catatan Tolak opsional, maks 300).
- Beranda staf (UIX-01): "Perlu tindakan" (beranda/needs-action.tsx), maksimal 6 "Pintasan", dan di bawah 1024 px "Semua halaman". Tidak ada lagi kartu tautan per fitur: "Home card" di bagian lain dokumen ini berarti entri menu.
- `Table` membungkus tabel dengan `relative overflow-x-auto`: tanpa `relative`, teks `sr-only` (absolute) di dalam sel lolos dari kotak gulir dan melebarkan halaman HP. `SegmentedControl` menggulir ke samping bila tidak muat.

### Halaman daftar datar (UIX-02; `packages/ui/src/features/list/list-parts.tsx`)

Spesifikasi: `docs/fitur/UIX-02-ui-modern.md` (L1 sampai L16). Sudah: `/izin`, `/hari-ini` semua sesi (di "Sesi saya" hanya kepala halaman di
laptop), `/rekap`. Halaman daftar berikutnya meniru ini; `/rekap/[id]` dan halaman lain belum dipindah.

- Susunan: `ListMain` > `ListHeader` (h1 20 px tanpa hitungan, periode atau tanggal, maksimal 1 tombol utama; subjudul penjelas tidak ada) >
  `KpiStrip` (tanpa kartu, ikon, atau bayangan; `KpiStripSkeleton` saat memuat; tidak ada angka saat daftar gagal) > `PageColumns flat` >
  `ListSection` (judulnya h2 `sr-only`) > `SegmentedControl variant="underline"` (tab pil, tanpa garis) > `ListToolbar` (cari maks 320 px, saringan berlabel,
  "n dari m"; aksi daftar di kanan) > `Table flat` > `Pagination className="px-4 py-3 lg:px-6"`. Ringkasan samping = `SummaryBlock`.
- Antarlapisan 0 jarak, dipisah garis `hairline`; tepi 16 px (HP) dan 24 px (mulai 1024). Pesan, galat, dan kerangka memuat di `ListBody`;
  `EmptyState bare`.
- Baris 44 px, 25 per halaman (`PAGE` di klien). Di HP: `ul` selebar layar, baris dipisah garis (`SessionItem flat`), bukan kartu.
- KPI di HP: 2 kolom; bila ganjil angka pertama selebar penuh. Halaman yang tidak menampilkan KPI di HP tetap begitu.
- Batang komposisi (rekap) masuk `KpiStrip bar`; hanya di halaman itu label KPI diberi `swatch`. Keduanya hilang bila hari tercatat 0.
- `Table flat` tidak menggulir sendiri mulai 1024 px (kepala kolom menempel ke layar): lebar kolom harus muat.
- Tombol unduh rekap: `ExportButtons bar` di ujung `ListToolbar`; nama kelompok "Unduh rekap semester ..." tetap.

### Selesai berarti
`pnpm typecheck`, `pnpm lint`, `pnpm test`, tes aksesibilitas, dan tangkapan layar dibandingkan
dengan desain: semuanya dijalankan dan hasilnya ditempel di PR.

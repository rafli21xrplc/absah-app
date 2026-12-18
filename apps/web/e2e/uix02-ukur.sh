#!/bin/zsh
# Pengukur UIX-02. Pakai (dari mana saja):  zsh apps/web/e2e/uix02-ukur.sh sebelum|sesudah
# Membuat ulang basis data lokal sekali pakai absah_uix02_ukur dari absah_test, menyemai data demo sintetis
# (absah-api demo-seed.local.ts, berkas lokal git-excluded), lalu menjalankan playwright.uix02.config.ts.
# Kata sandi akun demo dibuat acak tiap kali dan tidak disimpan. Tidak menyentuh Neon, absah_fe_v4, atau .env.local.
set -u
LABEL=${1:?"pakai: uix02-ukur.sh sebelum|sesudah"}
WEB_DIR=${0:A:h:h}
API_DIR=${E2E_API_DIR:-$WEB_DIR/../../../absah-api}
DB=absah_uix02_ukur
[[ $(node -p 'process.versions.node.split(".")[0]') == 22 ]] || { eval "$(fnm env)"; fnm use 22 >/dev/null; }

for port in 3710 4710; do
  if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then echo "port $port sedang dipakai; hentikan dulu" >&2; exit 1; fi
done

PW="Ukur-$(openssl rand -hex 12)"
export SEED_ERR=$(mktemp)
PENDING_FILE=$(mktemp)
dropdb --if-exists $DB && createdb -T absah_test $DB || exit 1

# Sama dengan API_ENV di e2e/env.ts (rahasia khusus tes); semua penyedia palsu.
export NODE_ENV=development LOG_LEVEL=warn
export DATABASE_URL=postgresql://localhost:5432/$DB DATABASE_URL_DIRECT=postgresql://localhost:5432/$DB
export BETTER_AUTH_SECRET=Zp4vQ9xK2mT7wR1nB8cY5hL3sD6fJ0gA BETTER_AUTH_URL=http://localhost:3710 TRUSTED_ORIGINS=http://localhost:3710
export KIOSK_ORIGINS=http://localhost:3711 AUTH_RATE_LIMIT=false STORAGE_DRIVER=fs WHATSAPP_PROVIDER=fake
export ENCRYPTION_KEYS="e2e1:$(node -e "process.stdout.write(Buffer.alloc(32,9).toString('base64'))")" ENCRYPTION_ACTIVE_KEY_ID=e2e1
export HASH_KEY=e2e-hash-key-e2e-hash-key-e2e-hash-key-00 PAYMENT_PROVIDER=fake PAYMENT_WEBHOOK_SECRET=e2e-payment-webhook-secret

(
  cd $API_DIR/apps/server || exit 1
  SCHOOL=$(pnpm -s school:create --name "SMK Contoh Ukur" --level smk --admin-name "Admin Ukur" --admin-email admin-ukur@smk-contoh.test --json | tail -1 | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).schoolId') || exit 1
  # Semai berhenti di bagian PKL (skrip lokal basi terhadap skema); bagian yang dipakai pengukur sudah masuk sebelum itu.
  FAKE_NOW=2026-12-10T08:40:00+07:00 NODE_OPTIONS="--require $WEB_DIR/e2e/uix02-jam.cjs" DEMO_PASSWORD=$PW \
    pnpm exec tsx src/entrypoints/demo-seed.local.ts --school $SCHOOL --today 2026-12-10 --now 08:40 >/dev/null 2>$SEED_ERR \
    || echo "semai berhenti: $(grep -o 'violates check constraint "[a-z_]*"' $SEED_ERR | head -1)"
  # Penyemai mencatat izin menunggu atas nama wali kelas sendiri, sehingga wali hanya melihat "Batalkan". Izin dari orang tua
  # ditiru dengan pengaju orang lain (akun admin ukur), supaya Setujui/Tolak wali kelas bisa diukur.
  psql -X -q -d $DB -c "update leave_requests set requested_by = (select id from \"user\" where email = 'admin-ukur@smk-contoh.test') where school_id = '$SCHOOL' and status = 'pending'"
  psql -X -d $DB -Atc "select string_agg(id::text, ',') from leave_requests where school_id = '$SCHOOL' and status = 'pending'" > $PENDING_FILE
  # Tiga izin menunggu diberi lampiran palsu supaya tombol klip ikut terdaftar.
  psql -X -q -d $DB -c "update leave_requests set attachment_key = 'schools/' || school_id || '/leave/' || id, attachment_type = 'image/jpeg' where id in (select id from leave_requests where school_id = '$SCHOOL' and status = 'pending' order by starts_on, ends_on, enrollment_id limit 3)"
  psql -X -d $DB -Atc "select 'izin ' || count(*) || ', menunggu ' || count(*) filter (where status = 'pending') from leave_requests where school_id = '$SCHOOL'"
  psql -X -d $DB -Atc "select 'sesi 2026-12-10: ' || count(*) from attendance_sessions where school_id = '$SCHOOL' and school_date = '2026-12-10'"
) || exit 1

# Mac di baterai bisa tidur di tengah jalan dan membuat tes habis waktu.
CAFF=(); command -v caffeinate >/dev/null && CAFF=(caffeinate -i -s)
cd $WEB_DIR && E2E_DATABASE_URL=postgresql://localhost:5432/$DB UKUR_DB=$DB UKUR_PASSWORD=$PW UKUR_LABEL=$LABEL UKUR_PENDING=$(cat $PENDING_FILE) \
  $CAFF pnpm exec playwright test -c playwright.uix02.config.ts

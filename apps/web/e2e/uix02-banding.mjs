// UIX-02: membandingkan dua hasil pengukur. Pakai (dari apps/web):  node e2e/uix02-banding.mjs sebelum sesudah
// Mencetak angka tata letak dan klik (lama -> baru) dan setiap butir daftar isi yang ada di "lama" tetapi tidak di "baru".
import fs from 'node:fs';
import path from 'node:path';

const [lama = 'sebelum', baru = 'sesudah'] = process.argv.slice(2);
const baca = (label) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../../docs/ui/v15', label, 'ukur.json'), 'utf8'));
const a = baca(lama);
const b = baca(baru);

for (const [kunci, x] of Object.entries(a)) {
  const y = b[kunci];
  if (!y) {
    console.log(`${kunci}: TIDAK ADA di ${baru}`);
  } else if (kunci.startsWith('ukur|')) {
    const angka = ['barisPertamaAtas', 'barisTerlihat', 'barisDiHalaman', 'tinggiBarisMedian'].map((f) => `${f} ${x[f]} -> ${y[f]}`);
    console.log(`${kunci}: ${angka.join(', ')}, KPI tinggi ${x.kpi?.tinggi ?? '-'} -> ${y.kpi?.tinggi ?? '-'}, label terpotong ${x.kpi?.labelTerpotong.length ?? '-'} -> ${y.kpi?.labelTerpotong.length ?? '-'}, geser ${y.geserHorizontal}, galat ${y.galatKonsol.length}`);
  } else if (kunci.startsWith('klik|')) {
    console.log(`${kunci}: ${JSON.stringify({ ...x, langkah: undefined })} -> ${JSON.stringify({ ...y, langkah: undefined })}`);
  } else {
    for (const [bagian, isi] of Object.entries(x)) {
      if (!Array.isArray(isi)) continue;
      const hilang = isi.filter((v) => !(y[bagian] ?? []).includes(v));
      if (hilang.length > 0) console.log(`${kunci} ${bagian} hilang: ${JSON.stringify(hilang)}`);
    }
  }
}

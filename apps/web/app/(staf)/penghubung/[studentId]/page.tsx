'use client';

import { buttonStyles, Card, cx, DataHeader, PageMain } from '@absah/ui';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { LiaisonThreadView } from '../../../_liaison/thread';
import { useWorkspace } from '@/lib/workspace';

const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

export default function PenghubungThreadPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  return (
    <PageMain width="full">
      <DataHeader
        title="Buku penghubung"
        actions={
          <Link className={linkButton} href="/penghubung">
            <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Semua percakapan
          </Link>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {schoolId && <LiaisonThreadView schoolId={schoolId} studentId={studentId} timezone={timezone} />}
        <aside aria-label="Tentang buku penghubung">
        <Card tone="muted" className="flex flex-col gap-2">
          <h2 className="m-0 text-body-strong">Yang perlu diketahui</h2>
          <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
            <li>Orang tua, wali kelas, dan guru yang mengajar siswa ini membaca percakapan yang sama.</li>
            <li>Orang tua mendapat pemberitahuan WhatsApp tanpa isi pesan, lalu membaca di portal.</li>
            <li>Pesan bisa ditarik dalam 15 menit setelah dikirim.</li>
            <li>Untuk hal mendesak, telepon orang tua langsung.</li>
          </ul>
        </Card>
        </aside>
      </div>
    </PageMain>
  );
}

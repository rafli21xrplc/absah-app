'use client';

import { Banner, Card, DataHeader, PageMain } from '@absah/ui';
import { useCapability } from '@/lib/capabilities';
import { useWorkspace } from '@/lib/workspace';
import { Keys } from './keys';
import { Webhooks } from './webhooks';

/** Integrasi (PLT-09): API keys and webhooks of the open API, for the school's admin. */
export default function IntegrasiPage() {
  const { schoolId, me, isAdmin } = useWorkspace();
  const on = useCapability('platform.openApi') === true;
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';

  return (
    <PageMain width="full">
      <DataHeader title="Hubungkan aplikasi lain" subtitle="Kunci API dan webhook untuk sistem lain yang membaca presensi sekolah." />
      {!isAdmin ? (
        <Banner kind="warning" title="Khusus admin">
          <span role="alert">Halaman ini hanya untuk admin sekolah.</span>
        </Banner>
      ) : !on ? (
        <Banner kind="info" title="Belum aktif">
          <span role="alert">API terbuka belum diaktifkan untuk sekolah Anda. Hubungi tim Absah bila Anda memerlukannya.</span>
        </Banner>
      ) : (
        schoolId && (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 2xl:grid-cols-2">
            <Card className="flex min-w-0 flex-col gap-3">
              <Keys schoolId={schoolId} timezone={timezone} />
            </Card>
            <Card className="flex min-w-0 flex-col gap-3">
              <Webhooks schoolId={schoolId} />
            </Card>
          </div>
        )
      )}
    </PageMain>
  );
}

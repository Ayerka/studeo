import { useRef } from 'react';
import type { AccountPlan } from '@/types';
import { Button } from '@/components/ui/button';
import { gb } from '@/features/student/lib/account-usage';

interface StudentPlanViewProps {
  plan: AccountPlan;
  onOpenProfile: () => void;
  onExportBackup: () => void;
  onImportBackup: (file?: File) => void;
}

export function StudentPlanView({
  plan,
  onOpenProfile,
  onExportBackup,
  onImportBackup,
}: StudentPlanViewProps) {
  const backupFileRef = useRef<HTMLInputElement>(null);

  return (
    <section className="max-w-xl space-y-5">
      <h1 className="text-2xl font-semibold">Plan konta</h1>
      <p className="text-lg">{plan.name}</p>
      <dl className="grid grid-cols-2 gap-3 border-y py-4 text-sm">
        <dt>Miejsce na pliki</dt>
        <dd>{plan.limits.storage_bytes > 0 ? gb(plan.limits.storage_bytes) : 'Niedostępne'}</dd>
        <dt>Limit na plik</dt>
        <dd>{plan.limits.file_bytes > 0 ? `${Math.round(plan.limits.file_bytes / (1024 * 1024))} MB` : 'Niedostępny'}</dd>
        <dt>Operacje AI dziennie</dt>
        <dd>{plan.limits.ai_per_day || 'Niedostępne'}</dd>
      </dl>

      <Button variant="outline" onClick={onOpenProfile} type="button">Użycie i pliki</Button>

      <div className="space-y-2 border-t pt-4">
        <h2 className="font-semibold">Kopia zapasowa</h2>
        <p className="text-sm text-muted-foreground">
          Kopia zawiera postępy, przedmioty i wpisy. Oryginalne pliki pobierz osobno z profilu.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onExportBackup} type="button">Pobierz kopię</Button>
          <Button onClick={() => backupFileRef.current?.click()} type="button">Przywróć kopię</Button>
          <input
            ref={backupFileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              onImportBackup(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>
      </div>
    </section>
  );
}

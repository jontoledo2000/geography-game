import { useState, type ReactNode } from 'react';
import { dayString, localDay } from '../../core/learning/day.ts';
import { serializeProgress, type ProgressDoc } from '../../core/learning/progress.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { downloadText } from '../../platform/files.ts';
import type { SaveResult } from '../../platform/progressStore.ts';
import { exportFileName, fileTooLarge, importMessage, planImport } from './importExport.ts';
import './Learning.css';

export interface DataScreenProps {
  readonly progress: ProgressDoc;
  readonly notice?: ReactNode;
  /** Applies an imported, already merged document and saves it; returns how saving went. */
  readonly onImport: (doc: ProgressDoc) => SaveResult;
  /** Today's local day (to flag sessions dated in the future). */
  readonly day: number;
  readonly onBack: () => void;
}

/** Backup: export the progress file, import one (merged, never replacing). */
export function DataScreen({ progress, notice, onImport, day, onBack }: DataScreenProps) {
  const { t } = useI18n();
  const d = t.learning.data;
  const [message, setMessage] = useState<string | null>(null);

  const exportNow = () => {
    const now = new Date();
    const day = dayString(localDay(now.getTime(), now.getTimezoneOffset()));
    downloadText(exportFileName(day), serializeProgress(progress));
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    if (fileTooLarge(file.size)) return setMessage(d.tooLarge);
    const plan = planImport(await file.text(), progress, undefined, day);
    const changes = plan.kind === 'ok' && plan.report.added + plan.report.extended > 0;
    const save = changes ? onImport(plan.doc) : null;
    setMessage(importMessage(plan, save, d).text);
  };

  return (
    <main className="learning">
      <h1 className="learning__title">{d.title}</h1>
      <p>{d.storage}</p>
      {notice}
      <div className="learning__actions">
        <button type="button" className="button button--primary" onClick={exportNow}>
          {d.export}
        </button>
      </div>
      <label className="learning__file">
        <span className="button">{d.import}</span>
        <input
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            void importFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      <p className="learning__hint">{d.importHint}</p>
      <p className="learning__import-status" role="status" aria-live="polite">
        {message ?? ''}
      </p>
      <div className="learning__actions">
        <button type="button" className="button" onClick={onBack}>
          {d.back}
        </button>
      </div>
    </main>
  );
}

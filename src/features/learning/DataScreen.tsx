import { useState, type ReactNode } from 'react';
import { dayString, localDay } from '../../core/learning/day.ts';
import { serializeProgress, type ProgressDoc } from '../../core/learning/progress.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { downloadText } from '../../platform/files.ts';
import { exportFileName, fileTooLarge, planImport } from './importExport.ts';
import './Learning.css';

export interface DataScreenProps {
  readonly progress: ProgressDoc;
  readonly notice?: ReactNode;
  /** Applies an imported, already merged document. */
  readonly onImport: (doc: ProgressDoc) => void;
  readonly onBack: () => void;
}

/** Backup: export the progress file, import one (merged, never replacing). */
export function DataScreen({ progress, notice, onImport, onBack }: DataScreenProps) {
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
    const plan = planImport(await file.text(), progress);
    if (plan.kind === 'invalid') return setMessage(d.invalid);
    if (plan.kind === 'newer') return setMessage(d.newer);
    if (plan.kind === 'too-large') return setMessage(d.tooLarge);
    const { added, extended, conflicts } = plan.report;
    if (added + extended === 0) return setMessage(d.nothingNew);
    onImport(plan.doc);
    setMessage(d.imported(added, extended, conflicts.length));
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
      <p role="status" aria-live="polite">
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

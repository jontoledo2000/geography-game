import type { LevelChange } from '../../core/learning/answers.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { learningLineCounts } from './copy.ts';

/** One line under the results of a free game: how the game moved the atlas. */
export function LearningLine({ changes }: { readonly changes: readonly LevelChange[] }) {
  const { t } = useI18n();
  const { up, down } = learningLineCounts(changes);
  return <p className="learning__line">{t.learning.line(up, down)}</p>;
}

import { SKILLS, type Skill } from '../../core/learning/skills.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';

const ICON: Readonly<Record<Skill, IconName>> = {
  location: 'pin',
  shape: 'shape',
  flag: 'flag',
  capital: 'capital',
};

export type SkillCount = {
  readonly seen: number;
  readonly mastered: number;
  readonly total: number;
};

/**
 * The four skills of a continent on one compact row: each chip shows its icon, how much of that
 * skill the user has seen, and opens its practice. Never locked.
 */
export function SkillChips({
  counts,
  onOpen,
}: {
  counts: Readonly<Record<Skill, SkillCount>>;
  onOpen: (skill: Skill) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="chips">
      {SKILLS.map((skill) => {
        const { seen, total } = counts[skill];
        return (
          <button
            key={skill}
            type="button"
            className="chips__chip"
            aria-label={t.routes.path.skillChip(t.routes.skills[skill], seen, total)}
            onClick={() => onOpen(skill)}
          >
            <span className="chips__icon">
              <Icon name={ICON[skill]} size={20} />
            </span>
            <span className="chips__name">{t.routes.skills[skill]}</span>
            <span className="chips__count">
              {seen}/{total}
            </span>
            <span className="chips__bar" aria-hidden="true">
              <span style={{ width: `${total > 0 ? (seen / total) * 100 : 0}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

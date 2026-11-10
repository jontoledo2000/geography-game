import { FORMATS, type Strength } from './formats.ts';
import { isLessonSession, type AnySession, type Outcome, type SessionContext } from './progress.ts';
import { skillOfMode, type ModeId, type Skill } from './skills.ts';

/** How much a right answer of a classic session proves (spec S6 Atlas §6.2). */
export function strengthOf(mode: ModeId, context: SessionContext): Strength {
  if (mode === 'flags' || mode === 'capitals') return 'medium';
  if (mode === 'locate' && context === 'guided') return 'weak';
  return 'strong';
}

/** What one answer of the log says about one item (entity + skill). */
export interface Evidence {
  readonly entity: string;
  readonly skill: Skill;
  readonly outcome: Outcome;
  readonly strength: Strength;
  readonly direction?: 0 | 1;
  /**
   * The answer was given with help (highlighted candidates, two options, matching) or repeats an
   * exercise whose answer was just shown. It never counts towards mastery (design S6 Rutas §4).
   */
  readonly assisted: boolean;
}

/**
 * The answers of a session, in order, as evidence. Classic sessions: skill and strength come from
 * the mode and the context. Lessons: from the format of each answer; a retry is always assisted.
 */
export function sessionEvidence(session: AnySession): readonly Evidence[] {
  if (isLessonSession(session)) {
    return session.a.map(([entity, outcome, , format, retry]) => {
      const info = FORMATS[format];
      const assisted = info.assisted || retry === 1;
      return {
        entity,
        skill: info.skill,
        outcome,
        strength: assisted ? 'weak' : info.strength,
        ...(info.direction === undefined ? {} : { direction: info.direction }),
        assisted,
      };
    });
  }
  const skill = skillOfMode(session.m);
  const strength = strengthOf(session.m, session.x);
  return session.a.map(([entity, outcome, , direction]) => ({
    entity,
    skill,
    outcome,
    strength,
    ...(direction === undefined ? {} : { direction }),
    assisted: strength === 'weak',
  }));
}

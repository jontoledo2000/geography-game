import { describe, expect, it } from 'vitest';
import type { ChoiceQuestion } from '../../core/game/choice.ts';
import { createSession, nextQuestion, submitAnswer } from '../../core/game/session.ts';
import { FLAGS_RULES } from '../../core/game/flags.ts';
import { capitalsData } from '../../data/choiceData.ts';
import { choiceMistakes, mistakeText } from './results.ts';

const q = (kind: ChoiceQuestion['kind'], countryId: string, correctId: string): ChoiceQuestion => ({
  countryId,
  kind,
  correctId,
  options: [correctId, 'X1', 'X2', 'X3'],
});
const decoyTur = capitalsData.decoyOf('TUR')!;

describe('mistakeText', () => {
  it('flag → country names what was chosen', () => {
    expect(mistakeText(q('flag-to-country', 'SVK', 'SVK'), ['SVN'], 'es')).toBe(
      'Bandera de Eslovaquia: elegiste Eslovenia',
    );
    expect(mistakeText(q('flag-to-country', 'SVK', 'SVK'), ['SVN', 'RUS'], 'en')).toBe(
      'Flag of Slovakia: you chose Slovenia and Russia',
    );
  });

  it('country → flag cannot name the chosen flags (they are images)', () => {
    expect(mistakeText(q('country-to-flag', 'LUX', 'LUX'), ['NLD'], 'es')).toBe(
      'Bandera de Luxemburgo: elegiste otra bandera',
    );
    expect(mistakeText(q('country-to-flag', 'LUX', 'LUX'), ['NLD', 'DEU'], 'en')).toBe(
      'Flag of Luxembourg: you chose other flags',
    );
  });

  it('country → capital names the chosen capital or decoy city', () => {
    expect(mistakeText(q('country-to-capital', 'TUR', 'cap:TUR'), [decoyTur], 'es')).toBe(
      'Capital de Turquía: elegiste Estambul',
    );
    expect(mistakeText(q('country-to-capital', 'TUR', 'cap:TUR'), [decoyTur], 'en')).toBe(
      'Capital of Türkiye: you chose Istanbul',
    );
  });

  it('capital → country names the capital and the chosen countries', () => {
    expect(mistakeText(q('capital-to-country', 'SVN', 'SVN'), ['SVK'], 'es')).toBe(
      'Liubliana, capital de Eslovenia: elegiste Eslovaquia',
    );
    expect(mistakeText(q('capital-to-country', 'SVN', 'SVN'), ['SVK'], 'en')).toBe(
      'Ljubljana, capital of Slovenia: you chose Slovakia',
    );
  });
});

describe('choiceMistakes', () => {
  it('lists questions with at least one wrong choice, with what was chosen', () => {
    const questions = [q('flag-to-country', 'SVK', 'SVK'), q('flag-to-country', 'FRA', 'FRA')];
    let s = createSession(['SVK', 'FRA'], 1);
    s = submitAnswer(s, 'SVN', false, FLAGS_RULES).state;
    s = submitAnswer(s, 'SVK', true, FLAGS_RULES).state;
    s = nextQuestion(s, 0);
    s = submitAnswer(s, 'FRA', true, FLAGS_RULES).state;
    s = nextQuestion(s, 1);
    expect(choiceMistakes({ questions, session: s })).toEqual([
      { question: questions[0], chosen: ['SVN'] },
    ]);
  });
});

// Summarises exported progress files of the S6 user tests (cut 1 and S6 Rutas), one block per axis.
//   node scripts/validation/summarize.ts <file.json>...
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseProgress } from '../../src/core/learning/progress.ts';
import { validationSummary } from '../../src/core/learning/validation.ts';
import { EUROPE_GROUPS } from '../../src/data/didacticGroups.ts';

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('usage: node scripts/validation/summarize.ts <file.json>...');
  process.exit(2);
}
let failed = false;
for (const file of files) {
  const parsed = parseProgress(readFileSync(file, 'utf8'));
  console.log(`\n== ${basename(file)}`);
  if (parsed.kind !== 'ok') {
    console.log(`  not a valid progress file (${parsed.kind})`);
    failed = true;
    continue;
  }
  const s = validationSummary(parsed.doc, EUROPE_GROUPS);
  console.log('  1. Empezar');
  console.log(
    s.start
      ? `     primera sesión: ${s.start.firstContext} · origen ${s.start.firstOrigin} · ${s.start.firstAnswers} respuestas · ${s.start.firstCompleted ? 'completada' : 'no completada'}`
      : '     sin sesiones',
  );
  console.log('  2. Aprender (descriptivo; muestra pequeña)');
  console.log(
    s.learning.measured === 0
      ? '     ningún elemento re-preguntado otro día'
      : `     ${s.learning.firstTry} de ${s.learning.measured} elementos acertados al primer intento la primera vez que se volvieron a preguntar otro día (${Math.round((100 * s.learning.firstTry) / s.learning.measured)} %)`,
  );
  console.log('  3. Volver (actividad, no aprendizaje)');
  const o = s.returning.byOrigin;
  console.log(
    `     ${s.returning.days} días con sesiones · ${s.returning.answers} respuestas · sesiones por origen: ruta ${o.path}, ficha ${o.skill}, jugar ${o.play}, enlace ${o.link}, bienvenida ${o.welcome}, hoy (corte 1) ${o.today}`,
  );
  const r = s.path;
  console.log('  4. Ruta (S6 Rutas)');
  console.log(
    `     nodos completados por día con lecciones: ${r.completedByDay.join(', ') || 'ninguno'} · lecciones sin terminar ${r.abandoned} · sesiones en Aprender ${r.use.learn}, Prácticas ${r.use.practice}, Arcade ${r.use.arcade}`,
  );
}
process.exit(failed ? 1 : 0);

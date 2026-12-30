// Source of engines.js: real engines from my open-source apps, bundled for the speed tests on the page.
import { bigSample } from '../../Projects/oss/smart-csv-import/src/sample';
import { readText } from '../../Projects/oss/smart-csv-import/src/lib/csv';
import { startSession } from '../../Projects/oss/smart-csv-import/src/lib/session';
import { makeChecker, targetsOf } from '../../Projects/oss/smart-csv-import/src/lib/rows';
import { cleanCsv, reasonFor } from '../../Projects/oss/smart-csv-import/src/lib/export';
import { planFixes, applyChanges, CELL_FIXES, findDuplicates, nameColumns } from '../../Projects/oss/smart-csv-import/src/lib/fixes';
import { buildIndex, rank, tokenize, type Passage } from '../../Projects/oss/ask-the-docs/src/lib/search';
import { compare, describe } from '../../Projects/oss/pathway-builder/src/lib/compare';
import type { Flow } from '../../Projects/oss/pathway-builder/src/lib/model';

/** Each test prepares its data first, so only `run` is timed. */
interface Test { run: () => unknown; report: (result: never) => Record<string, unknown>; file?: (result: never) => string }

const HEADERS = ['First name', 'Last name', 'Email', 'Phone', 'Company', 'Job title', 'Country', 'Joined', 'Notes'];

function rows(): Test {
  const file = bigSample(10_000).replace(/^[^\n]*/, HEADERS.join(';'));
  return {
    run() {
      const { doc } = startSession(readText(file), 'customers.csv');
      const targets = targetsOf(doc.fields, doc.matches);
      const dates = Object.fromEntries(targets.map((t) => [t.col, { order: 'dmy' as const }]));
      const changes = planFixes(doc.rows, targets, CELL_FIXES, { dates, casing: nameColumns(targets) });
      const fixed = applyChanges(doc.rows, changes);
      const check = makeChecker(targets);
      const copies = findDuplicates(fixed, targets);
      const twins = new Set(copies.map((c) => c.id));
      const kept = fixed.filter((r) => !twins.has(r.id));
      return { doc, targets, changes, check, copies, kept, bad: kept.filter((r) => check(r).length) };
    },
    report({ doc, targets, changes, check, copies, kept, bad }: any) {
      const COLUMNS = ['First name', 'Last name', 'Email', 'Phone', 'Joined'];
      const cols = COLUMNS.map((name) => doc.matches.findIndex((_: unknown, i: number) => HEADERS[i] === name));
      const byRow = new Map<number, Map<number, { from: string; to: string }>>();
      for (const c of changes) byRow.set(c.id, (byRow.get(c.id) ?? new Map()).set(c.col, c));
      const show = (r: { id: number; line: number; cells: string[] }) => ({
        line: r.line,
        cells: cols.map((col) => { const c = byRow.get(r.id)?.get(col); return c ? { from: c.from, to: c.to } : { to: r.cells[col] ?? '' }; }),
      });
      // The rows with the most fixes say the most, so show those
      const wrong = new Set(bad.map((r: { id: number }) => r.id));
      const busiest = kept.filter((r: { id: number }) => !wrong.has(r.id)).sort((x: { id: number }, y: { id: number }) => (byRow.get(y.id)?.size ?? 0) - (byRow.get(x.id)?.size ?? 0));
      const reasons = [...new Map<string, { line: number; why: string; value: string }>(bad.filter((r: any) => check(r).length === 1).map((r: any) => {
        const why = reasonFor(r, check).replace(/^[^:]+: /, '');
        return [why, { line: r.line, why, value: r.cells[check(r)[0].col] }];
      })).values()];
      return {
        columns: COLUMNS, rows: busiest.slice(0, 5).map(show), copy: copies[0] && { line: copies[0].line, of: copies[0].of }, reasons: reasons.slice(0, 2),
        fixes: changes.length, duplicates: copies.length, left: bad.length, ready: kept.length - bad.length, targets: targets.length,
      };
    },
    file: ({ kept, targets, check }: any) => cleanCsv(kept, targets, check),
  };
}

function search(): Test {
  const PLACES = ['kitchen', 'warehouse', 'studio', 'library', 'garage', 'office', 'garden', 'workshop'];
  const THINGS = ['booking', 'delivery', 'invoice', 'password', 'printer', 'refund', 'badge', 'parking', 'training', 'laptop', 'visitor'];
  const ACTS = ['cancel', 'renew', 'request', 'approve', 'report', 'collect', 'return', 'update', 'share'];
  const passages: Passage[] = Array.from({ length: 5_000 }, (_, i) => {
    const place = PLACES[i % 8]!, thing = THINGS[i % 11]!, act = ACTS[i % 9]!;
    return { id: i + 1, articleId: String(i >> 3), title: `${thing} rules for the ${place}`,
      text: `To ${act} a ${thing} in the ${place}, speak to team ${i % 97} at least ${1 + (i % 14)} days before. Late changes are reviewed by the ${PLACES[(i * 5) % 8]} manager, and every ${THINGS[(i * 3) % 11]} is recorded in register ${i}.` };
  });
  const wanted = 4_321;
  const question = `Who do I ask to ${ACTS[wanted % 9]} a ${THINGS[wanted % 11]} in the ${PLACES[wanted % 8]}, register ${wanted}?`;
  return {
    run: () => rank(buildIndex(passages), [...new Set(tokenize(question))].map((term) => ({ term, weight: 1 }))),
    report: (hits: { passage: Passage; score: number }[]) => ({
      question, matched: hits.length, right: hits[0]?.passage.id === wanted + 1,
      top: hits.slice(0, 3).map((h) => ({ title: h.passage.title, text: h.passage.text, score: h.score })),
    }),
  };
}

function flows(): Test {
  const SIZE = 5_000;
  const before: Flow = {
    steps: Array.from({ length: SIZE }, (_, i) => ({ id: `s${i}`, label: `Step ${i}`, kind: i ? 'step' : 'start', x: (i % 50) * 260, y: Math.floor(i / 50) * 140 })),
    links: Array.from({ length: SIZE - 1 }, (_, i) => ({ id: `l${i}`, source: `s${i}`, target: `s${i + 1}` })),
  };
  // 300 planted changes: 100 steps renamed, 100 steps added, 100 links relabelled
  const after: Flow = {
    steps: [...before.steps.map((s, i) => (i % 50 === 7 ? { ...s, label: `${s.label}, reviewed` } : s)),
      ...Array.from({ length: 100 }, (_, i) => ({ id: `n${i}`, label: `New ${i}`, kind: 'step' as const, x: 0, y: 0 }))],
    links: before.links.map((l, i) => (i % 50 === 9 ? { ...l, label: 'yes' } : l)),
  };
  return { run: () => compare(before, after), report(c: ReturnType<typeof compare>) {
      const names = (id: string) => after.steps.find((s) => s.id === id)?.label ?? id;
      const kinds = [
        ['Renamed', c.changes.filter((x) => x.type === 'step' && x.status === 'edited')],
        ['Added', c.changes.filter((x) => x.type === 'step' && x.status === 'added')],
        ['Relabelled', c.changes.filter((x) => x.type === 'link')],
      ] as const;
      return { planted: 300, found: c.changes.length, kinds: kinds.map(([kind, list]) => ({ kind, count: list.length, examples: list.slice(0, 3).map((x) => describe(x, names)) })) };
    },
  };
}

export const tests = { rows, search, flows };

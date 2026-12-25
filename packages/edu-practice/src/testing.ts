import { answerText, check } from './answer.js';
import { createBank } from './bank.js';
import type { Problem, Template } from './types.js';

function ensure(ok: unknown, message: string): asserts ok {
	if (!ok) throw new Error(message);
}

export interface TemplateCheckOptions {
	/** How many problems to build from every template. */
	seeds?: number;
	/**
	 * Independent solvers by template id. Each reads the numbers back from the finished problem and works the
	 * answer out its own way, so a wrong formula in a template is caught.
	 */
	solvers?: Record<string, (problem: Problem) => number>;
}

/**
 * Builds many problems from every template and throws on the first bad one: missing or broken text, an em
 * dash, an answer that cannot be typed, its own answer rejected, or a solver that disagrees.
 */
export function checkTemplates(
	templates: readonly Template[],
	{ seeds = 400, solvers = {} }: TemplateCheckOptions = {},
): { problems: number; templates: number; solvers: number } {
	const bank = createBank(templates);
	ensure(
		new Set(templates.map(template => template.id)).size === templates.length,
		'two templates share an id',
	);
	for (const id of Object.keys(solvers))
		ensure(
			templates.some(template => template.id === id),
			`solver for unknown template ${id}`,
		);

	let problems = 0;
	for (const template of templates) {
		const seen = new Set<string>();
		for (let i = 1; i <= seeds; i++) {
			const id = `${template.id}:${i * 7919}`;
			const problem = bank.build(id);
			ensure(problem, `${id}: not built`);
			checkProblem(problem, id);
			const solver = solvers[template.id];
			if (solver) {
				const expected = solver(problem);
				ensure(
					Math.abs(expected - (problem.answer as number)) < 1e-9,
					`${id}: expected ${expected}, answer ${problem.answer}\n${problem.text.en}`,
				);
			}
			seen.add(problem.text.en);
			problems++;
		}
		ensure(
			seen.size > Math.min(5, seeds - 1),
			`${template.id}: only ${seen.size} different problems in ${seeds} seeds`,
		);
	}
	return { problems, templates: templates.length, solvers: Object.keys(solvers).length };
}

function checkProblem(problem: Problem, where: string): void {
	for (const lang of ['en', 'ua'] as const) {
		for (const part of ['text', 'solution'] as const) {
			const value = problem[part][lang];
			ensure(value.length > 10, `${where}: ${lang} ${part} is missing`);
			for (const bad of ['NaN', 'undefined', 'Infinity', '[object'])
				ensure(!value.includes(bad), `${where}: ${lang} ${part} contains ${bad}`);
			ensure(!value.includes('\u2014'), `${where}: ${lang} ${part} has an em dash`);
		}
	}
	ensure(problem.text.en !== problem.text.ua, `${where}: both languages have the same text`);

	const answers = Array.isArray(problem.answer) ? problem.answer : [problem.answer];
	for (const value of answers) ensure(Number.isFinite(value), `${where}: answer ${value}`);
	if (problem.kind === 'number') {
		// the decimal answer must be typable exactly: integers, halves, quarters or a simple fraction
		const thousandths = answers[0] * 1000;
		ensure(
			Math.abs(thousandths - Math.round(thousandths)) < 1e-6 || problem.text.en.includes('/'),
			`${where}: long decimal ${answers[0]}`,
		);
	}
	if (problem.kind === 'choice' || problem.kind === 'multi') {
		const options = problem.options ?? [];
		ensure(new Set(options).size === options.length, `${where}: duplicate options`);
		for (const index of answers)
			ensure(index >= 0 && index < options.length, `${where}: answer index ${index}`);
	}
	const input =
		problem.kind === 'number' || problem.kind === 'roots' ? answers.join('; ') : answers;
	ensure(check(problem, input).correct, `${where}: its own answer is rejected`);
	if (problem.kind === 'number' || problem.kind === 'roots')
		ensure(
			check(problem, answerText(problem)).correct,
			`${where}: the shown answer ${answerText(problem)} is rejected`,
		);
}

/** Checks the races of every topic: repeatable, the right size, from easy to hard, no early repeats. */
export function checkRounds(templates: readonly Template[]): { rounds: number } {
	const bank = createBank(templates);
	const byId = new Map(templates.map(template => [template.id, template]));
	let rounds = 0;
	for (const scope of ['mixed', ...new Set(templates.map(template => template.group))]) {
		for (const count of [3, 5, 10, 20, 30, 50]) {
			for (const seed of [0, 1, 42, 999_999_999, 1_234_567_890]) {
				const where = `${scope}/${count}/${seed}`;
				const ids = bank.round(seed, scope, count);
				ensure(ids.length === count, `${where}: wrong number of problems`);
				ensure(
					ids.join() === bank.round(seed, scope, count).join(),
					`${where}: not repeatable`,
				);
				let rating = 0;
				for (const id of ids) {
					const template = byId.get(id.split(':')[0]);
					ensure(template && bank.build(id), `${where}: unknown problem ${id}`);
					ensure(
						scope === 'mixed' || template.group === scope,
						`${where}: ${id} is off topic`,
					);
					ensure(template.rating >= rating, `${where}: not from easy to hard`);
					rating = template.rating;
				}
				if (count <= bank.count(scope))
					ensure(
						new Set(ids.map(id => id.split(':')[0])).size === count,
						`${where}: repeats a type early`,
					);
				rounds++;
			}
		}
	}
	return { rounds };
}

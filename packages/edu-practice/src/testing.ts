import { answerText, check, isTyped, optionText } from './answer.js';
import { createBank } from './bank.js';
import { type Question, questionTemplates } from './questions.js';
import type { Problem, Template } from './types.js';
import { type Word, wordTemplates } from './words.js';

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
			// the number NaN, but not the formula NaNO₃
			ensure(!/NaN(?![\p{L}₀-₉])/u.test(value), `${where}: ${lang} ${part} contains NaN`);
			for (const bad of ['undefined', 'Infinity', '[object'])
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
	if (problem.kind === 'gap') {
		for (const lang of ['en', 'ua'] as const) {
			ensure(problem.accepted?.[lang][0], `${where}: no accepted answer in ${lang}`);
			ensure(
				problem.text[lang].split('___').length === 2,
				`${where}: ${lang} text needs one ___`,
			);
		}
	} else if (problem.kind === 'quiz') {
		const items = problem.items ?? [];
		ensure(items.length > 1, `${where}: a quiz needs two questions or more`);
		ensure(answers.length === items.length, `${where}: not every question has an answer`);
		items.forEach(({ text, options }, i) => {
			ensure(options.length > 1, `${where}: question ${i + 1} needs two options or more`);
			ensure(answers[i] >= 0 && answers[i] < options.length, `${where}: answer ${i + 1}`);
			for (const lang of ['en', 'ua'] as const) {
				const texts = options.map(option => optionText(option, lang));
				ensure(optionText(text, lang), `${where}: question ${i + 1} has no ${lang} text`);
				ensure(texts.every(Boolean), `${where}: an empty option in ${lang}`);
				ensure(new Set(texts).size === texts.length, `${where}: duplicate options`);
			}
		});
	} else if (!isTyped(problem)) {
		const options = problem.options ?? [];
		const targets = problem.kind === 'match' ? (problem.targets ?? []) : options;
		ensure(options.length > 1, `${where}: needs two options or more`);
		for (const lang of ['en', 'ua'] as const)
			for (const side of new Set([options, targets])) {
				const texts = side.map(option => optionText(option, lang));
				ensure(texts.every(Boolean), `${where}: an empty option in ${lang}`);
				ensure(new Set(texts).size === texts.length, `${where}: duplicate options`);
				ensure(!texts.join().includes('\u2014'), `${where}: an option has an em dash`);
			}
		for (const index of answers)
			ensure(index >= 0 && index < targets.length, `${where}: answer index ${index}`);
		if (problem.kind === 'order' || problem.kind === 'match')
			ensure(answers.length === options.length, `${where}: not every option has an answer`);
		if (problem.kind === 'multi')
			ensure(
				answers.length > 1 && answers.length < options.length,
				`${where}: multi needs several right options and a wrong one`,
			);
	}
	const input = problem.kind === 'gap' ? answerText(problem) : answers;
	ensure(
		check(problem, isTyped(problem) && Array.isArray(input) ? input.join('; ') : input).correct,
		`${where}: its own answer is rejected`,
	);
	if (isTyped(problem))
		for (const lang of ['en', 'ua'] as const)
			ensure(
				check(problem, answerText(problem, lang)).correct,
				`${where}: the shown answer ${answerText(problem, lang)} is rejected`,
			);
}

/**
 * Checks every question of a bank, with its options in several orders, and throws on the first bad one. Every
 * theory in `theories` needs at least `perTheory` questions.
 */
export function checkQuestions(
	questions: readonly Question[],
	{ theories = [], perTheory = 1 }: { theories?: readonly number[]; perTheory?: number } = {},
): { questions: number } {
	ensure(questions.length, 'the bank is empty');
	const templates = questionTemplates(questions);
	const bank = createBank(templates);
	ensure(
		new Set(questions.map(({ id }) => id)).size === questions.length,
		'two questions share an id',
	);
	for (const { id } of templates) {
		ensure(!id.includes(':'), `${id}: an id has no colon`);
		for (let seed = 1; seed <= 20; seed++) {
			const problem = bank.build(`${id}:${seed * 7919}`);
			ensure(problem, `${id}: not built`);
			checkProblem(problem, id);
		}
	}
	const texts = new Map<string, string>();
	for (const { id, text, passage = '' } of questions) {
		// "Read the text and answer" may repeat with another text
		const key = `${text.en}\n${passage}`;
		ensure(!texts.has(key), `${id}: the same question as ${texts.get(key)}`);
		texts.set(key, id);
	}
	for (const theory of theories) {
		const count = questions.filter(question => question.theory === theory).length;
		ensure(count >= perTheory, `theory ${theory}: ${count} questions, expected ${perTheory}`);
	}
	return { questions: questions.length };
}

/**
 * Checks the word lists of an app: every word can be asked in each way, and its own answer is accepted. Throws on
 * the first bad one.
 */
export function checkWords(words: readonly Word[]): { words: number } {
	const templates = wordTemplates(words);
	const bank = createBank(templates);
	ensure(new Set(words.map(({ id }) => id)).size === words.length, 'two words share an id');
	for (const { id } of templates)
		for (let seed = 1; seed <= 20; seed++) {
			const problem = bank.build(`${id}:${seed * 7919}`);
			ensure(problem, `${id}: not built`);
			checkProblem(problem, id);
		}
	return { words: words.length };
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

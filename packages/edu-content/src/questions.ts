import type { Lang } from './theory.js';

type Bilingual = Record<Lang, string>;

/** How a question is answered. The same kinds as in `@wawjs/edu-practice`, which reads these questions. */
const KINDS = ['choice', 'multi', 'truefalse', 'number', 'gap', 'order', 'match', 'quiz'] as const;
type Kind = (typeof KINDS)[number];

/** One question of the bank: the `Question` of `@wawjs/edu-practice`. */
export interface Question {
	id: string;
	theory: number;
	group: string;
	level: number;
	kind: Exclude<Kind, 'truefalse'>;
	text: Bilingual;
	solution: Bilingual;
	/** A text to read first, the same in both languages. */
	passage?: string;
	/** quiz: the questions about the text, or its numbered gaps. */
	items?: { text: Bilingual; options: Bilingual[] }[];
	options?: Bilingual[];
	targets?: Bilingual[];
	accepted?: Record<Lang, string[]>;
	answer: number | number[];
}

const TRUE_FALSE: Bilingual[] = [
	{ en: 'True', ua: 'Правда' },
	{ en: 'False', ua: 'Неправда' },
];

/** "English | Українська", or null when a side is missing. "word | =" is the same in both languages. */
export function bilingual(text: string): Bilingual | null {
	const sides = text.split(' | ').map(side => side.trim());
	if (sides.length !== 2 || !sides.every(Boolean) || sides[0] === '=') return null;
	return { en: sides[0], ua: sides[1] === '=' ? sides[0] : sides[1] };
}

/**
 * Reads the questions of one theory: `content/questions/<theory>.md`. `errors` lists everything wrong with the
 * file. The topic (`group`) is filled in by the import.
 */
export function parseQuestions(
	source: string,
	theory: number,
): { questions: Question[]; errors: string[] } {
	const errors: string[] = [];
	const questions: Question[] = [];
	const text = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	if (text.includes('\u2014')) errors.push('an em dash is not allowed');
	const [head, ...blocks] = text.split(/^## /m);
	const title = /^# (\d+)\./.exec(head.trim());
	if (Number(title?.[1]) !== theory)
		errors.push(`the first line must be "# ${theory}. Title of the theory"`);
	if (!blocks.length) errors.push('no questions');

	blocks.forEach((block, i) => {
		const [heading, ...rest] = block.trim().split('\n');
		const match = /^(\d+) · (\w+) · ([123])$/.exec(heading.trim());
		const kind = match?.[2] as Kind;
		if (!match || Number(match[1]) !== i + 1 || !KINDS.includes(kind)) {
			errors.push(
				`question ${i + 1}: the heading must be "## ${i + 1} · kind · level", with a kind of ${KINDS.join(', ')} and a level from 1 to 3. Found: ${heading}`,
			);
			return;
		}
		const fail = (message: string) => errors.push(`question ${i + 1} (${kind}): ${message}`);
		const lines = rest.map(line => line.trim()).filter(Boolean);
		const take = (label: string) => {
			const found = lines.filter(line => line.startsWith(`${label}: `));
			if (found.length !== 1) fail(`needs one line "${label}: ..."`);
			return found[0]?.slice(label.length + 2).trim() ?? '';
		};
		const body = { en: take('EN'), ua: take('UA') };
		const solution = { en: take('EN why'), ua: take('UA why') };
		const answers = lines.filter(line => !/^((EN|UA)( why)?|TEXT): /.test(line));
		const passage = lines
			.filter(line => line.startsWith('TEXT: '))
			.map(line => line.slice('TEXT: '.length).trim())
			.join('\n');
		const read = readAnswer(kind, answers, fail);
		if (kind === 'gap' && [body.en, body.ua].some(side => side.split('___').length !== 2))
			fail('each text needs one ___');
		if (kind === 'quiz' && !passage) fail('needs the text it asks about, as lines "TEXT: ..."');
		if (!read) return;
		questions.push({
			// the number of the question stays, so saved mistakes still find it when the file grows
			id: `q${theory}-${i + 1}`,
			theory,
			group: '',
			level: Number(match[3]),
			kind: kind === 'truefalse' ? 'choice' : kind,
			text: body,
			solution,
			...(passage && { passage }),
			...read,
		});
	});
	return { questions, errors };
}

type Answer = Pick<Question, 'answer' | 'options' | 'targets' | 'accepted' | 'items'>;

/** Lines "- [x] English | Українська" as options, with the places of the right ones. */
function readOptions(
	lines: string[],
	wrong: (message: string) => null,
): { options: Bilingual[]; right: number[] } | null {
	const options: Bilingual[] = [];
	const right: number[] = [];
	for (const line of lines) {
		const found = /^- \[([ x])\] (.+)$/.exec(line);
		const option = found && bilingual(found[2]);
		if (!option) return wrong(`not a "- [x] English | Українська" line: ${line}`);
		if (found[1] === 'x') right.push(options.length);
		options.push(option);
	}
	return { options, right };
}

/** The answer lines of a question, or null with the reason reported. */
function readAnswer(kind: Kind, lines: string[], fail: (message: string) => void): Answer | null {
	const wrong = (message: string) => {
		fail(message);
		return null;
	};
	/** The part after "=" of a question answered by one line. */
	const single = () =>
		lines.length === 1 && lines[0].startsWith('= ') ? lines[0].slice(2).trim() : null;

	switch (kind) {
		case 'truefalse': {
			const value = single();
			if (value !== 'true' && value !== 'false')
				return wrong('needs one line "= true" or "= false"');
			return { options: TRUE_FALSE, answer: value === 'true' ? 0 : 1 };
		}
		case 'number': {
			const value = single();
			if (!value || !/^-?\d+(\.\d+)?$/.test(value))
				return wrong('needs one line like "= 46" or "= 0.34"');
			return { answer: Number(value) };
		}
		case 'gap': {
			const [en, ua, ...more] = (single() ?? '')
				.split(' | ')
				.map(side => side.split(';').map(word => word.trim()));
			if (!en?.every(Boolean) || !ua?.every(Boolean) || more.length)
				return wrong('needs one line "= word; other spelling | слово; інша форма"');
			return { accepted: { en, ua: ua.join() === '=' ? en : ua }, answer: [] };
		}
		case 'choice':
		case 'multi': {
			const read = readOptions(lines, wrong);
			if (!read) return null;
			const { options, right } = read;
			if (options.length < 3) return wrong('needs three options or more');
			if (kind === 'choice')
				return right.length === 1
					? { options, answer: right[0] }
					: wrong(`needs one [x], found ${right.length}`);
			return right.length > 1 && right.length < options.length
				? { options, answer: right }
				: wrong('needs several [x] and at least one [ ]');
		}
		case 'order': {
			const options: Bilingual[] = [];
			for (const [i, line] of lines.entries()) {
				const found = /^(\d+)\. (.+)$/.exec(line);
				const option = found && Number(found[1]) === i + 1 && bilingual(found[2]);
				if (!option) return wrong(`not a "${i + 1}. English | Українська" line: ${line}`);
				options.push(option);
			}
			if (options.length < 3) return wrong('needs three steps or more');
			return { options, answer: options.map((_, i) => i) };
		}
		case 'match': {
			const options: Bilingual[] = [];
			const targets: Bilingual[] = [];
			const extras: Bilingual[] = [];
			for (const line of lines) {
				// a target without an option is an extra one, to be left over
				if (line.startsWith('- => ')) {
					const extra = bilingual(line.slice('- => '.length));
					if (!extra) return wrong(`not a "- => right | праве" line: ${line}`);
					extras.push(extra);
					continue;
				}
				const sides = line.startsWith('- ') ? line.slice(2).split(' => ') : [];
				const [option, target] = sides.map(bilingual);
				if (sides.length !== 2 || !option || !target)
					return wrong(`not a "- left | ліве => right | праве" line: ${line}`);
				options.push(option);
				targets.push(target);
			}
			if (options.length < 3) return wrong('needs three pairs or more');
			return {
				options,
				targets: [...targets, ...extras],
				answer: options.map((_, i) => i),
			};
		}
		case 'quiz': {
			const blocks: { text: Bilingual; lines: string[] }[] = [];
			for (const line of lines) {
				const found = /^(\d+)\. (.+)$/.exec(line);
				if (found) {
					const text = Number(found[1]) === blocks.length + 1 && bilingual(found[2]);
					if (!text)
						return wrong(
							`not a "${blocks.length + 1}. question | запитання" line: ${line}`,
						);
					blocks.push({ text, lines: [] });
				} else if (blocks.length) blocks.at(-1)!.lines.push(line);
				else return wrong(`the options must follow a question: ${line}`);
			}
			if (blocks.length < 2) return wrong('needs two questions or more');
			const items: NonNullable<Question['items']> = [];
			const answer: number[] = [];
			for (const [i, block] of blocks.entries()) {
				const read = readOptions(block.lines, wrong);
				if (!read) return null;
				if (read.options.length < 3 || read.right.length !== 1)
					return wrong(
						`question ${i + 1} of the text needs three options or more, one [x]`,
					);
				items.push({ text: block.text, options: read.options });
				answer.push(read.right[0]);
			}
			return { items, answer };
		}
	}
}

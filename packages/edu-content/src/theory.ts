/** The seven parts of a full theory, in the order they are written. */
export const PARTS = [
	'idea',
	'rules',
	'method',
	'example',
	'mistakes',
	'practice',
	'related',
] as const;
export type Part = (typeof PARTS)[number];

export const LANGS = ['en', 'ua'] as const;
export type Lang = (typeof LANGS)[number];

export interface Theory {
	n: number;
	slug: string;
	title: Record<Lang, string>;
	/** The short version: one idea in a few minutes. */
	short: Record<Lang, string>;
	/** The label of each part of the full version, in the order of PARTS. */
	labels: Record<Lang, string[]>;
	full: Record<Lang, Record<Part, string>>;
}

/** A topic: the theories from one number to another, both included. */
export interface TheoryGroup {
	id: string;
	label: string;
	labelUa?: string;
	from: number;
	to: number;
}

const SECTIONS = ['EN: Short', 'EN: Detailed', 'UA: Коротко', 'UA: Детально'];

/** Letters that are not a plain letter with a mark, so that normalizing does not take them apart. */
const LETTERS: Record<string, string> = { ł: 'l', đ: 'd', ø: 'o', œ: 'oe', æ: 'ae', ß: 'ss' };
const withoutAccents = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/[łđøœæß]/g, letter => LETTERS[letter]);

const slugOf = (n: number, title: string, foldAccents: boolean) =>
	`${String(n).padStart(3, '0')}-` +
	(foldAccents ? withoutAccents(title.toLowerCase()) : title.toLowerCase())
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 65)
		.replace(/-$/, '');

/**
 * Reads one theory file. `errors` lists everything wrong with it, so a batch is fixed in one go.
 * `foldAccents` is the setting of `site.json`.
 */
export function parseTheory(
	source: string,
	n: number,
	foldAccents = false,
): { theory: Theory | null; errors: string[] } {
	const errors: string[] = [];
	const text = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	const title = /^## (\d+)\. (.+?) \/ (.+)$/m.exec(text);
	if (!title) errors.push('no title line like "## 1. English title / Українська назва"');
	else if (Number(title[1]) !== n) errors.push(`the title has number ${title[1]}, expected ${n}`);
	if (text.includes('\u2014')) errors.push('an em dash is not allowed');

	const headings = [...text.matchAll(/^### (.+)$/gm)].map(match => match[1]);
	if (headings.join('|') !== SECTIONS.join('|')) {
		errors.push(`sections must be: ${SECTIONS.join(', ')}. Found: ${headings.join(', ')}`);
		return { theory: null, errors };
	}
	const sections = text
		// a file may end right after its last heading
		.split(/^### .+(?:\n|$)/gm)
		.slice(1)
		.map(section => section.trim());
	sections.forEach((section, i) => {
		if (!section) errors.push(`${SECTIONS[i]}: empty`);
	});

	const parts = (index: number) => {
		const lines = sections[index].split('\n').filter(line => line.trim());
		if (lines.length !== PARTS.length)
			errors.push(
				`${SECTIONS[index]}: expected ${PARTS.length} parts, found ${lines.length}`,
			);
		return lines.map(line => {
			const match = /^- \*\*(.+?):\*\*\s*(.+)$/.exec(line);
			if (!match)
				errors.push(
					`${SECTIONS[index]}: not a "- **Label:** text" line: ${line.slice(0, 40)}`,
				);
			return { label: match?.[1] ?? '', text: match?.[2] ?? '' };
		});
	};
	const full = { en: parts(1), ua: parts(3) };
	if (errors.length || !title) return { theory: null, errors };

	const texts = (lang: Lang) =>
		Object.fromEntries(full[lang].map((part, i) => [PARTS[i], part.text])) as Record<
			Part,
			string
		>;
	return {
		errors,
		theory: {
			n,
			slug: slugOf(n, title[2], foldAccents),
			title: { en: title[2], ua: title[3] },
			short: { en: sections[0], ua: sections[2] },
			labels: { en: full.en.map(part => part.label), ua: full.ua.map(part => part.label) },
			full: { en: texts('en'), ua: texts('ua') },
		},
	};
}

/** What is wrong between the theories: links to a missing one, and topics that overlap or leave a gap. */
export function checkTogether(
	theories: readonly Theory[],
	groups: readonly TheoryGroup[],
): string[] {
	const errors: string[] = [];
	const numbers = new Set(theories.map(theory => theory.n));
	for (const theory of theories) {
		const text = LANGS.flatMap(lang => [
			theory.short[lang],
			...Object.values(theory.full[lang]),
		]);
		for (const match of text.join('\n').matchAll(/\(#(\d+)\)/g))
			if (!numbers.has(Number(match[1])))
				errors.push(`theory ${theory.n}: links to #${match[1]}, which does not exist`);
		const topics = groups.filter(
			group => theory.n >= group.from && theory.n <= group.to,
		).length;
		if (topics !== 1) errors.push(`theory ${theory.n}: is in ${topics} topics, expected 1`);
	}
	return errors;
}

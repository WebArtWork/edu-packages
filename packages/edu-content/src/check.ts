import { type Company, ContentError, PATHS, readJson, readText } from './files.js';
import { checkTogether, LANGS, PARTS, type Theory, type TheoryGroup } from './theory.js';

const escape = (value: string) =>
	value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('\u00a0', '&nbsp;');

/** The pieces of a text as a page shows it: code stands between backticks, and ⏎ parts the lines of a program. */
const pieces = (value: string) =>
	value
		.split('`')
		.map((piece, i) => escape(i % 2 ? piece.replaceAll('⏎', '\n') : piece))
		.filter(Boolean);

/**
 * Checks the imported data against itself and the page SEO. With `built`, it also checks that every
 * prerendered page really holds its theory. Throws a ContentError with every problem found.
 */
export async function checkContent(
	root: string,
	{ built = false }: { built?: boolean } = {},
): Promise<{ theories: number; topics: number }> {
	const theories = await readJson<Theory[]>(root, `${PATHS.data}/theories.json`);
	const groups = await readJson<TheoryGroup[]>(root, PATHS.groups);
	const company = await readJson<Company>(root, PATHS.company);
	const errors: string[] = [];
	const expect = (ok: unknown, message: string) => {
		if (!ok) errors.push(message);
	};

	expect(theories.length, 'no theories were imported');
	expect(
		new Set(theories.map(theory => theory.slug)).size === theories.length,
		'two theories share a slug',
	);
	theories.forEach((theory, i) => {
		expect(
			i === 0 || theory.n > theories[i - 1].n,
			`theory ${theory.n}: comes after theory ${theories[i - 1]?.n}`,
		);
		for (const lang of LANGS) {
			expect(theory.title[lang] && theory.short[lang], `theory ${theory.n}: ${lang} text`);
			for (const part of PARTS)
				expect(theory.full[lang][part], `theory ${theory.n}: ${lang} ${part}`);
			expect(
				theory.labels[lang].length === PARTS.length,
				`theory ${theory.n}: ${lang} labels`,
			);
		}
		expect(
			company.pageSeo[`/theory/${theory.slug}`]?.title === theory.title.en,
			`theory ${theory.n}: page SEO is out of date, run the import`,
		);
	});
	errors.push(...checkTogether(theories, groups));
	if (built) await checkBuilt(root, theories, company.siteUrl, expect);

	if (errors.length) throw new ContentError(errors);
	return { theories: theories.length, topics: groups.length };
}

async function checkBuilt(
	root: string,
	theories: Theory[],
	siteUrl: string,
	expect: (ok: unknown, message: string) => void,
) {
	const page = async (route: string) => {
		const html = await readText(root, `${PATHS.built}${route}/index.html`).catch(() => null);
		expect(html !== null, `${route}: not prerendered`);
		return html;
	};
	const short = await page('/theory/print/short');
	const full = await page('/theory/print/full');
	for (const theory of theories) {
		const route = `/theory/${theory.slug}`;
		const html = await page(route);
		if (html !== null) {
			expect(html.includes(escape(theory.title.en)), `${route}: title not rendered`);
			expect(html.includes(escape(theory.short.en)), `${route}: short version not rendered`);
			expect(html.includes(siteUrl + route), `${route}: no canonical address`);
		}
		if (short !== null)
			expect(
				short.includes(escape(theory.short.en)),
				`${route}: missing from the short print`,
			);
		if (full !== null)
			for (const part of PARTS)
				expect(
					pieces(theory.full.en[part]).every(piece => full.includes(piece)),
					`${route}: ${part} missing from the full print`,
				);
	}
}

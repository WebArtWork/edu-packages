import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
	type Company,
	ContentError,
	numberedFiles,
	type PageSeo,
	PATHS,
	readJson,
	readText,
	type Site,
	writeJson,
} from './files.js';
import { parseQuestions, type Question } from './questions.js';
import { parseWords, type Word } from './words.js';
import { checkTogether, parseTheory, type Theory, type TheoryGroup } from './theory.js';

/**
 * Turns `content/` into the data of the app: the theories, their lazy loaders and the SEO of every page.
 * Nothing is written when anything is wrong: it throws a ContentError with every problem found.
 */
export async function importContent(
	root: string,
): Promise<{ theories: number; topics: number; questions: number; words: number }> {
	const site = await readJson<Site>(root, PATHS.site);
	const groups = await readJson<TheoryGroup[]>(root, PATHS.groups);
	const files = await numberedFiles(root, PATHS.theories);
	if (!files.length) throw new ContentError([`no theories in ${PATHS.theories}`]);

	const errors: string[] = [];
	const theories: Theory[] = [];
	for (const { file, n } of files) {
		const parsed = parseTheory(await readText(root, file), n, site.foldAccents);
		errors.push(...parsed.errors.map(error => `${file}: ${error}`));
		if (parsed.theory) theories.push(parsed.theory);
	}
	// a file that could not be read would only add false errors about links to it
	if (!errors.length) errors.push(...checkTogether(theories, groups));

	/** The files of a folder that belong to theories, with the topic of each. */
	const ofTheories = async (folder: string) =>
		(await numberedFiles(root, folder)).map(({ file, n }) => {
			if (!files.some(theory => theory.n === n))
				errors.push(`${file}: there is no theory ${n}`);
			const group = groups.find(topic => n >= topic.from && n <= topic.to)?.id ?? '';
			return { file, n, group };
		});
	const questions: Question[] = [];
	for (const { file, n, group } of await ofTheories(PATHS.questions)) {
		const parsed = parseQuestions(await readText(root, file), n);
		errors.push(...parsed.errors.map(error => `${file}: ${error}`));
		questions.push(...parsed.questions.map(question => ({ ...question, group })));
	}
	const words: Word[] = [];
	for (const { file, n, group } of await ofTheories(PATHS.words)) {
		const parsed = parseWords(await readText(root, file), n);
		errors.push(...parsed.errors.map(error => `${file}: ${error}`));
		words.push(...parsed.words.map(word => ({ ...word, group })));
	}
	if (errors.length) throw new ContentError(errors);

	await writeTheories(root, theories, groups);
	// with nothing left the old bank is emptied; an app that never had one gets no file
	for (const [file, items] of [
		[PATHS.bank, questions],
		[PATHS.wordBank, words],
	] as const)
		if (items.length || existsSync(path.join(root, file))) {
			await mkdir(path.dirname(path.join(root, file)), { recursive: true });
			await writeJson(root, file, items);
		}
	await writeCompany(root, site, theories, groups);
	return {
		theories: theories.length,
		topics: groups.length,
		questions: questions.length,
		words: words.length,
	};
}

async function writeTheories(root: string, theories: Theory[], groups: TheoryGroup[]) {
	const topics = path.join(root, PATHS.data, 'topics');
	await rm(topics, { recursive: true, force: true });
	await mkdir(topics, { recursive: true });
	for (const theory of theories)
		await writeJson(root, `${PATHS.data}/topics/${theory.slug}.json`, theory);

	const loaders = theories.map(
		({ slug }) => `\t'${slug}': () => import('../../../data/theory/topics/${slug}.json'),`,
	);
	await writeFile(
		path.join(root, PATHS.loaders),
		'export const THEORY_LOADERS: Record<string, () => Promise<{default: unknown}>> = {\n' +
			loaders.join('\n') +
			'\n};\n',
	);
	const { n, slug, title, short } = theories[0];
	await writeJson(root, `${PATHS.data}/theories.json`, theories);
	await writeJson(root, `${PATHS.data}/sample.json`, { n, slug, title, short });
	await writeJson(
		root,
		`${PATHS.data}/theories-index.json`,
		theories.map(theory => ({ n: theory.n, slug: theory.slug, title: theory.title })),
	);
	await writeJson(root, `${PATHS.data}/groups.json`, groups);
}

async function writeCompany(root: string, site: Site, theories: Theory[], groups: TheoryGroup[]) {
	const fill = (text: string) =>
		text
			.replaceAll('{theories}', String(theories.length))
			.replaceAll('{topics}', String(groups.length));
	const { image } = site;
	const siteUrl = site.siteUrl.replace(/\/$/, '');
	const description = fill(site.description);
	const pageSeo: Record<string, PageSeo> = { '/': { title: site.title, description, image } };
	for (const [route, page] of Object.entries(site.pages))
		pageSeo[route] = page.description
			? { ...page, description: fill(page.description) }
			: { ...page };
	for (const theory of theories)
		pageSeo[`/theory/${theory.slug}`] = {
			title: theory.title.en,
			description: theory.short.en.replace(/\s+/g, ' ').slice(0, 180),
			image,
		};

	const company = await readJson<Company>(root, PATHS.company);
	Object.assign(company, {
		name: site.name,
		title: site.title,
		description,
		siteUrl,
		image: siteUrl + site.logo,
		logo: site.logo,
		defaultSeo: { ...company.defaultSeo, title: site.title, description, image },
		pageSeo,
	});
	await writeJson(root, PATHS.company, company);
}

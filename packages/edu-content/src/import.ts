import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
	type Company,
	ContentError,
	type PageSeo,
	PATHS,
	readJson,
	readText,
	type Site,
	writeJson,
} from './files.js';
import { checkTogether, parseTheory, type Theory, type TheoryGroup } from './theory.js';

/**
 * Turns `content/` into the data of the app: the theories, their lazy loaders and the SEO of every page.
 * Nothing is written when anything is wrong: it throws a ContentError with every problem found.
 */
export async function importContent(root: string): Promise<{ theories: number; topics: number }> {
	const site = await readJson<Site>(root, PATHS.site);
	const groups = await readJson<TheoryGroup[]>(root, PATHS.groups);
	const files = (await readdir(path.join(root, PATHS.theories)))
		.filter(file => /^\d{3}\.md$/.test(file))
		.sort();
	if (!files.length) throw new ContentError([`no theories in ${PATHS.theories}`]);

	const errors: string[] = [];
	const theories: Theory[] = [];
	for (const [index, file] of files.entries()) {
		const n = index + 1;
		if (Number(file.slice(0, 3)) !== n) {
			errors.push(`${file}: expected ${String(n).padStart(3, '0')}.md, numbers have no gaps`);
			break;
		}
		const parsed = parseTheory(await readText(root, `${PATHS.theories}/${file}`), n);
		errors.push(...parsed.errors.map(error => `${file}: ${error}`));
		if (parsed.theory) theories.push(parsed.theory);
	}
	// a file that could not be read would only add false errors about links to it
	if (!errors.length) errors.push(...checkTogether(theories, groups));
	if (errors.length) throw new ContentError(errors);

	await writeTheories(root, theories, groups);
	await writeCompany(root, site, theories, groups);
	return { theories: theories.length, topics: groups.length };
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

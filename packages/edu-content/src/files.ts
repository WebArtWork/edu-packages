import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Where an app keeps its content and the data made from it, from the root of the app. */
export const PATHS = {
	site: 'content/site.json',
	groups: 'content/theory-groups.json',
	theories: 'content/theories',
	data: 'src/data/theory',
	loaders: 'src/app/feature/theory/theory.loaders.ts',
	company: 'src/data/company/company.json',
	built: 'dist/app/browser',
} as const;

export interface PageSeo {
	title: string;
	description?: string;
	robots?: string;
	image?: string;
}

/** `content/site.json`: how the app presents itself. `{theories}` and `{topics}` become the counts. */
export interface Site {
	name: string;
	title: string;
	description: string;
	siteUrl: string;
	/** The preview image of pages that have none of their own. */
	image: string;
	logo: string;
	/** The SEO of every page except the home page and the theories, by route. */
	pages: Record<string, PageSeo>;
}

export interface Company {
	siteUrl: string;
	pageSeo: Record<string, PageSeo>;
	defaultSeo?: Record<string, unknown>;
	[key: string]: unknown;
}

export const readText = (root: string, file: string) => readFile(path.join(root, file), 'utf8');
export const readJson = async <T>(root: string, file: string) =>
	JSON.parse(await readText(root, file)) as T;
export const writeJson = (root: string, file: string, value: unknown) =>
	writeFile(path.join(root, file), JSON.stringify(value, null, '\t') + '\n');

/** All the errors of one run, so they can be fixed together. */
export class ContentError extends Error {
	constructor(readonly errors: string[]) {
		super(errors.join('\n'));
	}
}

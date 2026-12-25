import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Where an app keeps its content and the data made from it, from the root of the app. */
export const PATHS = {
	site: 'content/site.json',
	groups: 'content/theory-groups.json',
	theories: 'content/theories',
	/** Optional: an app may make its problems with code. */
	questions: 'content/questions',
	/** Optional: the word lists of a language app. */
	words: 'content/words',
	data: 'src/data/theory',
	bank: 'src/data/practice/questions.json',
	wordBank: 'src/data/practice/words.json',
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
	/**
	 * Accented letters stay in the address of a lesson as plain ones: "Présent" is `present`, not `pr-sent`.
	 * Off by default, because it changes the addresses of an app that is already online.
	 */
	foldAccents?: boolean;
	/** The SEO of every page except the home page and the theories, by route. */
	pages: Record<string, PageSeo>;
}

export interface Company {
	siteUrl: string;
	pageSeo: Record<string, PageSeo>;
	defaultSeo?: Record<string, unknown>;
	[key: string]: unknown;
}

/** The numbered files of a folder, `001.md` and so on, in order. None when the folder does not exist. */
export async function numberedFiles(root: string, folder: string) {
	const files = await readdir(path.join(root, folder)).catch((error: NodeJS.ErrnoException) => {
		if (error.code === 'ENOENT') return [];
		throw error;
	});
	return files
		.filter(file => /^\d{3}\.md$/.test(file))
		.sort()
		.map(file => ({ file: `${folder}/${file}`, n: Number(file.slice(0, 3)) }));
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

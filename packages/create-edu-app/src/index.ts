import { cp, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface AppOptions {
	/** The folder to make. Its name is the address of the app: `biology.webart.work`. */
	dir: string;
	/** The name of the app in English, for example `Biology`. */
	name: string;
	/** The name of the app in Ukrainian. */
	nameUa: string;
	/** The id of the app in EduDB and in saved data. By default the first part of the address. */
	id?: string;
	/** The color of the logo, `#rrggbb`. */
	color?: string;
	/** The GitHub repository. By default `WebArtWork/<folder>`. */
	repo?: string;
}

const TEMPLATE = fileURLToPath(new URL('../template', import.meta.url));
/** npm leaves these files out of a package, so the template has them under another name. */
const RENAMED = { _gitignore: '.gitignore', _npmrc: '.npmrc' };

/** Copies the starter into a new folder and fills in the names. Returns the number of files. */
export async function createApp(options: AppOptions): Promise<number> {
	const { name, nameUa, color = '#2f6f4f' } = options;
	const dir = path.resolve(options.dir);
	const host = path.basename(dir);
	const id = options.id ?? host.split('.')[0];
	const repo = options.repo ?? `WebArtWork/${host}`;

	if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host))
		throw new Error(
			`Name the folder as the address of the app, like biology.webart.work: ${host}`,
		);
	if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(`The id needs small Latin letters: ${id}`);
	if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error(`The color must be like #2f6f4f: ${color}`);
	if (!/^[\w.-]+\/[\w.-]+$/.test(repo))
		throw new Error(`The repository must be owner/name: ${repo}`);
	// the names go into code, JSON and HTML
	for (const text of [name, nameUa])
		if (!/^[\p{L}\p{N}][\p{L}\p{N} ’-]*$/u.test(text))
			throw new Error(`A name has only letters, digits, spaces, ’ and -: ${text}`);

	const existing: string[] = await readdir(dir).catch((error: NodeJS.ErrnoException) => {
		if (error.code === 'ENOENT') return [];
		throw error;
	});
	// lessons may be written before the app exists, and a new repository has .git
	const extra = existing.filter(file => file !== '.git' && file !== 'content');
	if (extra.length) throw new Error(`${dir} is not empty: ${extra.slice(0, 5).join(', ')}`);
	const hasContent = existing.includes('content');

	await cp(TEMPLATE, dir, {
		recursive: true,
		force: false,
		// lessons that are there already replace the sample, not join it
		filter: source =>
			!hasContent ||
			!/^content[\\/](theories|questions)([\\/]|$)/.test(path.relative(TEMPLATE, source)),
	});
	for (const [from, to] of Object.entries(RENAMED))
		await rename(path.join(dir, from), path.join(dir, to));

	const values: Record<string, string> = {
		__NAME_UA__: nameUa,
		__NAME__: name,
		__ID__: id,
		__HOST__: host,
		__REPO__: repo,
		__COLOR__: color,
		__LETTER__: name[0].toUpperCase(),
	};
	const files = (await readdir(TEMPLATE, { recursive: true, withFileTypes: true }))
		.filter(entry => entry.isFile())
		.map(entry => path.relative(TEMPLATE, path.join(entry.parentPath, entry.name)))
		.map(file => RENAMED[file as keyof typeof RENAMED] ?? file);
	for (const file of files) {
		const target = path.join(dir, file);
		const source = await readFile(target, 'utf8').catch(() => null);
		if (source === null) continue;
		const filled = source.replace(
			/__(NAME_UA|NAME|ID|HOST|REPO|COLOR|LETTER)__/g,
			token => values[token],
		);
		if (filled !== source) await writeFile(target, filled);
	}
	return files.length;
}

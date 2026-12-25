import path from 'node:path';
import { ContentError, readText } from './files.js';
import { parseQuestions } from './questions.js';
import { parseTheory } from './theory.js';

/**
 * Checks single files while they are being written, before the rest of the app exists: a file in a folder named
 * `questions` as questions, any other as a theory. Throws a ContentError with every problem found.
 */
export async function lintFiles(root: string, files: readonly string[]): Promise<number> {
	const errors: string[] = [];
	for (const file of files) {
		const n = Number(/^(\d{3})\.md$/.exec(path.basename(file))?.[1]);
		if (!n) {
			errors.push(`${file}: the name must be a number like 001.md`);
			continue;
		}
		const source = await readText(root, file);
		const parse =
			path.basename(path.dirname(file)) === 'questions' ? parseQuestions : parseTheory;
		errors.push(...parse(source, n).errors.map(error => `${file}: ${error}`));
	}
	if (errors.length) throw new ContentError(errors);
	return files.length;
}

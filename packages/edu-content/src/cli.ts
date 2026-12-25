#!/usr/bin/env node
import { checkContent } from './check.js';
import { ContentError } from './files.js';
import { importContent } from './import.js';
import { lintFiles } from './lint.js';
import { writeSitemap } from './sitemap.js';

const USAGE = `Usage, from the root of an app:
  edu-content import          content/ into the data of the app
  edu-content lint <files>    check single theory, question or word files
  edu-content check           check the imported data
  edu-content check --built   also check the prerendered pages
  edu-content sitemap         sitemap.xml and robots.txt into the built site`;

const root = process.cwd();
const [command, ...flags] = process.argv.slice(2);

try {
	if (command === 'import') {
		const { theories, topics, questions, words } = await importContent(root);
		console.log(
			`Imported ${theories} bilingual theories, ${topics} topics and ${questions} questions${words ? `, and ${words} words` : ''}.`,
		);
	} else if (command === 'lint' && flags.length) {
		console.log(`${await lintFiles(root, flags)} files are well formed.`);
	} else if (command === 'check') {
		const built = flags.includes('--built');
		const { theories, topics } = await checkContent(root, { built });
		console.log(
			`Checked ${theories} theories and ${topics} topics${built ? ', with the prerendered pages' : ''}.`,
		);
	} else if (command === 'sitemap') {
		const { routes } = await writeSitemap(root);
		console.log(`Wrote sitemap.xml with ${routes} routes.`);
	} else {
		console.error(USAGE);
		process.exitCode = 1;
	}
} catch (error) {
	if (!(error instanceof ContentError)) throw error;
	console.error(`${error.errors.length} content problem(s):`);
	for (const line of error.errors) console.error(`- ${line}`);
	process.exitCode = 1;
}

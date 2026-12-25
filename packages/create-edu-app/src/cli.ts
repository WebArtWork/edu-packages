#!/usr/bin/env node
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createApp } from './index.js';

const HELP = `Usage: npm create @wawjs/edu-app <address> -- --name <English> --name-ua <Ukrainian>

  <address>    the folder, named as the address of the app: biology.webart.work
  --name       the name in English
  --name-ua    the name in Ukrainian
  --id         the id in EduDB (by default the first part of the address)
  --color      the color of the logo, #rrggbb
  --repo       the GitHub repository (by default WebArtWork/<address>)`;

try {
	const { positionals, values } = parseArgs({
		allowPositionals: true,
		options: {
			name: { type: 'string' },
			'name-ua': { type: 'string' },
			id: { type: 'string' },
			color: { type: 'string' },
			repo: { type: 'string' },
			help: { type: 'boolean', short: 'h' },
		},
	});
	const [dir] = positionals;
	if (values.help) console.log(HELP);
	else if (!dir || !values.name || !values['name-ua']) {
		console.error(HELP);
		process.exitCode = 1;
	} else {
		const { id, color, repo, name } = values;
		const files = await createApp({ dir, name, nameUa: values['name-ua'], id, color, repo });
		console.log(`Made ${path.basename(path.resolve(dir))} with ${files} files. Next:

  cd ${dir}
  npm install
  npm run theories:import
  npm start`);
	}
} catch (error) {
	console.error((error as Error).message);
	process.exitCode = 1;
}

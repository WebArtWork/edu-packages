import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createApp } from '../dist/index.js';

const biology = { name: 'Biology', nameUa: 'Біологія', color: '#2e7d4f' };

async function inTemp(run) {
	const root = await mkdtemp(path.join(tmpdir(), 'create-edu-app-'));
	try {
		await run(path.join(root, 'biology.webart.work'));
	} finally {
		await rm(root, { recursive: true, force: true });
	}
}

test('makes an app with its names filled in', () =>
	inTemp(async dir => {
		const count = await createApp({ dir, ...biology });
		const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter(entry =>
			entry.isFile(),
		);
		assert.equal(files.length, count);
		for (const entry of files) {
			const file = path.join(entry.parentPath, entry.name);
			const text = await readFile(file, 'utf8');
			assert.doesNotMatch(text, /__[A-Z_]+__/, file);
			assert.doesNotMatch(text, /maths\.webart|maths_/, file);
			assert.ok(!text.includes('\u2014'), `${file} has an em dash`);
			// tsconfig and the like may have comments
			if (/(i18n|content)[\\/].*\.json$|package\.json$/.test(file)) JSON.parse(text);
		}
		const read = file => readFile(path.join(dir, file), 'utf8');
		assert.equal(await read('CNAME'), 'biology.webart.work\n');
		assert.match(await read('.gitignore'), /node_modules/);
		assert.match(await read('src/app/feature/legal/legal.const.ts'), /app: 'biology'/);
		assert.equal(JSON.parse(await read('src/i18n/ua.json')).Biology, 'Біологія');
		for (const file of ['content/site.json', 'src/index.html'])
			for (const [, image] of (await read(file)).matchAll(/(\/seo\/[\w-]+\.jpg)/g))
				await readFile(path.join(dir, 'src/assets', image));
	}));

test('keeps lessons that are there already, and refuses a folder with other files', () =>
	inTemp(async dir => {
		await mkdir(path.join(dir, 'content/theories'), { recursive: true });
		await writeFile(path.join(dir, 'content/theories/015.md'), 'mine');
		await createApp({ dir, ...biology });
		assert.deepEqual(await readdir(path.join(dir, 'content/theories')), ['015.md']);
		assert.equal(await readFile(path.join(dir, 'content/theories/015.md'), 'utf8'), 'mine');
		await assert.rejects(createApp({ dir, ...biology }), /not empty/);
	}));

test('refuses names that would break the code', () =>
	inTemp(async dir => {
		await assert.rejects(createApp({ dir, ...biology, name: "Bio'logy" }), /only letters/);
		await assert.rejects(createApp({ dir, ...biology, color: 'green' }), /color/);
		await assert.rejects(createApp({ dir: `${dir}/../biology`, ...biology }), /address/);
	}));

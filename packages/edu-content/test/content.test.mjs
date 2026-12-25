import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { checkContent, importContent, parseTheory, writeSitemap } from '../dist/index.js';

const parts = (labels, related) =>
	labels
		.map((label, i) => `- **${label}:** ${i === 6 ? related : `Text ${i} & more`}`)
		.join('\n');
const theory = (
	n,
	{ en = `Theory ${n}`, related = 'Theory 1 (#1)' } = {},
) => `## ${n}. ${en} / Теорія ${n}

### EN: Short
Short text ${n}.

### EN: Detailed
${parts(['Core idea', 'Rules', 'How to', 'Example', 'Mistakes', 'Try it', 'Related'], related)}

### UA: Коротко
Короткий текст ${n}.

### UA: Детально
${parts(['Ідея', 'Правила', 'Як', 'Приклад', 'Помилки', 'Спробуйте', 'Пов’язані'], related)}
`;

async function app(theories, groups = [{ id: 'all', label: 'All', from: 1, to: theories.length }]) {
	const root = await mkdtemp(path.join(tmpdir(), 'edu-content-'));
	for (const dir of ['content/theories', 'src/app/feature/theory', 'src/data/company'])
		await mkdir(path.join(root, dir), { recursive: true });
	const write = (file, value) =>
		writeFile(path.join(root, file), typeof value === 'string' ? value : JSON.stringify(value));
	for (const [i, text] of theories.entries())
		await write(`content/theories/${String(i + 1).padStart(3, '0')}.md`, text);
	await write('content/theory-groups.json', groups);
	await write('content/site.json', {
		name: 'Biology',
		title: 'Biology | Learn it',
		description: '{theories} theories in {topics} topics.',
		siteUrl: 'https://biology.example.com',
		image: '/seo/biology.jpg',
		logo: '/logo.svg',
		pages: {
			'/practice': { title: 'Practice', description: 'Practice for {theories} theories.' },
			'/profile': { title: 'Profile', robots: 'noindex, nofollow' },
		},
	});
	await write('src/data/company/company.json', { phone: 'kept', defaultSeo: { kept: true } });
	return {
		root,
		read: file => readFile(path.join(root, file), 'utf8'),
		write,
		done: () => rm(root, { recursive: true, force: true }),
	};
}

test('imports, checks and maps an app', async () => {
	const it = await app([theory(1, { en: 'What’s a Cell?' }), theory(2)]);
	try {
		assert.deepEqual(await importContent(it.root), { theories: 2, topics: 1 });
		assert.deepEqual(await checkContent(it.root), { theories: 2, topics: 1 });
		const company = JSON.parse(await it.read('src/data/company/company.json'));
		assert.equal(company.phone, 'kept');
		assert.equal(company.defaultSeo.kept, true);
		assert.equal(company.description, '2 theories in 1 topics.');
		assert.equal(company.pageSeo['/practice'].description, 'Practice for 2 theories.');
		assert.equal(company.pageSeo['/theory/001-whats-a-cell'].title, 'What’s a Cell?');
		assert.match(
			await it.read('src/app/feature/theory/theory.loaders.ts'),
			/'002-theory-2': \(\)/,
		);

		assert.deepEqual(await writeSitemap(it.root), { routes: 4 });
		const sitemap = await it.read('dist/app/browser/sitemap.xml');
		assert.match(sitemap, /<loc>https:\/\/biology\.example\.com\/practice<\/loc>/);
		assert.doesNotMatch(sitemap, /profile/);

		// nothing was prerendered, so the built check lists every page at once
		await assert.rejects(checkContent(it.root, { built: true }), error => {
			assert.equal(error.errors.length, 4);
			return true;
		});
	} finally {
		await it.done();
	}
});

test('reports every problem at once and writes nothing', async () => {
	const it = await app([
		theory(1).replace('- **Rules:** Text 1 & more\n', ''),
		theory(2).replace('Short text 2.', 'Short \u2014 text.'),
		theory(4),
	]);
	try {
		await assert.rejects(importContent(it.root), error => {
			assert.match(error.message, /001\.md: EN: Detailed: expected 7 parts, found 6/);
			assert.match(error.message, /002\.md: an em dash/);
			assert.match(error.message, /003\.md: the title has number 4, expected 3/);
			return true;
		});
		await assert.rejects(it.read('src/data/theory/theories.json'));
	} finally {
		await it.done();
	}
});

test('finds broken links and topics that do not cover the theories', async () => {
	const it = await app(
		[theory(1), theory(2, { related: 'Nothing (#9)' })],
		[{ id: 'first', label: 'First', from: 1, to: 1 }],
	);
	try {
		await assert.rejects(importContent(it.root), error => {
			assert.match(error.message, /theory 2: links to #9/);
			assert.match(error.message, /theory 2: is in 0 topics/);
			return true;
		});
	} finally {
		await it.done();
	}
});

test('explains a wrong title and wrong sections', () => {
	const { theory: parsed, errors } = parseTheory('# Cells\n\n### EN: Short\nText', 1);
	assert.equal(parsed, null);
	assert.equal(errors.length, 2);
});

test('a file cut off after its last heading is an error, not a crash', () => {
	const source = theory(1);
	const cut = source.slice(0, source.indexOf('### UA: Детально') + '### UA: Детально'.length);
	const parsed = parseTheory(cut, 1);
	assert.equal(parsed.theory, null);
	assert.ok(parsed.errors.includes('UA: Детально: empty'), parsed.errors.join('\n'));
});

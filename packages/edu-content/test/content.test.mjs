import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
	checkContent,
	importContent,
	lintFiles,
	parseQuestions,
	parseTheory,
	parseWords,
	writeSitemap,
} from '../dist/index.js';
// the bank must fit the package that asks the questions
import { checkQuestions, checkWords } from '../../edu-practice/dist/testing.js';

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
		assert.deepEqual(await importContent(it.root), {
			theories: 2,
			topics: 1,
			questions: 0,
			words: 0,
		});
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

test('keeps accented letters in the address as plain ones, only when asked', () => {
	const source = theory(1).replace(
		/^## 1\. .+? \/ /m,
		'## 1. Présent, soñar, dopełniacz and œuvre / ',
	);
	assert.equal(parseTheory(source, 1).theory.slug, '001-pr-sent-so-ar-dope-niacz-and-uvre');
	assert.equal(
		parseTheory(source, 1, true).theory.slug,
		'001-present-sonar-dopelniacz-and-oeuvre',
	);
});

test('a file cut off after its last heading is an error, not a crash', () => {
	const source = theory(1);
	const cut = source.slice(0, source.indexOf('### UA: Детально') + '### UA: Детально'.length);
	const parsed = parseTheory(cut, 1);
	assert.equal(parsed.theory, null);
	assert.ok(parsed.errors.includes('UA: Детально: empty'), parsed.errors.join('\n'));
});

const questions = `# 3. Theory 3

## 1 · choice · 1
EN: Which one is right?
UA: Що з цього правильне?
- [ ] First | Перше
- [x] Second | Друге
- [ ] Third | Третє
EN why: The second one is right.
UA why: Правильне друге.

## 2 · truefalse · 1
EN: This is false.
UA: Це неправда.
= false
EN why: It is not true at all.
UA why: Насправді це не так.

## 3 · gap · 2
EN: The ___ makes ATP.
UA: АТФ утворює ___.
= mitochondrion; mitochondria | мітохондрія; мітохондрії
EN why: It is the power station.
UA why: Це енергетична станція.

## 4 · match · 2
EN: Match them.
UA: Установіть відповідність.
- a | а => 1 | один
- b | б => 2 | два
- c | в => 3 | три
EN why: They go in order.
UA why: Вони йдуть за порядком.

## 5 · order · 3
EN: Put them in order.
UA: Розташуйте за порядком.
1. one | один
2. two | два
3. three | три
EN why: Count from one.
UA why: Порахуйте від одного.

## 6 · number · 3
EN: How many chromosomes?
UA: Скільки хромосом?
= 46
EN why: There are 23 pairs.
UA why: Їх рівно 23 пари.
`;

test('reads every kind of question', () => {
	const { questions: list, errors } = parseQuestions(questions, 3);
	assert.deepEqual(errors, []);
	assert.deepEqual(
		list.map(({ id, kind, level, answer }) => [id, kind, level, answer]),
		[
			['q3-1', 'choice', 1, 1],
			['q3-2', 'choice', 1, 1],
			['q3-3', 'gap', 2, []],
			['q3-4', 'match', 2, [0, 1, 2]],
			['q3-5', 'order', 3, [0, 1, 2]],
			['q3-6', 'number', 3, 46],
		],
	);
	assert.deepEqual(list[2].accepted.ua, ['мітохондрія', 'мітохондрії']);
	assert.deepEqual(list[3].targets[1], { en: '2', ua: 'два' });
});

test('names every broken question', () => {
	const broken = questions
		.replace('# 3.', '# 4.')
		.replace('- [x] Second', '- [ ] Second')
		.replace('= false', '= no')
		.replace('The ___ makes', 'The cell makes')
		.replace('- b | б => 2 | два', '- b => 2')
		.replace('2. two', '4. two')
		.replace('= 46', '= many')
		.replace('UA why: Їх рівно 23 пари.', '');
	const { errors } = parseQuestions(broken, 3);
	for (const text of [
		'"# 3.',
		'(choice): needs one [x]',
		'= true',
		'___',
		'(match)',
		'(order)',
		'= 46',
		'UA why',
	])
		assert.ok(
			errors.some(error => error.includes(text)),
			`${text} in ${errors.join('\n')}`,
		);
	assert.match(parseQuestions('# 3. T\n\n## 1 · riddle · 1', 3).errors[0], /with a kind of/);
});

test('imports questions with their topic, and theories with gaps in their numbers', async () => {
	const { root, read, write, done } = await app(
		[theory(1)],
		[
			{ id: 'start', label: 'Start', from: 1, to: 2 },
			{ id: 'later', label: 'Later', from: 3, to: 9 },
		],
	);
	try {
		await write('content/theories/003.md', theory(3));
		await mkdir(path.join(root, 'content/questions'));
		await write('content/questions/003.md', questions);
		assert.deepEqual(await importContent(root), {
			theories: 2,
			topics: 2,
			questions: 6,
			words: 0,
		});
		const bank = JSON.parse(await read('src/data/practice/questions.json'));
		assert.ok(bank.every(question => question.group === 'later'));
		assert.deepEqual(checkQuestions(bank, { theories: [3], perTheory: 6 }), {
			questions: 6,
		});
		assert.throws(() => checkQuestions(bank, { theories: [1, 3] }), /theory 1: 0 questions/);
		await checkContent(root);

		assert.equal(
			await lintFiles(root, ['content/theories/003.md', 'content/questions/003.md']),
			2,
		);
		await write('content/questions/002.md', questions);
		await assert.rejects(lintFiles(root, ['content/questions/002.md']), /"# 2\./);
		await assert.rejects(importContent(root), /there is no theory 2/);

		await rm(path.join(root, 'content/questions'), { recursive: true });
		await importContent(root);
		assert.deepEqual(JSON.parse(await read('src/data/practice/questions.json')), []);
	} finally {
		await done();
	}
});

const reading = `# 1. Theory 1

## 1 · quiz · 2
EN: Choose a word for each gap.
UA: Виберіть слово для кожного пропуску.
TEXT: It was late, (1) ___ we stayed.
TEXT: We sat (2) ___ talked.
1. (1) | =
- [x] but | =
- [ ] because | =
- [ ] unless | =
2. (2) | =
- [ ] or | =
- [x] and | =
- [ ] so | =
EN why: But contrasts, and adds.
UA why: But протиставляє, and додає.

## 2 · match · 2
EN: Match the people with the notices. Two notices are extra.
UA: Доберіть оголошення до людей. Два оголошення зайві.
- Olha wants to swim. | Ольга хоче плавати. => Pool, Mondays | =
- Ivan has a flat tyre. | Іван має спущене колесо. => Bike repair | =
- Nina lost her cat. | Ніна загубила кота. => Found: a cat | =
- => Piano for sale | =
- => Lost: a blue bag | =
EN why: Look for the need of each person.
UA why: Шукайте потребу кожної людини.

## 3 · gap · 1
EN: Complete with "go": She ___ home an hour ago.
UA: Доповніть дієсловом "go": She ___ home an hour ago.
= went | =
EN why: An hour ago is finished time.
UA why: An hour ago вказує на завершений час.
`;

test('texts with questions, extra targets and texts that are the same in both languages', () => {
	const { questions, errors } = parseQuestions(reading, 1);
	assert.deepEqual(errors, []);
	const [quiz, match, gap] = questions;
	assert.equal(quiz.passage, 'It was late, (1) ___ we stayed.\nWe sat (2) ___ talked.');
	assert.deepEqual(quiz.items[1].text, { en: '(2)', ua: '(2)' });
	assert.deepEqual(quiz.answer, [0, 1]);
	assert.equal(match.targets.length, 5);
	assert.deepEqual(match.answer, [0, 1, 2]);
	assert.deepEqual(gap.accepted, { en: ['went'], ua: ['went'] });
	checkQuestions(questions);

	const errorOf = source => parseQuestions(source, 1).errors.join('\n');
	assert.match(errorOf(reading.replace(/^TEXT.*\n/gm, '')), /needs the text/);
	assert.match(errorOf(reading.replace('- [x] and', '- [ ] and')), /question 2 of the text/);
	assert.match(errorOf(reading.replace('2. (2)', '3. (2)')), /not a "2\. question/);
	assert.match(errorOf(reading.replace('- [ ] or | =', '- [ ] or')), /not a "- \[x\]/);
});

test('imports word lists', async () => {
	const { root } = await app([theory(1), theory(2)]);
	await mkdir(path.join(root, 'content/words'), { recursive: true });
	const file = path.join(root, 'content/words/002.md');
	await writeFile(
		file,
		'# 2. Theory 2\n\n- borrow | брати в позику | She *borrowed* my pen.\n- look after | доглядати | I *look after* my cat.\n',
	);
	assert.equal((await importContent(root)).words, 2);
	const words = JSON.parse(
		await readFile(path.join(root, 'src/data/practice/words.json'), 'utf8'),
	);
	assert.deepEqual([words[1].id, words[1].group, words[1].word], ['w2-2', 'all', 'look after']);
	assert.deepEqual(checkWords(words), { words: 2 });

	assert.match(
		parseWords('# 2. A\n- borrow | брати | No marks.', 2).errors[0],
		/between asterisks/,
	);
	assert.match(parseWords('# 2. A\n- borrow | брати', 2).errors[0], /not a/);
	await writeFile(file, '# 3. Wrong\n- a | б | *a*');
	await assert.rejects(lintFiles(root, ['content/words/002.md']), /the first line/);
	await rm(root, { recursive: true });
});

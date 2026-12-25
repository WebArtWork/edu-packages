import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';
import { setGate, store } from './fake-firestore.mjs';

registerHooks({
	resolve: (name, context, next) =>
		name === 'firebase/firestore'
			? { url: new URL('./fake-firestore.mjs', import.meta.url).href, shortCircuit: true }
			: next(name, context),
});
const { clock, createOnline, SignInError, upcomingLessons } = await import('../dist/index.js');

const person = (uid, app = 'biology') =>
	createOnline({
		app,
		session: async () => ({
			db: { path: '' },
			user: { uid, displayName: uid, email: `${uid}@Example.com`, emailVerified: true },
		}),
	});
const [ann, bo] = [person('ann'), person('bo')];
const lesson = {
	title: 'Cells',
	weekly: true,
	days: [0],
	time: '17:00',
	duration: 60,
	topic: 'mixed',
	emails: ['bo@example.com'],
	joinByLink: false,
};
beforeEach(() => store.clear());

test('a class is seen by its owner and the people invited, in its own app', async () => {
	const id = await ann.classes.create(lesson);
	assert.deepEqual(
		(await bo.classes.list()).map(item => item.id),
		[id],
	);
	assert.deepEqual(await person('eve').classes.list(), []);
	assert.deepEqual(await person('bo', 'maths').classes.list(), []);
	assert.equal(await person('bo', 'maths').classes.get(id), null);
	assert.equal((await ann.classes.get(id)).ownerEmail, 'ann@example.com');
	await assert.rejects(
		createOnline({ app: 'biology', session: async () => null }).classes.list(),
		SignInError,
	);
});

test('joins and leaves a tournament, and lists the newest first', async () => {
	const first = await ann.classes.createTournament({ title: 'One', topic: 'mixed' });
	const second = await ann.classes.createTournament({ title: 'Two', topic: 'mixed' });
	assert.deepEqual(
		(await ann.classes.list()).map(item => item.id),
		[second, first],
	);
	const seenBefore = await bo.classes.get(first);
	await bo.classes.join(seenBefore);
	// someone who opened the page earlier does not undo it
	await person('eve').classes.join(seenBefore);
	assert.deepEqual((await ann.classes.get(first)).memberUids, ['bo', 'eve']);
	await bo.classes.leave(await bo.classes.get(first));
	assert.deepEqual((await ann.classes.get(first)).memberUids, ['eve']);
});

test('runs a race', async () => {
	const id = await ann.classes.createTournament({ title: 'One', topic: 'mixed' });
	await bo.classes.join(await bo.classes.get(id));
	const round = await ann.rounds.start(id, 'mixed', 3);
	const latest = await new Promise((next, failed) => bo.rounds.watchLatest(id, next, failed));
	assert.deepEqual([latest.id, latest.seed, latest.status], [round.id, round.seed, 'open']);
	for (let i = 0; i < 3; i++) {
		const mine = await bo.rounds.begin(id, round.id);
		assert.equal(mine.answered, i);
		await bo.rounds.answer(id, round.id, mine, i > 0, i === 2);
	}
	const [result] = await ann.rounds.results(id, round.id);
	assert.deepEqual([result.uid, result.answered, result.correct], ['bo', 3, 2]);
	assert.ok(result.finishedAt > result.startedAt);
	await ann.rounds.finish(id, round.id);
	assert.equal((await ann.rounds.list(id))[0].status, 'finished');
});

test('forgets a person in the classes of every app', async () => {
	const own = await bo.classes.createTournament({ title: 'Own', topic: 'mixed' });
	await bo.rounds.start(own, 'mixed', 3);
	const other = await person('ann', 'maths').classes.createTournament({
		title: 'Other',
		topic: 'mixed',
	});
	const maths = person('bo', 'maths');
	await maths.classes.join(await maths.classes.get(other));
	const round = await person('ann', 'maths').rounds.start(other, 'mixed', 3);
	await maths.rounds.begin(other, round.id);
	const invited = await ann.classes.create(lesson);
	await bo.classes.forget();
	assert.ok(![...store.keys()].some(path => path.includes(own) || path.endsWith('/bo')));
	assert.deepEqual(store.get(`edu_classes/${other}`).memberUids, []);
	assert.ok(store.has(`edu_classes/${invited}`), 'the class of another person stays');
});

test('starting in two tabs at once starts one clock', async () => {
	const id = await ann.classes.createTournament({ title: 'One', topic: 'mixed' });
	const round = await ann.rounds.start(id, 'mixed', 3);
	const writes = [];
	setGate(({ operation, path }) => {
		if (path.endsWith('/results/ann') && operation !== 'get') writes.push(operation);
		return true;
	});
	await Promise.all([ann.rounds.begin(id, round.id), ann.rounds.begin(id, round.id)]);
	setGate(() => true);
	assert.deepEqual(writes, ['create']);
	for (let i = 0; i < 400; i++)
		store.set(`edu_classes/${id}/rounds/${round.id}/results/u${i}`, { correct: i });
	assert.equal((await ann.rounds.results(id, round.id)).length, 401);
});

test('leaving takes the results along', async () => {
	const id = await ann.classes.createTournament({ title: 'One', topic: 'mixed' });
	await bo.classes.join(await bo.classes.get(id));
	const round = await ann.rounds.start(id, 'mixed', 3);
	await bo.rounds.begin(id, round.id);
	await bo.classes.leave(await bo.classes.get(id));
	assert.deepEqual(await ann.rounds.results(id, round.id), []);
});

test('reads past the first page', async () => {
	const maths = person('ann', 'maths');
	for (let i = 0; i < 201; i++) await maths.classes.create({ ...lesson, title: `${i}` });
	for (const path of [...store.keys()])
		store.set(`${path}/rounds/r`, { createdAt: 0 }).set(`${path}/rounds/r/results/bo`, {});
	const id = await ann.classes.create(lesson);
	assert.deepEqual(
		(await ann.classes.list()).map(item => item.id),
		[id],
	);
	assert.equal((await maths.classes.list()).length, 201);
	await bo.classes.forget();
	assert.ok(![...store.keys()].some(path => path.endsWith('/bo')));
});

test('the schedule and the clock', () => {
	const item = { days: [0, 2], time: '23:30', duration: 60 };
	// Tuesday 00:10: the lesson of Monday is still on
	const now = new Date(2026, 11, 22, 0, 10);
	assert.deepEqual(
		upcomingLessons(item, now, 3).map(date => date.getDate()),
		[21, 23, 28],
	);
	assert.deepEqual(upcomingLessons({ ...item, days: [], time: '' }, now, 3), []);
	assert.equal(clock(65_400), '1:05');
	assert.equal(clock(3_725_000), '1:02:05');
});

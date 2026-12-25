import { CLASSES, context, sdk, toDate } from './firestore.js';
import type { OnlineOptions, PlayerResult, RoundItem } from './types.js';

const MAX_RESULTS = 300;
const MAX_ROUNDS = 30;

export interface Rounds {
	/** The newest rounds first; the first one may be open. */
	list(classId: string, max?: number): Promise<RoundItem[]>;
	/** The newest round now and whenever it changes, or null before the first one. Returns the stop function. */
	watchLatest(
		classId: string,
		next: (round: RoundItem | null) => void,
		failed: (error: unknown) => void,
	): Promise<() => void>;
	/** Owner only. */
	start(classId: string, scope: string, count: number): Promise<RoundItem>;
	/** Owner only: ends the round. The results stay readable. */
	finish(classId: string, roundId: string): Promise<void>;
	results(classId: string, roundId: string): Promise<PlayerResult[]>;
	/** The results now and whenever one changes. Returns the stop function. */
	watchResults(
		classId: string,
		roundId: string,
		next: (results: PlayerResult[]) => void,
		failed: (error: unknown) => void,
	): Promise<() => void>;
	/** Starts your clock on the server, or returns your result when you started before. */
	begin(classId: string, roundId: string): Promise<PlayerResult>;
	/** One more answer after `previous`. `last` stops the clock: the rules accept it only for the final problem. */
	answer(
		classId: string,
		roundId: string,
		previous: PlayerResult,
		correct: boolean,
		last: boolean,
	): Promise<void>;
}

export function createRounds(options: OnlineOptions): Rounds {
	return {
		async list(classId, max = MAX_ROUNDS) {
			const { db } = await context(options);
			const { collection, getDocs, limit, orderBy, query } = await sdk();
			const rounds = collection(db, CLASSES, classId, 'rounds');
			const found = await getDocs(query(rounds, orderBy('createdAt', 'desc'), limit(max)));
			return found.docs.map(item => toRound(item.id, item.data()));
		},

		async watchLatest(classId, next, failed) {
			const { db } = await context(options);
			const { collection, limit, onSnapshot, orderBy, query } = await sdk();
			const rounds = collection(db, CLASSES, classId, 'rounds');
			return onSnapshot(
				query(rounds, orderBy('createdAt', 'desc'), limit(1)),
				({ docs: [item] }) =>
					next(
						item ? toRound(item.id, item.data({ serverTimestamps: 'estimate' })) : null,
					),
				failed,
			);
		},

		async start(classId, scope, count) {
			const { db } = await context(options);
			const { addDoc, collection, serverTimestamp } = await sdk();
			const seed = Math.floor(Math.random() * 1_000_000_000);
			const round = { status: 'open' as const, scope, count, seed };
			const ref = await addDoc(collection(db, CLASSES, classId, 'rounds'), {
				...round,
				createdAt: serverTimestamp(),
			});
			return { id: ref.id, ...round, createdAt: new Date(), finishedAt: null };
		},

		async finish(classId, roundId) {
			const { db } = await context(options);
			const { doc, serverTimestamp, updateDoc } = await sdk();
			await updateDoc(doc(db, CLASSES, classId, 'rounds', roundId), {
				status: 'finished',
				finishedAt: serverTimestamp(),
			});
		},

		async results(classId, roundId) {
			const { db } = await context(options);
			const { collection, getDocs, limit, query } = await sdk();
			const results = collection(db, CLASSES, classId, 'rounds', roundId, 'results');
			const found = await getDocs(query(results, limit(MAX_RESULTS)));
			return found.docs.map(item => toResult(item.id, item.data()));
		},

		async watchResults(classId, roundId, next, failed) {
			const { db } = await context(options);
			const { collection, limit, onSnapshot, query } = await sdk();
			const results = collection(db, CLASSES, classId, 'rounds', roundId, 'results');
			return onSnapshot(
				query(results, limit(MAX_RESULTS)),
				({ docs }) =>
					// your own answer shows at once, with the server time it waits for estimated
					next(
						docs.map(item =>
							toResult(item.id, item.data({ serverTimestamps: 'estimate' })),
						),
					),
				failed,
			);
		},

		async begin(classId, roundId) {
			const { db, uid, name } = await context(options);
			const { doc, runTransaction, serverTimestamp } = await sdk();
			const ref = doc(db, CLASSES, classId, 'rounds', roundId, 'results', uid);
			// a transaction, because a second tab may start at the same moment
			return runTransaction(db, async transaction => {
				const existing = await transaction.get(ref);
				if (existing.exists()) return toResult(uid, existing.data());
				const result = {
					uid,
					name: name || 'Player',
					answered: 0,
					correct: 0,
					finishedAt: null,
				};
				transaction.set(ref, {
					...result,
					startedAt: serverTimestamp(),
					updatedAt: serverTimestamp(),
				});
				return { ...result, startedAt: new Date() };
			});
		},

		async answer(classId, roundId, previous, correct, last) {
			const { db, uid } = await context(options);
			const { doc, serverTimestamp, updateDoc } = await sdk();
			await updateDoc(doc(db, CLASSES, classId, 'rounds', roundId, 'results', uid), {
				answered: previous.answered + 1,
				correct: previous.correct + (correct ? 1 : 0),
				...(last ? { finishedAt: serverTimestamp() } : {}),
				updatedAt: serverTimestamp(),
			});
		},
	};
}

const toRound = (id: string, data: Record<string, unknown>): RoundItem => ({
	id,
	status: data['status'] === 'finished' ? 'finished' : 'open',
	scope: String(data['scope'] ?? 'mixed'),
	count: Number(data['count'] ?? 10),
	seed: Number(data['seed'] ?? 0),
	createdAt: toDate(data['createdAt']),
	finishedAt: toDate(data['finishedAt']),
});

const toResult = (uid: string, data: Record<string, unknown>): PlayerResult => ({
	uid,
	name: String(data['name'] ?? ''),
	answered: Number(data['answered'] ?? 0),
	correct: Number(data['correct'] ?? 0),
	startedAt: toDate(data['startedAt']),
	finishedAt: toDate(data['finishedAt']),
});

import type {
	Firestore,
	QueryDocumentSnapshot,
	QueryFieldFilterConstraint,
} from 'firebase/firestore';
import { CLASSES, context, deleteAll, sdk, toDate } from './firestore.js';
import type { ClassInput, ClassItem, ClassKind, OnlineOptions } from './types.js';

/** Read at a time; a query goes on until nothing is left. */
const PAGE = 200;

export interface Classes {
	/** The classes and tournaments of this app that you own or play in, newest first. */
	list(): Promise<ClassItem[]>;
	/** Null when there is none, or when it belongs to another app. */
	get(id: string): Promise<ClassItem | null>;
	/** Returns the id. */
	create(input: ClassInput, kind?: ClassKind): Promise<string>;
	/** No schedule, and anyone with the link can join. Returns the id. */
	createTournament(input: Pick<ClassInput, 'title' | 'topic'>): Promise<string>;
	/** Owner only. */
	update(id: string, input: ClassInput): Promise<void>;
	/** Owner only: the class with its rounds and their results. */
	remove(id: string): Promise<void>;
	/** Joins with the invite link. */
	join(item: ClassItem): Promise<void>;
	/**
	 * Leaves a class joined with the link and deletes your results there. People invited by email are removed by
	 * the owner.
	 */
	leave(item: ClassItem): Promise<void>;
	/**
	 * For account deletion: your classes, your results and your memberships in the classes of every app.
	 * Call it before the account itself is deleted.
	 */
	forget(): Promise<void>;
}

export function createClasses(options: OnlineOptions): Classes {
	/** Everything of every app: a filter by app as well would need an index for every query. */
	const mine = async () => {
		const { db, uid, invited } = await context(options);
		const { collection, getDocs, limit, query, startAfter, where } = await sdk();
		const items = new Map<string, ClassItem>();
		const readAll = async (filter: QueryFieldFilterConstraint) => {
			let last: QueryDocumentSnapshot | undefined;
			for (;;) {
				const page = [filter, ...(last ? [startAfter(last)] : []), limit(PAGE)];
				const { docs } = await getDocs(query(collection(db, CLASSES), ...page));
				for (const item of docs) items.set(item.id, toClass(item.id, item.data()));
				if (docs.length < PAGE) return;
				last = docs.at(-1);
			}
		};
		await Promise.all([
			readAll(where('ownerUid', '==', uid)),
			readAll(where('memberUids', 'array-contains', uid)),
			...(invited ? [readAll(where('emails', 'array-contains', invited))] : []),
		]);
		return { db, uid, items: [...items.values()] };
	};

	/** Deleting a result that does not exist is allowed, so they are not read first. */
	const removeResults = async (db: Firestore, uid: string, id: string) => {
		const { collection, doc, getDocs } = await sdk();
		const rounds = await getDocs(collection(db, CLASSES, id, 'rounds'));
		await deleteAll(
			db,
			rounds.docs.map(round => doc(round.ref, 'results', uid)),
		);
	};

	const api: Classes = {
		async list() {
			const { items } = await mine();
			const time = (item: ClassItem) => item.createdAt?.getTime() ?? Infinity;
			return items
				.filter(item => item.app === options.app)
				.sort((a, b) => (time(a) === time(b) ? 0 : time(b) > time(a) ? 1 : -1));
		},

		async get(id) {
			const { db } = await context(options);
			const { doc, getDoc } = await sdk();
			const snapshot = await getDoc(doc(db, CLASSES, id));
			const item = snapshot.exists() ? toClass(snapshot.id, snapshot.data()) : null;
			return item?.app === options.app ? item : null;
		},

		async create(input, kind = 'class') {
			const { db, uid, name, email } = await context(options);
			const { addDoc, collection, serverTimestamp } = await sdk();
			const ref = await addDoc(collection(db, CLASSES), {
				...fields(input),
				app: options.app,
				kind,
				memberUids: [],
				ownerUid: uid,
				ownerName: name,
				ownerEmail: email,
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp(),
			});
			return ref.id;
		},

		createTournament: ({ title, topic }) =>
			api.create(
				{
					title,
					topic,
					weekly: false,
					days: [],
					time: '',
					duration: 60,
					emails: [],
					joinByLink: true,
				},
				'tournament',
			),

		async update(id, input) {
			const { db, name, email } = await context(options);
			const { doc, serverTimestamp, updateDoc } = await sdk();
			await updateDoc(doc(db, CLASSES, id), {
				...fields(input),
				ownerName: name,
				ownerEmail: email,
				updatedAt: serverTimestamp(),
			});
		},

		async remove(id) {
			const { db } = await context(options);
			await removeClass(db, id);
		},

		async join(item) {
			const { db, uid } = await context(options);
			if (item.ownerUid === uid || item.memberUids.includes(uid)) return;
			const { arrayUnion, doc, updateDoc } = await sdk();
			await updateDoc(doc(db, CLASSES, item.id), { memberUids: arrayUnion(uid) });
		},

		async leave(item) {
			const { db, uid } = await context(options);
			if (!item.memberUids.includes(uid)) return;
			// first the results: the rules show the rounds only to members
			await removeResults(db, uid, item.id);
			const { arrayRemove, doc, updateDoc } = await sdk();
			await updateDoc(doc(db, CLASSES, item.id), { memberUids: arrayRemove(uid) });
		},

		async forget() {
			const { db, uid, items } = await mine();
			for (const item of items) {
				if (item.ownerUid === uid) await removeClass(db, item.id);
				else if (item.memberUids.includes(uid)) await api.leave(item);
				else await removeResults(db, uid, item.id);
			}
		},
	};
	return api;
}

/** Firestore keeps the documents under a deleted one, so they go first; the rules read the class until the end. */
async function removeClass(db: Firestore, id: string) {
	const { collection, doc, getDocs } = await sdk();
	const rounds = (await getDocs(collection(db, CLASSES, id, 'rounds'))).docs;
	for (const round of rounds) {
		const results = await getDocs(collection(round.ref, 'results'));
		await deleteAll(
			db,
			results.docs.map(result => result.ref),
		);
	}
	await deleteAll(
		db,
		rounds.map(round => round.ref),
	);
	await deleteAll(db, [doc(db, CLASSES, id)]);
}

/** Only the known fields: the rules refuse any other. */
const fields = (input: ClassInput): ClassInput => ({
	title: input.title,
	weekly: input.weekly,
	days: input.weekly ? input.days : [],
	time: input.weekly ? input.time : '',
	duration: input.duration,
	topic: input.topic,
	emails: input.joinByLink ? [] : input.emails,
	joinByLink: input.joinByLink,
});

function toClass(id: string, data: Record<string, unknown>): ClassItem {
	const list = <T>(value: unknown) => (Array.isArray(value) ? (value as T[]) : []);
	return {
		id,
		app: String(data['app'] ?? ''),
		kind: data['kind'] === 'tournament' ? 'tournament' : 'class',
		title: String(data['title'] ?? ''),
		weekly: data['weekly'] === true,
		days: list<number>(data['days']),
		time: String(data['time'] ?? ''),
		duration: Number(data['duration'] ?? 60),
		topic: String(data['topic'] ?? 'mixed'),
		emails: list<string>(data['emails']),
		joinByLink: data['joinByLink'] === true,
		ownerUid: String(data['ownerUid'] ?? ''),
		ownerName: String(data['ownerName'] ?? ''),
		ownerEmail: String(data['ownerEmail'] ?? ''),
		memberUids: list<string>(data['memberUids']),
		createdAt: toDate(data['createdAt']),
	};
}

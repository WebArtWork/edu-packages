// A small Firestore in memory, only what the package uses. `gate` may refuse a request, like the rules do.
export const store = new Map();
let gate = () => true;
let clock = 1_700_000_000_000;
let nextId = 0;
export const setGate = value => (gate = value);

const NOW = Symbol('now');
class Timestamp {
	constructor(ms) {
		this.ms = ms;
	}
	toDate() {
		return new Date(this.ms);
	}
}
const ask = (operation, path, after) => {
	if (!gate({ operation, path, before: store.get(path), after })) {
		const error = new Error(`permission-denied: ${operation} ${path}`);
		error.code = 'permission-denied';
		throw error;
	}
};
const resolve = (data, before = {}, time) =>
	Object.fromEntries(
		Object.entries(data).map(([key, value]) => {
			if (value === NOW) return [key, time];
			if (value?.union) return [key, [...new Set([...(before[key] ?? []), value.union])]];
			if (value?.remove)
				return [key, (before[key] ?? []).filter(item => item !== value.remove)];
			return [key, value];
		}),
	);
const write = (operation, ref, data, before) => {
	const time = new Timestamp((clock += 1000));
	const after = { ...before, ...resolve(data, before, time) };
	ask(operation, ref.path, after);
	store.set(ref.path, after);
};
const snapshot = path => ({
	id: path.split('/').at(-1),
	ref: { path },
	exists: () => store.has(path),
	data: () => store.get(path),
});

export const collection = (parent, ...parts) => ({
	path: [parent.path, ...parts].filter(Boolean).join('/'),
});
export const doc = collection;
export const where = (field, op, value) => ({
	test: data => (op === '==' ? data[field] === value : data[field]?.includes(value)),
});
export const startAfter = last => ({ after: last.ref.path });
export const limit = max => ({ max });
export const orderBy = field => ({ field });
export const query = (from, ...parts) => ({ path: from.path, parts });
export const serverTimestamp = () => NOW;
export const arrayUnion = union => ({ union });
export const arrayRemove = remove => ({ remove });

export async function getDoc({ path }) {
	ask('get', path);
	return snapshot(path);
}
export async function getDocs({ path, parts = [] }) {
	const depth = path.split('/').length + 1;
	let docs = [...store.keys()]
		.filter(key => key.startsWith(`${path}/`) && key.split('/').length === depth)
		.sort()
		.map(snapshot);
	for (const { test } of parts) if (test) docs = docs.filter(item => test(item.data()));
	// newest first is the only order the package asks for
	if (parts.some(part => part.field))
		docs.sort((a, b) => b.data().createdAt.ms - a.data().createdAt.ms);
	const after = parts.find(part => part.after)?.after;
	if (after) docs = docs.filter(item => item.ref.path > after);
	docs = docs.slice(0, parts.find(part => part.max)?.max);
	for (const { ref } of docs) ask('list', ref.path);
	return { docs };
}
export const onSnapshot = (from, next, failed) => {
	getDocs(from).then(next, failed);
	return () => undefined;
};
export async function addDoc({ path }, data) {
	const ref = { path: `${path}/id${++nextId}` };
	write('create', ref, data);
	return { ...ref, id: ref.path.split('/').at(-1) };
}
/** Runs again when a document it read was written meanwhile, like the real one. */
export async function runTransaction(_db, run) {
	for (;;) {
		const read = new Map();
		const writes = [];
		const result = await run({
			async get(ref) {
				read.set(ref.path, store.get(ref.path));
				return getDoc(ref);
			},
			set: (ref, data) => writes.push([ref, data]),
		});
		if ([...read].some(([path, data]) => store.get(path) !== data)) continue;
		for (const [ref, data] of writes)
			write(store.has(ref.path) ? 'update' : 'create', ref, data);
		return result;
	}
}
export const updateDoc = async (ref, data) => write('update', ref, data, store.get(ref.path));
export function writeBatch() {
	const paths = [];
	return {
		delete: ({ path }) => paths.push(path),
		async commit() {
			for (const path of paths) {
				ask('delete', path);
				store.delete(path);
			}
		},
	};
}

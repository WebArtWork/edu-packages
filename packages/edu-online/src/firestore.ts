import type { DocumentReference, Firestore } from 'firebase/firestore';
import { type OnlineOptions, SignInError } from './types.js';

export const CLASSES = 'edu_classes';

/** Loaded with the first request, so an app does not carry Firestore in its first download. */
export const sdk = () => import('firebase/firestore');

export async function context(options: OnlineOptions) {
	const session = await options.session();
	if (!session) throw new SignInError();
	const { user, db } = session;
	const email = user.email?.toLowerCase() ?? '';
	return {
		db,
		uid: user.uid,
		name: (user.displayName ?? '').slice(0, 200),
		email,
		/** The rules match invitations only to a verified email. */
		invited: user.emailVerified ? email : '',
	};
}

/** A Firestore timestamp as a date; null while a server timestamp is pending. */
export const toDate = (value: unknown): Date | null =>
	(value as { toDate?: () => Date } | null | undefined)?.toDate?.() ?? null;

/** Firestore takes at most 500 writes in a batch. */
const BATCH_SIZE = 400;

export async function deleteAll(db: Firestore, refs: readonly DocumentReference[]) {
	const { writeBatch } = await sdk();
	for (let i = 0; i < refs.length; i += BATCH_SIZE) {
		const batch = writeBatch(db);
		for (const ref of refs.slice(i, i + BATCH_SIZE)) batch.delete(ref);
		await batch.commit();
	}
}

import type { Firestore } from 'firebase/firestore';

/** What the form of a class edits. */
export interface ClassInput {
	title: string;
	/** Meets on set days and at a set time. Off: no schedule, the owner starts a round whenever they like. */
	weekly: boolean;
	/** Meeting days, Monday = 0 to Sunday = 6. Empty when not weekly. */
	days: number[];
	/** Local start time, 24h, e.g. `17:00`. Empty when not weekly. */
	time: string;
	/** Minutes. */
	duration: number;
	/** A topic id of the app, or `mixed`. */
	topic: string;
	/** Class mates by email, lower case. They see the class once they sign in with this verified email. */
	emails: string[];
	/** Anyone signed in who has the link can join. Then `emails` must be empty. */
	joinByLink: boolean;
}

/** `class` meets as a group; `tournament` is a one-off race with no schedule. Both run rounds. */
export type ClassKind = 'class' | 'tournament';

/** `edu_classes/{id}`. */
export interface ClassItem extends ClassInput {
	id: string;
	/** The id of the app in EduDB, e.g. `biology`. */
	app: string;
	kind: ClassKind;
	ownerUid: string;
	/** The name and email of the owner, copied when saved, so members can see who leads. */
	ownerName: string;
	ownerEmail: string;
	/** Members who joined with the link. */
	memberUids: string[];
	createdAt: Date | null;
}

/**
 * `edu_classes/{classId}/rounds/{roundId}`: one race. Everybody gets the same problems, which are rebuilt from
 * `seed`, `scope` and `count` (`bank.round` of `@wawjs/edu-practice`), so nothing else needs saving.
 */
export interface RoundItem {
	id: string;
	/** `finished` once the owner ends it; the results stay readable. */
	status: 'open' | 'finished';
	scope: string;
	count: number;
	seed: number;
	createdAt: Date | null;
	finishedAt: Date | null;
}

/** `.../rounds/{roundId}/results/{uid}`: the `RoundResult` that `standings` of `@wawjs/edu-practice` ranks. */
export interface PlayerResult {
	uid: string;
	name: string;
	answered: number;
	correct: number;
	/** Both times are set by the server. */
	startedAt: Date | null;
	finishedAt: Date | null;
}

/** The parts of a Firebase Auth `User` that are used. */
export interface OnlineUser {
	uid: string;
	displayName: string | null;
	email: string | null;
	emailVerified: boolean;
}

export interface OnlineOptions {
	/** The id of the app in EduDB. A class belongs to one app. */
	app: string;
	/** The signed-in person and the database, or null when there is none. Called before every request. */
	session(): Promise<{ user: OnlineUser; db: Firestore } | null>;
}

/** Thrown by every request when nobody is signed in. */
export class SignInError extends Error {
	constructor() {
		super('Sign in first.');
		this.name = 'SignInError';
	}
}

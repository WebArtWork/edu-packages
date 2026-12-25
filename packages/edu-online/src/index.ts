import { createClasses } from './classes.js';
import { createRounds } from './rounds.js';
import type { OnlineOptions } from './types.js';

export type { Classes } from './classes.js';
export type { Rounds } from './rounds.js';
export { clock, upcomingLessons } from './schedule.js';
export { SignInError } from './types.js';
export type {
	ClassInput,
	ClassItem,
	ClassKind,
	OnlineOptions,
	OnlineUser,
	PlayerResult,
	RoundItem,
} from './types.js';

/** Classes, tournaments and their races for one app. */
export const createOnline = (options: OnlineOptions) => ({
	classes: createClasses(options),
	rounds: createRounds(options),
});

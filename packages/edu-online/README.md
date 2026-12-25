# @wawjs/edu-online

Classes, tournaments and live races of the EduDB apps, kept in Firestore. No framework: the pages are yours.

All apps share one collection, `edu_classes`, with one set of rules in the `learning` repository
(`firestore.rules`). Every class carries the id of its app, and an app sees only its own classes.

```ts
import { createOnline } from '@wawjs/edu-online';

const online = createOnline({
	app: 'biology',
	// called before every request; null when nobody is signed in
	session: async () => {
		const [user, db] = await Promise.all([auth.whenReady(), firebase.firestore()]);
		return user && db ? { user, db } : null;
	},
});

const id = await online.classes.createTournament({ title: 'Friday race', topic: 'mixed' });
const round = await online.rounds.start(id, 'mixed', 10);
const stop = await online.rounds.watchResults(id, round.id, results => show(results), failed);
```

| Part                                               | What it does                                                                  |
| -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `classes`                                          | List, create, edit, delete; join and leave with the invite link.              |
| `classes.forget()`                                 | For account deletion: your classes, results and memberships in every app.     |
| `rounds`                                           | Start and end a race, answer, and watch the newest race and its results live. |
| `upcomingLessons(item, now, count)`, `clock(time)` | The next lessons of a weekly class, and a time as `m:ss`.                     |

- **The problems are not stored.** Everybody rebuilds them from the seed: `bank.round` of `@wawjs/edu-practice`. Its
  `standings` ranks the results.
- **The clock belongs to the server.** Both times of a result are server times, and answers count one at a time.
- **A right answer is not proved.** The browser says whether an answer was right, so a race is for fun, not for a
  grade or a prize.
- **Someone the owner takes off the email list** keeps their results until the owner deletes the class: from then on
  `forget()` cannot see that class.
- A request without a signed-in person throws `SignInError`.

License: MIT.

# @wawjs/edu-world

A walkable Three.js world for the EduDB apps (Maths, Chess and the apps that follow). The player walks through
rooms, and every room holds interaction points: a lectern, a table, a sign. The world knows nothing about
the lessons. Each app decides what a point means.

## What the plugin owns

- The scene, the camera and the movement (keyboard, mouse look, an on-screen pad on touch devices).
- Collision with walls and furniture.
- Rooms, their layout, the signs and the interaction points, and the dialog that opens at a point.
- Loading and disposing of `three`, so it stays out of the main bundle.

## What each app passes in

| Input     | What it is                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------- |
| `theme`   | Colors, lighting, fog, floor and wall materials, the sign font.                                   |
| `models`  | `.glb` files or builder functions for the room shell, the lectern, the table and the decorations. |
| `rooms`   | The rooms: a title, a position, and a list of interaction points with a kind and a label.         |
| `options` | Player speed, camera height, touch controls on or off.                                            |
| callbacks | `onOpen(point)`, `onInteract(point)` and `state(point)` (for example done or not done).           |

## What stays in the app

Theories, practice, problems, ratings, accounts and Firestore. The plugin never reads or writes them. It
asks the app through the callbacks and draws what it gets back.

## Use it

```ts
import { createWorld } from '@wawjs/edu-world';

const world = await createWorld(hostElement, {
	rooms: [{ id: 'algebra', title: 'Algebra', items: [{ id: 'equations', n: 5, title: 'Equations' }] }],
	board: { title: 'Maths World', rows: [], hint: [] },
	theme: { primary: 0x2f5fd0, endGlyph: 'π' },
	reduceMotion: false,
	onMode: (mode) => {},
	onRoom: (id) => {},
	onNear: (station) => {},
	onUse: (station) => {},
});

world.setState({ lecterns: { equations: true }, tables: {} });
```

## Status

First release: the hall engine, extracted from the Maths World. Chess moves onto it next. Install it with
`npm i @wawjs/edu-world` once it is published.

License: MIT.

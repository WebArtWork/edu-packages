# @wawjs/edu-world

## 0.2.0

### Minor Changes

- [#3](https://github.com/WebArtWork/edu-packages/pull/3) [`708e10d`](https://github.com/WebArtWork/edu-packages/commit/708e10d6a883500ff6d1a701837cbad4923683c1) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Apps can bring their own hall: `createWorld` takes a `hall` builder (blocked, roomAt, animate, dispose) in place of the built-in rooms, and keeps the walking, the looking, the touch pad and the cleanup. New options `onKeyDown`, `onPointerDown`, `onWheel` and `onResize` let the app handle input, the new `seated` mode stops walking, and `scene.core` gives the camera, a camera move to a seat and a view framed between the page's panels. `rooms`, `board`, `onNear` and `onUse` are optional when a hall is passed.

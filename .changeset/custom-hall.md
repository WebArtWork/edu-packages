---
'@wawjs/edu-world': minor
---

Apps can bring their own hall: `createWorld` takes a `hall` builder (blocked, roomAt, animate, dispose) in place of the built-in rooms, and keeps the walking, the looking, the touch pad and the cleanup. New options `onKeyDown`, `onPointerDown`, `onWheel` and `onResize` let the app handle input, the new `seated` mode stops walking, and `scene.core` gives the camera, a camera move to a seat and a view framed between the page's panels. `rooms`, `board`, `onNear` and `onUse` are optional when a hall is passed.

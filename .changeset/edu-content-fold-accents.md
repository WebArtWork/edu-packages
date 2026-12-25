---
'@wawjs/edu-content': minor
'@wawjs/create-edu-app': patch
---

`"foldAccents": true` in `content/site.json` keeps accented letters in the address of a lesson as plain ones: `Présent` is
`present`, not `pr-sent`. It is off by default, because it changes the addresses of an app that is already online. New
apps have it on. The check of the built pages also accepts a non-breaking space.

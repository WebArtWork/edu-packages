# @wawjs/edu-content

Lesson tools of the EduDB apps. Bilingual Markdown in, app data and page SEO out. Install it as a dev dependency.

```bash
npm i -D @wawjs/edu-content
npx edu-content import          # content/ into the data of the app
npx edu-content lint <files>    # check single theory or question files while writing them
npx edu-content check           # check the imported data (--built: the prerendered pages too)
npx edu-content sitemap         # sitemap.xml and robots.txt into dist/app/browser
```

`import` lists every problem of every file at once and writes nothing until all are fixed.

## What you write

- `content/site.json`: name, title, description, address, preview image, and the SEO of each page. `{theories}` and
  `{topics}` in a description become the counts.
- `content/theory-groups.json`: the topics, `{ "id", "label", "labelUa", "from", "to" }`. Every theory is in one.
- `content/theories/001.md`, `002.md` and so on. The number is part of the address of the lesson, so never change it.
  Numbers may have gaps, to add the lessons between them later:

```md
## 1. English title / Українська назва

### EN: Short

One idea in a few sentences.

### EN: Detailed

- **Core idea:** ...
- **Rules and formulas:** ...
- **How to solve:** ...
- **Worked example:** ...
- **Common mistakes:** ...
- **Try it:** ...
- **Related theories:** Another title (#2); One more (#5)

### UA: Коротко

### UA: Детально
```

The labels are yours; the seven parts and their order are fixed. No em dashes.

- `content/questions/001.md` (optional): the questions of theory 1, for `questionTemplates` of `@wawjs/edu-practice`. Add
  new questions at the end: the number of a question is its id in saved mistakes. The heading is number, kind and level
  (1 knows, 2 applies, 3 solves):

```md
# 1. English title

## 1 · choice · 1

EN: Which organelle makes most of the ATP?
UA: Яка органела утворює найбільше АТФ?

- [ ] Ribosome | Рибосома
- [x] Mitochondrion | Мітохондрія
- [ ] Lysosome | Лізосома

EN why: Cellular respiration ends in mitochondria.
UA why: Клітинне дихання завершується в мітохондріях.
```

| Kind        | The answer lines                                                           |
| ----------- | -------------------------------------------------------------------------- |
| `choice`    | `- [ ] English \| Українська`, three or more, one with `[x]`               |
| `multi`     | the same, several with `[x]`                                               |
| `truefalse` | `= true` or `= false`                                                      |
| `number`    | `= 0.34`                                                                   |
| `gap`       | `= word; other spelling \| слово; інша форма`, with one `___` in each text |
| `order`     | `1. First \| Перше`, `2. Second \| Друге` and so on, in the right order    |
| `match`     | `- left \| ліве => right \| праве`, three or more                          |

## What it makes

`src/data/theory/*`, `src/data/practice/questions.json`, `src/app/feature/theory/theory.loaders.ts` and the SEO part of `src/data/company/company.json`
(everything else in that file is kept).

License: MIT.

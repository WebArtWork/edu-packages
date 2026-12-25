# @wawjs/edu-content

Lesson tools of the EduDB apps. Bilingual Markdown in, app data and page SEO out. Install it as a dev dependency.

```bash
npm i -D @wawjs/edu-content
npx edu-content import          # content/ into the data of the app
npx edu-content check           # check the imported data (--built: the prerendered pages too)
npx edu-content sitemap         # sitemap.xml and robots.txt into dist/app/browser
```

`import` lists every problem of every file at once and writes nothing until all are fixed.

## What you write

- `content/site.json`: name, title, description, address, preview image, and the SEO of each page. `{theories}` and
  `{topics}` in a description become the counts.
- `content/theory-groups.json`: the topics, `{ "id", "label", "labelUa", "from", "to" }`. Every theory is in one.
- `content/theories/001.md`, `002.md` and so on, without gaps:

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

## What it makes

`src/data/theory/*`, `src/app/feature/theory/theory.loaders.ts` and the SEO part of `src/data/company/company.json`
(everything else in that file is kept).

License: MIT.

# Noticed

Noticed is a career site for Indian freshers. The idea: instead of writing a resume
from nothing at the end of the year, you keep a record of your work one line at a time,
and the site turns that record into what you need next. A resume line, a post, a self
review, a note to someone you want to work with.

This repository holds the working prototype.

## The page

`index.html` is the whole site. One self-contained file, no build server, no external
requests, fonts embedded. GitHub Pages serves it.

It is a prototype. What is real: the record, the resume and post drafts, the self
review, the connection notes, the appraisal pack copy. What is not real yet: accounts,
a backend, payments, employer data, and anything that promises a job. The site never
claims a job.

## Editing it

Do not hand-edit `index.html`. It is generated.

```bash
python3 build.py
```

That reads `shell.html`, `site.css` and `site.js` and writes `index.html` next to them.
Commit the source change and the rebuilt `index.html` together. No dependencies beyond
Python 3.

- `shell.html` the page markup, with `{{CSS}}` and `{{JS}}` placeholders
- `site.css` all styles, including the embedded font faces
- `site.js` the engine and the page content
- `build.py` the build

## Publishing

GitHub Pages serves `index.html` from the root of the main branch. A push to main is
live in about a minute.

The page carries `<meta name="robots" content="noindex, nofollow">`, so it is reachable
by anyone with the link but kept out of search results.

# Grades 4–5 enrichment

## Share the workbook

Send **one** of these ZIP files. Recipients should choose **Extract All** first. Both editions include all 11 printable PDFs in the `Print` folder and work offline.

- [Windows x64 desktop](dist/Field-Notes-Windows-x64.zip): on Windows 10/11 x64 double-click `Field Notes.exe`. Keep the whole extracted folder together. The app includes its own runtime. It is not code-signed; Windows or an organization may restrict it.
- [Browser edition](dist/Field-Notes-Browser.zip): open `Study.html` in a modern browser. This much smaller edition is also suitable for Mac and Linux or when executable downloads are restricted.

Answers stay in the user's local profile, not the distribution. The two editions have separate storage. Use **Save a copy** and **Restore** to transfer progress. Do not include private progress backups when sharing the package.

To rebuild the ZIPs on Windows with x64 Node.js 22.12+ and Windows `tar.exe`, run `npm ci`, then `npm run package` and `npm run test:package`. The build downloads Electron if not cached. It regenerates the interactive workbook and includes the current PDFs; run the PDF build first when changing printable content. None of these developer steps are needed by recipients.

## Interactive workbook

Double-click [Study.html](dist/Study.html) in File Explorer to open it in Edge or Chrome. No installation, server or internet connection is needed. Choose a subject, search by topic or code, or begin with CM00 and CR00. Use the numbered buttons to revisit questions, **Reread text** to consult a passage, and **Sketch on grid** to draw. You can also draw directly on diagrams attached to questions.

The 120 reading multiple-choice questions give automatic feedback. For other answers, compare your reasoning with the solution. Green question numbers mean answered, not necessarily correct. Use the scoring guide to enter checkpoint points out of 20; forms A and B keep separate scores.

Work is stored in this browser profile for this file, not in the HTML itself. Use **Save a copy** to download a progress backup, especially before moving the file, switching browsers, clearing browser data or leaving a private window. **Restore** replaces current work with a backup. Keep backups private; they include answers and drawings.

After editing the Markdown, run `npm run web` to regenerate the single HTML file or `npm run test:web` to regenerate and test it in Edge. Only Node and the npm dependencies are needed for the web build.

## Printable collection

Start with the [adult guide](dist/Adult-guide.pdf). Print the entry checks from [Math-checks](dist/Math-checks.pdf) and [Reading-checks](dist/Reading-checks.pdf), using the page ranges in the contents. Print one lesson or section at a time. Keep the solutions and B forms separate.

| Student | Adult |
|---|---|
| [Mathematics](dist/Mathematics.pdf) | [Math solutions](dist/Mathematics-solutions.pdf) |
| [Reading](dist/Reading.pdf) | [Reading solutions](dist/Reading-solutions.pdf) |
| [Math checks](dist/Math-checks.pdf) | [Math scoring](dist/Math-checks-solutions.pdf) |
| [Reading checks](dist/Reading-checks.pdf) | [Reading scoring](dist/Reading-checks-solutions.pdf) |
| [Projects](dist/Projects.pdf) | [Project samples and rubrics](dist/Projects-solutions.pdf) |

## Edit and reprint on Windows

PDFs are ready to use. To rebuild locally use Node.js 22 or later, Microsoft Edge, and Python 3.10 or later with PyMuPDF. From this directory:

```powershell
python -m pip install -r requirements.txt
npm ci
npm run build
```

For a smaller selection, `npm run build -- M19 R12 CM04A` writes only the selected chapters into separate `sample-` PDFs with matching solutions. To print a whole topic, pass all six IDs, for example `npm run build -- M19 M20 M21 M22 M23 M24`. If using installed Chrome instead, set `$env:BROWSER_CHANNEL = 'chrome'` before running the build.

Edit UTF-8 Markdown in `math`, `reading`, `assessments` or `projects` and update corresponding files in `guides`. For example, [M19](math/M19.md) and [its guide](guides/M19.md) have identical IDs. Keep the `# ID | Title` heading and separate `**Q01.**` paragraphs in sequence. The math checks use matching Markdown tables in [the assessment bank](assessments/math.md) and [the key](guides/math.md): one question per row with lesson code and parallel variants. The adult guide is A01–A06.

The [shared stylesheet](templates/print.css) controls Letter layout. Use `[grid]` or `[axes]` alone on a line for a 10-by-10 grid. The publisher uses local Edge to render trusted Markdown and inline diagrams, then indexes the PDF, adds page ranges and verifies printed task numbers. Inspect print layout after editing, especially long tables and diagrams.

# GATE Mock Test

An unofficial practice site that follows the look and flow of the GATE computer-based test. It is plain HTML, CSS and JavaScript, so GitHub Pages can host it as is.

## Run it

- **Locally:** `python -m http.server 8000`, then open <http://localhost:8000>. Opening `index.html` directly from disk does not work, because browsers block loading the papers that way.
- **GitHub Pages:** push to `main`, then choose Settings > Pages > Deploy from a branch > `main`, `/ (root)`.

Attempts and results are stored in the browser that took the test. The answer keys are in the public paper files.

## Add a paper

1. Create `papers/<id>/paper.json` and put its figures in `papers/<id>/images/`. `papers/sample` is a working example.
2. Run `node tools/build.js`. It checks the paper (LaTeX, images, answer keys, totals) and adds it to the test list.
3. Commit and push.

### paper.json

| Field | Meaning |
| --- | --- |
| `id` | Same as the folder name, e.g. `cs-2025-1` |
| `code`, `year` | `"EC"` and `2026`; the test list shows them as `EC-2026` |
| `title`, `subject` | Shown in the exam header |
| `durationMinutes` | `180` for a full paper |
| `instructions` | Optional HTML for the second instructions page |
| `passages` | Optional `{ "p1": "<p>…</p>" }`, text shared by several questions |
| `sections` | List of `{ "name", "questions" }`, normally General Aptitude (10) and the subject (55). Optional `firstNumber` sets the first question number, e.g. `11` |

Each question:

| Field | Meaning |
| --- | --- |
| `type` | `MCQ`, `MSQ` or `NAT` |
| `marks` | `1` or `2` |
| `question` | HTML with LaTeX |
| `options` | List of HTML strings, in order A, B, C, D (not for NAT) |
| `answer` | MCQ `"B"`; MSQ `["A", "C"]`; NAT `42` or `{ "min": 1.6, "max": 1.62 }` |
| `solution` | Optional, shown in the review |
| `passage` | Optional key into `passages` |
| `negative` | Optional. Defaults: MCQ one third of the marks, MSQ and NAT zero |

Special answer keys: `"MTA"` gives marks to all. An MCQ list such as `["A", "C"]` accepts either option. A NAT list accepts any of several numbers or ranges.

### Writing content

- Inline math is `$…$` and display math is `$$…$$`. JSON needs every LaTeX backslash doubled: `"$\\frac{1}{2}$"`.
- Figures: `<img src=\"images/q12.png\" alt=\"…\">`, relative to the paper's folder. They work in questions, options, passages and solutions.
- Use `<br>` for line breaks and `<table>` for tables. For currency write USD or Rs., since `$` starts math.

### Converting a question paper PDF

- Copy question text exactly, and take answers from the official final answer key, including ranges and MTA entries. Do not guess a missing key.
- Crop each figure from the PDF into `images/`. Typeset equations as LaTeX rather than as pictures.
- Compare every converted question with the PDF page afterwards. The build script catches format errors, not wrong text or wrong keys.

## Code

`assets/js/scoring.js` has the marking rules, `calculator.js` the calculator, `exam.js` the test screen and `result.js` the scorecard. `node tools/test.js` checks the first two. KaTeX (MIT licence) is bundled in `assets/vendor/katex`.

# GATE Mock Test

A practice website for the GATE exam that follows the look and flow of the official computer-based test.

**Website:** <https://arnav-jagtap-iitgn.github.io/Gate-Mock-Test/>

**Made by:** Arnav Jagtap ([GitHub](https://github.com/arnav-jagtap-iitgn), [arnavjagtapiit@gmail.com](mailto:arnavjagtapiit@gmail.com))

## Features

- Full-length papers with a 3-hour timer and section switching
- Question palette, mark for review and on-screen calculator, as in the real test
- MCQ, MSQ and NAT questions with GATE marking, including negative marks
- Scorecard and answer review after submission

## Available papers

| Paper | Subject | Questions | Marks |
| --- | --- | --- | --- |
| DA-2026 | Data Science and Artificial Intelligence | 65 | 100 |
| DA-2025 | Data Science and Artificial Intelligence | 65 | 100 |
| DA-2024 | Data Science and Artificial Intelligence | 65 | 100 |
| EC-2026 | Electronics and Communication Engineering | 65 | 100 |
| EC-2025 | Electronics and Communication Engineering | 65 | 100 |
| EC-2024 | Electronics and Communication Engineering | 65 | 100 |
| EC-2023 | Electronics and Communication Engineering | 65 | 100 |
| EC-2022 | Electronics and Communication Engineering | 65 | 100 |
| EC-2021 | Electronics and Communication Engineering | 65 | 100 |

Questions and answer keys are taken from the official GATE papers. Diagrams are the original figures from those papers. Attempts and results are saved only in your own browser, unless you choose "Publish result" on the scorecard, which also saves your score and analysis with the site owner.

## Report a problem

If you find a wrong diagram, wording or answer, or anything that does not work, please report it in either way:

- **GitHub:** [open an issue](https://github.com/arnav-jagtap-iitgn/Gate-Mock-Test/issues/new) (needs a free GitHub account)
- **Email:** [arnavjagtapiit@gmail.com](mailto:arnavjagtapiit@gmail.com)

Please include the paper and question number (for example, EC-2025, Q35) and a short description. A screenshot helps.

## Run it

The site is plain HTML, CSS and JavaScript, so GitHub Pages can host it as is.

- **Locally:** `python -m http.server 8000`, then open <http://localhost:8000>. Opening `index.html` directly from disk does not work, because browsers block loading the papers that way.
- **GitHub Pages:** push to `main`, then choose Settings > Pages > Deploy from a branch > `main`, `/ (root)`.

The answer keys are in the public paper files.

## Add a paper

1. Create `papers/<id>/paper.json` and put its figures in `papers/<id>/images/`. `papers/ec-2025` is a working example.
2. Run `node tools/build.js`. It checks the paper (LaTeX, images, answer keys, totals) and adds it to the test list.
3. Add the paper to the "Available papers" table above.
4. Commit and push.

### paper.json

| Field | Meaning |
| --- | --- |
| `id` | Same as the folder name, e.g. `ec-2026` |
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

Special answer keys: `"MTA"` gives marks to all. An MCQ list such as `["A", "C"]` accepts either option. An MSQ list of lists such as `[["A", "D"], ["A", "C", "D"]]` accepts any one of those complete answers. A NAT list accepts any of several numbers or ranges.

### Writing content

- Inline math is `$…$` and display math is `$$…$$`. JSON needs every LaTeX backslash doubled: `"$\\frac{1}{2}$"`.
- Figures: `<img src=\"images/q12.png\" alt=\"…\" width=\"900\" height=\"600\">`, relative to the paper's folder. `width` and `height` are the image's size in pixels and keep the page from jumping while it loads. Add `style=\"width:450px\"` to show it smaller. They work in questions, options, passages and solutions.
- Use `<br>` for line breaks and `<table>` for tables. For currency write USD or Rs., since `$` starts math.

### Converting a question paper PDF

- Copy question text exactly, and take answers from the official final answer key, including ranges and MTA entries. Do not guess a missing key.
- Put each figure in `images/`. Use the original from the PDF without its watermark, and redraw it as SVG only if that is not possible. Typeset equations as LaTeX rather than as pictures.
- Compare every converted question with the PDF page afterwards. The build script catches format errors, not wrong text or wrong keys.

## Code

`assets/js/scoring.js` has the marking rules, `calculator.js` the calculator, `exam.js` the test screen and `result.js` the scorecard. `node tools/test.js` checks the first two. KaTeX (MIT licence) is bundled in `assets/vendor/katex`.

## Disclaimer

This is an unofficial practice site. It is not affiliated with GATE, the IITs, IISc or TCS iON.

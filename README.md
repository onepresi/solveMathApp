# solveMath — Math Homework Helper (frontend prototype)

React Native + Expo **SDK 54** app using Expo Router. Photo scanning and solving is powered by OpenAI, and solved scans can be saved on the device. Practice quizzes and lessons are AI-generated for each undergraduate module. There is no placeholder data.

## Setup

```bash
npm install
cp .env.example .env   # then set OPENAI_API_KEY (the OpenAI account needs API credits)
npx expo start         # then press i (iOS), a (Android), or w (web), or scan the QR code with Expo Go
```

Restart `npx expo start` after changing `.env`.

## How scanning works

1. Dashboard: **Take photo**, **Upload**, or **Type it**, then tap **Solve** (or **Graph it**, see below). Typing mode has a row of math symbols (x², √, π, ≤, ∫…) and example problems.
2. The app POSTs the problem to its own API route, `/api/solve` ([app/api/solve+api.ts](app/api/solve+api.ts)): a downscaled photo as `{ imageBase64, mimeType }`, or typed text as `{ text }`.
3. That route runs on the server, reads `OPENAI_API_KEY` from the environment, and calls the OpenAI Responses API with a math-tutor prompt and a strict JSON schema ([server/math-solver.ts](server/math-solver.ts)).
4. The Solution screen ([app/solution.tsx](app/solution.tsx)) shows each problem: the question, the answer, the approach, numbered steps, a check of the answer, key concepts, and common mistakes.
5. Tap **Save to Saved** (or the bookmark in the header) to keep the problem (photo or typed text) and full solution in the **Saved** tab.

## Graphing

After taking or uploading a photo, or typing an equation, tap **Graph it** (next to **Solve**).

1. The photo or typed text goes to `/api/graph` ([app/api/graph+api.ts](app/api/graph+api.ts)). OpenAI reads every graphable equation and returns each as a plottable expression with a suggested view ([server/graph-reader.ts](server/graph-reader.ts)). Functions, vertical lines, piecewise functions, circles and other implicit relations (as parametric curves), polar curves, systems, and one-variable equations (graphed as y = left − right) are supported.
2. The app parses those expressions with its own safe parser ([lib/math-expr.ts](lib/math-expr.ts), no `eval`) and plots them with `react-native-svg` ([components/graph/graph-plot.tsx](components/graph/graph-plot.tsx)). The server drops any expression the parser can't read.
3. The Graph screen ([app/graph.tsx](app/graph.tsx)) shows the plot (drag to pan, pinch or buttons to zoom, reset), a legend to show or hide each curve, key points, and notes from the AI. Intercepts and intersections are computed numerically from the equations ([lib/graph-math.ts](lib/graph-math.ts)), not by the AI.

## Lessons

The Learn tab uses the same module catalog as quizzes ([constants/quiz-modules.ts](constants/quiz-modules.ts)): each syllabus subtopic is a lesson. Concepts from your saved solutions also appear as chips at the top; tapping one writes a lesson on that concept.

- Each lesson is written in two halves at the same time by `/api/lesson` ([app/api/lesson+api.ts](app/api/lesson+api.ts), [server/lesson-generator.ts](server/lesson-generator.ts)): the explanation appears first, and the worked examples and checks fill in when ready. Module lessons must match the catalog's syllabus, and concepts are limited to 120 characters.
- A lesson ([app/lesson.tsx](app/lesson.tsx)) has: what you'll learn, prerequisites, 3–5 sections with key formulas, two worked examples, common mistakes, three quick-check questions with instant feedback, and a recap, followed by **Next lesson** and **Quiz me** buttons.
- Lessons opened in a session are kept in memory, so reopening one is instant and free. When you're halfway through a module lesson, the next one starts writing in the background so **Next** opens instantly. Lessons are not saved between sessions.

## Quizzes

The Quiz tab lists undergraduate course modules grouped by subject (Calculus, Linear Algebra, Differential Equations, Analysis, Abstract Algebra, Discrete Mathematics, Probability & Statistics, Numerical & Applied). The catalog and each module's syllabus live in [constants/quiz-modules.ts](constants/quiz-modules.ts).

1. Pick the number of questions (5, 10, 15, 20, 30, 40, or 50) and how answers are shown: **Instant feedback** (right/wrong and the working after each question) or **Review at the end**.
2. Tap a module. The app plans the quiz ([lib/quiz-plan.ts](lib/quiz-plan.ts): a subtopic and difficulty per question, easiest first) and requests it from `/api/quiz` ([app/api/quiz+api.ts](app/api/quiz+api.ts)) in batches: 3 questions first, then batches of up to 5, at most 4 at a time ([lib/quiz-client.ts](lib/quiz-client.ts)). The quiz starts as soon as the first batch arrives while the rest are written in the background. The server only accepts subtopics from the module's syllabus and shuffles each question's options. A failed batch is retried once; if it still fails, the quiz is a little shorter.
3. The quiz screen ([app/quiz/[moduleId].tsx](app/quiz/[moduleId].tsx)) ends with a score and the subtopics worth revisiting. **Review all answers** or **Review missed questions** pages through them one at a time, with a numbered strip to jump between questions ([components/quiz/quiz-review.tsx](components/quiz/quiz-review.tsx)). **New quiz** writes a different set on the same module.

Quizzes are not saved.

## Saved problems

Saved scans live only on the device, nothing is uploaded ([lib/saved-store.ts](lib/saved-store.ts)):

- **iOS / Android:** photos are JPEGs in the app's document folder, listed in `saved-scans/index.json` with the solutions and any typed problems (`expo-file-system`). The OS does not clear this folder.
- **Web:** IndexedDB in the browser. Clearing site data or using a private window removes them.

The Saved tab supports search (questions, answers, concepts) and topic filters. Tap a scan to see the full solution; delete it from there, by pressing and holding it in the list, or all at once in Settings.

## Keys and secrets

- **The API key never ships in the app.** `OPENAI_API_KEY` lives only in `.env`, which is git-ignored, and is read only by the server code in [server/openai.ts](server/openai.ts), which the API routes in `app/api/` use. Expo keeps API routes out of the client bundle. Never rename it with an `EXPO_PUBLIC_` prefix, which would bundle it into the app.
- No keys are hardcoded anywhere in the source. `.env.example` is the committed template.
- `.gitignore` also excludes other credential files (service-account JSON, keystores, `.p8`/`.p12`/`.pem`) and personal editor/assistant settings.
- For a production build, set `OPENAI_API_KEY` as a secret on the server host (e.g. EAS Hosting environment variables), not in the app.

Optional `.env` settings: `OPENAI_MODEL` (default `gpt-6-astra`), `OPENAI_REASONING_EFFORT` for solving and graphing (default `medium`), and `OPENAI_QUIZ_REASONING_EFFORT` / `OPENAI_LESSON_REASONING_EFFORT` (default `low`, about twice as fast).

### Production builds

In development the app reaches `/api/solve` through the Expo dev server automatically. For a standalone iOS/Android build, deploy the server (`npx expo export --platform web`, then deploy with EAS Hosting or a similar host), set `OPENAI_API_KEY` on that host, and point the app at it in `app.json`:

```json
["expo-router", { "origin": "https://your-deployed-server.example" }]
```

## Structure

```
app/
  _layout.tsx            Root stack + navigation theme
  solution.tsx           Solution screen (loading, error, full breakdown, save)
  graph.tsx              Graph screen (plot, legend, key points, insights)
  saved/[id].tsx         A saved scan: photo + full solution, delete
  api/solve+api.ts       Server-only API route → OpenAI (photo solving)
  api/quiz+api.ts        Server-only API route → OpenAI (quiz generation)
  api/graph+api.ts       Server-only API route → OpenAI (reading equations to graph)
  quiz/[moduleId].tsx    Quiz run: questions, instant or end-of-quiz feedback, results + review
  learn/[moduleId].tsx   A module's lessons, with progress for the session
  lesson.tsx             One lesson: sections, worked examples, mistakes, quick checks, recap
  api/lesson+api.ts      Server-only API route → OpenAI (lesson writing)
  (tabs)/
    _layout.tsx          Bottom tab bar (5 tabs)
    index.tsx            Dashboard — add a problem (photo / upload / type), quiz shortcut, saved stats, recently saved, topics
    saved.tsx            Saved — search, topic filters, saved scan list, empty states
    learn.tsx            Learn — concepts from saved solutions + modules by subject
    quiz.tsx             Quiz — question count, feedback mode, modules by subject
    settings.tsx         Settings — saved data (delete all), preferences, support
components/
  problem-input-widget.tsx  Dashboard: take photo / upload / type it, then Graph it or Solve
  problem-source.tsx     Shows the problem's photo or typed text on result screens
  solution/              Solution breakdown UI
  quiz/                  Quiz setup card, module sections, question card, results
  graph/                 SVG graph plot with pan and zoom
  lesson/                Lesson content (sections, examples, checks)
  saved-scan-card.tsx    Saved scan row (Dashboard + Saved)
  empty-state.tsx        Empty / coming-soon card
  ui/                    Screen wrapper, AppText, and primitives (Card, Chip, Tag, ProgressBar, Button…)
constants/theme.ts       Light/dark palettes, topic accent colors, spacing, radii
constants/topics.ts      Topic names, icons, colors
constants/quiz-modules.ts  Quiz subjects, modules, and syllabi (shared with the server)
hooks/                   Color scheme, theme, and photo picker hooks
lib/                     Client helpers: image prep, API clients, problem hand-off, saved store + storage, graph math + expression parser, dialogs
server/                  Server-only code (shared OpenAI call, solver and quiz prompts + schemas). Never import from screens
types/                   Solution types (shared with server) and saved scan types
```

Light and dark mode follow the system setting.

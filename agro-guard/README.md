# AgroGuard app

Finds crop pests in photos, videos and live camera views, answers farming questions from a
library of trusted documents, and keeps a record of which treatments worked.

**[Try the live demo](https://agro-guard-eight.vercel.app)**. It needs no account, and has sample photos to try.

![The home page, with a cutworm marked by the pest model](docs/home.jpg)

*Photo: J. Porter, from the Plantwise cutworm factsheet, CC BY-SA 4.0.*

![A photo of a cotton jassid marked "Leafhopper or planthopper 62%"](docs/detection.jpg)

*The jassid is a leafhopper, so the group is right. Scores below 50% are shown as "not sure".
Photo: Surender Dalal, CC BY, from the Plantwise cotton jassid factsheet.*

![An answer about cotton jassids that cites the Plantwise factsheet it came from](docs/assistant.jpg)

## What it does

- **Pest detection.** A YOLOv8 nano model with 33 groups of pests runs in the browser through
  ONNX Runtime. Pictures are not uploaded, and no account is needed. Scores below 50% are shown as "not sure" and raise
  no alert.
- **Farming assistant.** Each question is matched against the document library by meaning and
  by exact words. Gemini then answers from the passages found and cites them. If no passage is
  close enough, the assistant says it does not know, and Gemini is not asked for an answer.
- **Treatment advice.** Written from the same library, with sources, gentlest option first.
  Helpful insects get no treatment advice. Advice for a pest is written once and reused until
  the library changes, for at most two weeks.
- **Field records.** Save a find, note what you tried, and later whether it helped. The app then
  shows how often each kind of treatment worked for you.
- **Library.** All 108 factsheets can be searched and read in the app. The numbers in an answer
  link to them.
- **Sound detection.** Recognises 12 insects. It needs the Python server in
  `src/model-backend` and the weights file `BestAudioModel.pth`, which is not in this
  repository.
- **Crop disease check.** Uses Kindwise crop.health, an outside service. It is not a model
  made by this project.

## Run it

You need Node.js 22, a MongoDB database and a Gemini API key.

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run ingest               # loads library/docs into MongoDB
npm run dev                  # http://localhost:3000
```

Sound detection, optional:

```bash
cd src/model-backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app:app              # set MODEL_BACKEND_URL=http://127.0.0.1:8000
```

## Put it online

The app runs on the free plans of Vercel and MongoDB Atlas.

1. In Vercel, import this repository and set **Root Directory** to `agro-guard`.
2. Under **Environment Variables**, add `GEMINI_API_KEY` and `JWT_SECRET` (long random text),
   then deploy. This first build fails, because there is no database yet.
3. Under **Storage**, add MongoDB Atlas with the free plan and connect it to the project. This
   sets `MONGODB_URI`.
4. Deploy again. The build loads the document library first, then builds the app.

Sound detection and the crop disease check stay hidden until `MODEL_BACKEND_URL` and
`CROP_HEALTH_API_KEY` are set.

Checking a photo needs no session at all. The first question, saved find or request for advice
opens a guest session. Guests are separate from each other and share a daily limit on the AI
features. A guest and everything they saved are deleted after a day, unless they create an
account, which keeps it.

## How it is built

- **Next.js 16, React 19 and Tailwind CSS**, with the API in the same app and MongoDB for storage.
- **Sessions** are signed tokens in a cookie that scripts cannot read.
- **The pest model** runs in a web worker, so the page stays responsive. A photo took about 1.9
  seconds on one test machine.
- **A content security policy** limits pages to the site's own files.
- **Text you save** is checked field by field on the server, and each query is limited to the
  signed-in user.

## The document library

`library/docs` holds 108 factsheets from [Plantwise](https://www.plantwise.org), a programme led
by CABI. Most cover pests and diseases of cotton, rice, vegetables, fruit and pulses in Pakistan,
India, Nepal and Bangladesh. Each file names its authors and links to the original PDF. The
sheets are © CAB International and shared under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and these copies keep that
licence. Photos and contact details were left out.

Most sheets were written between 2011 and 2015. Some of the pesticides they name may no longer be
approved, so the assistant is told to give the country and year with every dose and to ask the
reader to check.

To add a document, put a Markdown file in `library/docs` with this header and run
`npm run ingest`. A document without a source or licence is refused.

```
---
title: Cotton jassid (Pakistan, 2013)
url: https://…
publisher: CABI Plantwise
licence: CC BY-SA 4.0
---
```

`scripts/plantwise_to_md.py` turns Plantwise PDFs into this format.

## How well the search works

`library/test-questions.json` has 42 questions: 32 that the library can answer, two of them in
Urdu (one in Urdu script, one in Roman letters), and 10 that it cannot. `npm run eval` scores the search on them.

| Search | Right document first | Right document in top 4 |
| --- | --- | --- |
| Exact words only | 24 of 32 | 29 of 32 |
| Meaning only | 30 of 32 | 32 of 32 |
| Both, as the app uses | 31 of 32 | 32 of 32 |

The app hands the top 4 documents to Gemini. When nothing in the library is closer than a set
cutoff (0.68), it says it does not know and Gemini is not asked. That cutoff was set on these 42
questions, so it was then checked on 20 new ones in `library/check-questions.json`: 12 the
library can answer and 8 it cannot. It made the right choice on all 20, and the right document
was in the top 4 for all 12. The margin is narrow, so some real questions will be declined.

`npm run eval -- --answers` checks full answers, and compares them with Gemini answering the same
questions without the library:

| | With the library | Gemini alone |
| --- | --- | --- |
| Declines the 10 questions that have no document | 10 of 10 | not checked |
| Answers that cite a source | 32 of 32 | not asked to |
| Replies with a dose that is not in the documents found | 0 of 32 | 21 of 32 |

A dose from Gemini alone is not always wrong, but the reader cannot trace it. These counts do
not prove that every answer is right. No farming expert has checked them.

## Tests

```bash
npm test                     # downloads a MongoDB on first use, or set MONGOMS_SYSTEM_BINARY
npm run typecheck && npm run lint
cd src/model-backend && pip install pytest httpx soundfile && python -m pytest
```

## Known limits

- The image model scores mAP50 0.727 and mAP50-95 0.442 on the 1,329 IP102 validation images, run
  the way the app runs it. These images were also used to choose the weights, so this is not a
  test score.
- It names groups, not species. Most of its higher score over the 102-class model used before
  comes from that: with the older model's answers merged into the same 33 groups, it scores 0.713
  and 0.439.
- Its weakest groups are slug moth caterpillars, meadow moths and whiteflies.
- The library has advice for 13 of the 33 groups. For the others, such as mites, scale insects
  and plant bugs, the app says it has no document.
- The image model is weak on photos unlike its training data. In a check on 236 images from
  the Plantwise factsheets, 45 got a score of 50% or more. By our own reading, 18 of those were in
  the right group, 9 were close relatives of it, and 18 were wrong, some of them diseased fruit or
  leaves with no insect. Treat its answers as a hint.
- The image model knows pests only. It has no class for helpful insects, so it can label a
  ladybird or a bee as a pest.
- The sample photos were picked because the model does something useful with them. They say
  nothing about how accurate it is. The stem borer photo is also in the validation images.
- The treatment results in field records are one person's notes, not a trial.
- The 50% limit for "not sure" was chosen by hand and is not calibrated.
- The weather is for Lahore unless the visitor shares their location or another default is set.

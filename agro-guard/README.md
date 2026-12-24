# AgroGuard app

Finds crop pests in photos, videos and live camera views, and answers farming questions from
a library of trusted documents.

## What it does

- **Pest detection.** A YOLOv8 nano model with 102 pest classes runs in the browser through
  ONNX Runtime. Pictures are not uploaded. Scores below 50% are shown as "not sure" and raise
  no alert.
- **Farming assistant.** Each question is matched against the document library by meaning and
  by exact words. Gemini then answers from the passages found and cites them. If no passage is
  close enough, the assistant says it does not know, and Gemini is not asked for an answer.
- **Treatment advice.** Written from the same library, with sources, gentlest option first.
  Helpful insects get no treatment advice.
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
Urdu, and 10 that it cannot. `npm run eval` scores the search on them.

| Search | Right document first | Right document in top 5 |
| --- | --- | --- |
| Exact words only | 24 of 32 | 29 of 32 |
| Exact words and meaning, as the app uses | not measured yet | not measured yet |

Exact words fail on both Urdu questions, which is what the search by meaning is for. The cutoff
for "I do not know" (0.62) is a first guess until `npm run eval` has been run with a Gemini key.
`npm run eval -- --answers` also checks full answers for citations and for doses that are not in
the documents.

## Tests

```bash
npm test                     # downloads a MongoDB on first use, or set MONGOMS_SYSTEM_BINARY
npm run typecheck && npm run lint
cd src/model-backend && pip install pytest httpx soundfile && python -m pytest
```

## Known limits

- The image model's stored scores are mAP50 0.565 and mAP50-95 0.352. They come from the
  validation set, not a separate test set.
- The image model knows pests only. It has no class for helpful insects, so it can label a
  ladybird or a bee as a pest.
- The 50% limit for "not sure" was chosen by hand and is not calibrated.
- Weather on the dashboard is for Lahore unless another location is set.

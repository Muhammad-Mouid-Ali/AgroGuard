This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details...


## How to run
1. Clone the Repository
git clone <your-repo-url>
cd agro-guard
🌐 2. Setup Frontend (Next.js)
cd src
npm install
npm run dev

Frontend will run on:

http://localhost:3000
🤖 3. Setup Backend (FastAPI + YOLO)
Step 1: Go to backend folder
cd model-backend
Step 2: Create virtual environment
python3 -m venv venv
Step 3: Activate virtual environment
Mac/Linux:
source venv/bin/activate
Windows:
venv\Scripts\activate
Step 4: Install dependencies
pip install "numpy<2"
pip install -r requirements.txt
pip install torch torchvision torchaudio
Step 5: Run backend server
uvicorn app:app --reload

Backend will run on:

http://127.0.0.1:8000
🔗 4. Connect Frontend to Backend

Create a .env.local file inside src/:

NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
✅ 5. Test API

Open in browser:

http://127.0.0.1:8000/latest-pest

Expected response:

{
  "pest": null,
  "confidence": 0
}
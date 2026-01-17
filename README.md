# RealtorFlyer

**AI-powered marketing flyers for Canadian real estate agents in 60 seconds.**

Paste a REALTOR.ca listing URL, get a professional flyer instantly. No design skills required.

[▶️ Watch Demo Video (YouTube)](https://youtu.be/_7CjpVlpmJU)

[🌐 Try it Live: realtorflyer.ca](https://realtorflyer.ca)

[Devpost](https://devpost.com/software/realtorflyer)

---

## About

Built for the [Google DeepMind Gemini Hackathon](https://ai.google.dev/).

RealtorFlyer eliminates the tedious process of manually creating listing flyers. Agents spend 30+ minutes per flyer copying data, downloading photos, and wrestling with Canva. This tool does it all automatically.

## How It Works

1. Paste a REALTOR.ca listing URL
2. App scrapes property details and photos
3. Gemini 3 generates compelling marketing copy
4. Download your print-ready flyer as PDF or image

## Tech Stack

- Next.js 14 / React / TypeScript
- Tailwind CSS
- Supabase (Auth + Database)
- Google Gemini 3 API
- Puppeteer (Web Scraping)
- Vercel (Hosting)

## Getting Started
```bash
git clone https://github.com/[your-username]/realtorflyer.git
cd realtorflyer
npm install
npm run dev
```

Create a `.env.local` file with your API keys:
```
GEMINI_API_KEY=your_key_here
SUPABASE_URL=your_url_here
SUPABASE_ANON_KEY=your_key_here
```

## License

MIT

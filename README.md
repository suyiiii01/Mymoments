# MyMoment — apni khud ki https website ka pura code

Ye package tumhe MyMoment ko **apni website** par chalane ke liye hai — Muse par
depend kiye bina. Design wahi hai jo tumne approve kiya: balanced neutral
Gen-Z look (warm charcoal base, sand accent, clay + sage sirf thoda sa, saaf
font, soft shadows), English UI, ₹49 bundle dikhta hai lekin payment abhi band
hai, downloads free hain. Kahin koi founder ka naam nahi hai.

> **Sabse pehle ek imaandari wali baat:** ek akeli HTML file se ye website
> nahi chal sakti. Photo upload, data save, face matching — in sab ke peeche
> ek **server (backend)** chahiye. Isiliye package mein do hisse hain:
> front end (jo dikhta hai) + backend (jo kaam karta hai). Dono isi package
> mein ready hain. Tumhe sirf host karna hai.

---

## Package mein kya-kya hai

| Folder / file | Kya hai |
|---|---|
| `frontend/` | Ready-made website (HTML/CSS/JS). Bina build kiye seedha host ho jayegi. |
| `backend/server.js` | Pura server — uploads, photographers, events, bookings, likes/follows, face matching. **Zero dependencies**, sirf Node.js 18+ chahiye. |
| `backend/.env.example` | Kaunsi secret settings (API key waghera) kahan dalni hain. |
| `backend/schema.sql` | Data ka SQL structure, jab tum hosted database par jaoge. |
| `frontend-src/` | Design ka original source code (reference ke liye). Launch ke liye zaroori nahi. |
| `reference-muse-version/` | Muse ke andar chalne wala original server code (reference). Tumhari site par `backend/server.js` chalega. |
| `render.yaml` | Render par one-click deploy ki setting (optional). |
| `frontend/netlify.toml`, `frontend/vercel.json` | Sirf Option B ke liye (neeche samjhaya hai). |

Backend khud front end ko bhi serve karta hai, matlab **ek hi deploy = puri
website**. Yahi sabse aasan raasta hai (Option A).

---

## Step 1 — Code GitHub par daalo

1. github.com par login karo (tumhara account ban chuka hai).
2. **New repository** banao, naam rakho `mymoment`. Public ya Private — tumhari
   marzi (Private zyada safe hai).
3. Is package ke **saare files/folders** repo mein upload karo
   (repo page par "uploading an existing file" link se drag-and-drop ho jata hai).
   Dhyaan rahe: `frontend`, `backend`, `README.md` sab repo ke **root** par hon,
   kisi extra folder ke andar nahi.
4. **API key kabhi GitHub par mat daalna.** Key sirf hosting dashboard mein
   jayegi (Step 3).

## Step 2 — Website host karo (Option A: sabse aasan, ek hi jagah)

Render ka free tier iske liye theek hai. (Railway / Fly.io bhi chalenge —
steps lagbhag same hain.)

1. render.com par GitHub se sign up / login karo.
2. **New + → Web Service** → apna `mymoment` repo select karo.
3. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `echo ok` (koi build nahi chahiye)
   - **Start Command:** `node server.js`
   - **Instance Type:** Free
4. **Create Web Service** dabao. 1–2 minute mein tumhe ek link milega,
   jaise `https://mymoment.onrender.com` — yahi tumhari website hai, https ke
   saath. Koi bhi dost is link ko khol sakta hai, QR bhi isi link se banega.
5. Free tier par site kuch der idle rehne par so jati hai; pehla khulna
   30–60 second le sakta hai. Ye normal hai.

> **Storage wali imaandari:** free hosts par server ki disk aksar
> **temporary** hoti hai — redeploy ya restart par uploaded photos/data ud
> sakta hai. Doston ke test ke liye bilkul theek hai. Jab real users aayein,
> to "Production upgrade path" (neeche) follow karke database + photo storage
> alag free services par le jana hoga, ya host ka paid persistent disk lena
> hoga. Pehle test, phir paisa — yahi sahi order hai.

## Step 3 — Face scanning ON karo (API key)

Bina key ke website chalegi, uploads honge, lekin scan karne par saaf error
aayega: "Face matching is not set up yet." Scanner ke liye ek vision AI ki
key chahiye:

1. Kisi OpenAI-compatible vision API ka account banao
   (sabse seedha: platform.openai.com → API keys → Create key.
   Model `gpt-4o-mini` sasta padta hai — ek scan matlab kuch paiso ka kharcha,
   lekin haan, ye **paid** hai, free nahi. Pehle chhota sa balance daal kar test karo.)
2. Render dashboard → tumhari service → **Environment** → ye variables add karo:
   - `VISION_API_KEY` = tumhari key
   - `VISION_MODEL` = `gpt-4o-mini`
   - (`VISION_API_URL` sirf tab badlo jab OpenAI ke alawa koi aur provider use karo)
3. Save karo — service khud restart hogi. Ab scan kaam karega:
   selfie match hogi, sirf 70%+ match wali photos dikhengi, group photo mein
   ho to woh bhi milegi, match na mile to zero photos.

> **Scanner ki imaandari wali kamzori:** abhi matching ek general vision AI
> model karta hai, dedicated face-matching system nahi. Doston ke test ke liye
> theek hai, lekin ek chaalaak banda selfie mein text chhupa kar model ko
> dhokha dene ki koshish kar sakta hai. Jab paisa charge karna shuru karo,
> to pehle proper face-matching API lagana (jaise AWS Rekognition, Azure Face,
> ya koi dedicated face-embedding service) — tabhi privacy ka vaada pakka hoga.

## Step 4 — Apna domain jodo (jab ready ho)

Suggested naam: **getmymoment.in** (abhi khareeda nahi gaya hai — pehle kisi
domain site par check karna ki khaali hai ya nahi; `.in` aam taur par saal ka
kuch sau rupay padta hai).

1. Domain khareedo (GoDaddy, Hostinger, Cloudflare Registrar — kahin se bhi).
2. Render dashboard → service → **Settings → Custom Domains** → apna domain
   add karo. Render tumhe ek DNS record dega (CNAME).
3. Domain wali site ke DNS settings mein wohi record daal do.
4. Kuch ghanto mein `https://getmymoment.in` (ya jo naam lo) live ho jayega,
   https certificate Render khud laga deta hai, free mein.
5. Domain judne ke baad photographer QR naye domain se banao — QR hamesha
   current page ke link se banta hai, isliye purane QR purane link par hi jayenge.

## Option B — Front end alag, backend alag (optional)

Agar front end Netlify/Vercel/GitHub Pages par rakhna hai:

- **Netlify:** site import karo, publish directory `frontend` rakho, aur
  `frontend/netlify.toml` mein `YOUR-BACKEND` ko apne backend ke address se
  badal do (yeh `/actions` aur `/photos` ko backend tak bhejta hai).
- **Vercel:** project import karo, Root Directory `frontend` rakho, aur
  `frontend/vercel.json` mein `YOUR-BACKEND` badal do.
- **GitHub Pages:** yahan proxy/rewrite nahi hota, isliye akela front end
  backend se baat nahi kar payega. GitHub Pages use karna hai to Option A
  wala ek-server wala tareeka hi rakho (backend front end serve karega),
  ya Netlify/Vercel use karo.

## Step 5 — Doston ke saath test (end-to-end checklist)

1. Apni site kholo → **Photographer** tab → apna @username claim karo, QR ready.
2. Event ki private photos upload karo ("People in frame") + kuch no-people
   portfolio shots ("No people — portfolio").
3. QR dost ko bhejo / dikhao. Dost scan kare → tumhari page khule.
4. Dost **Scan & collect** kare → selfie le → sirf usi ki photos aani chahiye,
   % match badge ke saath. Dusre dost ki selfie par uski photos **nahi** aani chahiye.
5. Download free mein hona chahiye (₹49 payment abhi band hai — button
   "Coming soon" dikhayega, yahi sahi hai).
6. Booking form bhar ke dekho — request tumhare studio mein aani chahiye,
   Accept/Decline kaam karna chahiye.
7. Like / Follow karke counts badalte dekho.

Sab tick ho jaye to samjho website ready hai public test ke liye.

## Apne computer par chalana ho to

```bash
cd backend
node server.js
# http://localhost:3000 kholo
# Face scan ke liye: VISION_API_KEY=sk-... node server.js
```

Data `backend/data/` mein save hota hai (`db.json` + `uploads/`).
Fresh start chahiye to server band karke `data` folder delete kar do.

## Production upgrade path (jab real users aayein)

1. **Database:** Supabase ya Neon (free Postgres) → `backend/schema.sql` chalao,
   phir `server.js` ke data hisse ko SQL queries se badlo.
2. **Photo storage:** Supabase Storage / Cloudinary / Cloudflare R2 (free tiers
   hain) → uploads wahan bhejo, `photos.blob_key` mein key save karo.
3. **Face matching:** dedicated face API (upar wali note dekho).
4. **Payment:** ₹49 bundle ke liye Razorpay jaisa gateway; tab tak button
   "Coming soon" hi rahega aur downloads free rahenge — jaise decide hua tha.
5. **Login/security:** abhi photographer studio usi device se khulta hai jis
   par page bana tha (owner key browser mein rehti hai). Real launch par
   proper login (email/OTP) lagana hoga.

## Ek line mein summary

GitHub par code daalo → Render par `backend` deploy karo → `VISION_API_KEY`
add karo → link doston ko bhejo → jab ready ho, domain jod do.
Website tumhari, code tumhara, control tumhara.

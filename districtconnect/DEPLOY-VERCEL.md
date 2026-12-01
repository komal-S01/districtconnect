# Deploying DistrictConnect on Vercel

The frontend is served as a static site and the Express API runs as one
serverless function (`api/index.js`). Uploaded photos and PDFs are stored in
MongoDB (GridFS), because Vercel has no permanent disk.

## 1. Create a free MongoDB Atlas database
1. Sign up at https://www.mongodb.com/cloud/atlas and create a free M0 cluster
   (choose the Mumbai region if you are in India).
2. Database Access: add a user with a password.
3. Network Access: add `0.0.0.0/0` (Vercel's IP addresses change).
4. Connect > Drivers: copy the connection string and add the database name, e.g.
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/districtconnect`

## 2. Load the sample data (once, from your computer)
    cd server
    npm install
    # Windows PowerShell:  $env:MONGO_URI="mongodb+srv://..."; npm run seed
    # macOS / Linux:       MONGO_URI="mongodb+srv://..." npm run seed
Then sign in with admin@districtconnect.local / Admin@123 and change the password.

## 3. Put the code on GitHub
Create an empty repository and push this folder to it.

## 4. Import into Vercel
1. https://vercel.com/new > import the repository.
2. Framework Preset: Other. Root Directory: leave as the repository root.
   (Build settings come from vercel.json.)
3. Environment Variables:
   - MONGO_URI      = your Atlas connection string
   - JWT_SECRET     = a long random string
                      (generate: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
   - JWT_EXPIRES_IN = 8h
   - CLIENT_URL     = https://your-project.vercel.app  (add after the first deploy)
   - NODE_ENV       = production
   Leave VITE_API_URL unset: the site and API share one domain.
4. Deploy. Check https://your-project.vercel.app/api/health returns {"status":"ok"}.

## Limits to know
- Vercel accepts at most 4.5 MB per request, so each upload is limited to
  4 MB and several files sent together must stay under about 4.5 MB in total.
- The "delayed project" check runs at most once an hour, when the API is used.
- The sign-in rate limit is kept per server instance, so it is looser than locally.

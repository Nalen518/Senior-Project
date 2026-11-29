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

Open [http://localhost:3001](http://localhost:3001) with your browser to see the result. The backend API runs on port 3000. If it runs elsewhere, set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` (see `.env.example`).

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deployment (AWS EC2)

The site runs on an Ubuntu 24.04 EC2 virtual machine. `next start` listens on `127.0.0.1:3000` as the systemd service `mindmeter`, and Caddy serves it over HTTPS.
`NEXT_PUBLIC_API_URL` in `.env.local` on the VM holds the Railway API address. It is built into the app, so rebuild after changing it.

To update the site, run on the VM:

```bash
cd ~/Senior-Project && git pull --ff-only
cd frontend && npm ci && npm run build && sudo systemctl restart mindmeter
```

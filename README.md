# Following — Instagram without the algorithm

Only posts from accounts you follow, newest first. No Reels tab, no Explore,
no "Suggested for you", no sponsored posts. You can still use stories, DMs,
profiles, likes and comments.

## How it works
The app opens Instagram's own mobile website at `instagram.com/?variant=following`,
Instagram's built-in chronological Following feed, inside a WebView.
`filter.js` runs inside the page and:
- keeps every visit to the home page on the Following feed (logo, Home button, back button)
- hides the Reels and Explore buttons and blocks those pages
- hides any post labelled Suggested for you / Sponsored / Paid partnership

You log in on Instagram's own login page. The app never sees or stores your password.

## Run it on your iPhone (no Mac needed)
1. Install Node.js (nodejs.org) on your computer and the **Expo Go** app on your phone.
2. In this folder: `npm install`, then `npx expo install --fix`
3. `npx expo start`, then scan the QR code with your iPhone camera.

## Install it as a real app
`npx eas-cli@latest build --platform ios` builds it in the cloud. This needs an Apple
Developer account ($99/yr), or use `--profile preview` for Android, which is free.

## Limits
- Instagram's Following feed shows only roughly the last 30 days of posts.
- If Instagram changes its website, a filter may stop working. Labels and URLs are
  listed at the top of `filter.js`, so they're easy to update.
- This is for personal use. Apple and Instagram may not accept an app that wraps
  Instagram on the App Store.

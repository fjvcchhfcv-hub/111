# Vibe: YouTube + Instagram style app

One Expo (React Native) codebase for **iOS, Android and web**, plus a Node/Postgres backend with realtime chat.

## Features

- Sign up / log in with **email or phone number** (one-time code), log out (revokes the session), log out of all devices
- **Posts**: photos and long videos, with a home feed (Following / Explore)
- **Reels**: full-screen vertical video feed, tap to pause
- **Stories**: 24-hour photo/video stories, viewer with auto-advance, "seen" rings, owner can list viewers
- **Follow, like, comment, save, share** (share to a user as a DM, or via the system share sheet)
- **Remix**: record or pick a video in response to any video; remixes are linked to the original
- **Views, likes, shares, comments, saves, remixes** tracked per post; owners see an insights page
- **Direct messages** over WebSocket: realtime delivery, typing indicator, read receipts, shared posts inside chats
- **Profiles**: avatar, bio, counts, post grid, saved tab, edit profile, user search

## Run it

Needs Node 20.6+ and Docker (or any Postgres 14+).

```bash
# 1. Database
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env        # set JWT_SECRET and OTP_SECRET
npm install
npm run db:init             # applies sql/schema.sql
npm run dev                 # http://localhost:4000

# 3. App (new terminal)
cd app
cp .env.example .env        # set EXPO_PUBLIC_API_URL (see below)
npm install
npx expo install --fix      # aligns package versions to your Expo SDK
npx expo start              # press w for web, i for iOS, a for Android, or scan the QR with Expo Go
```

`EXPO_PUBLIC_API_URL` must be reachable from the device: `http://localhost:4000` for web/iOS simulator,
`http://10.0.2.2:4000` for the Android emulator, `http://<your LAN IP>:4000` for a real phone.

In dev (`DEV_RETURN_OTP=true`) the login code is shown on screen and printed in the server log, so no SMS or email setup is needed to try it.

Optional: install `ffmpeg` on the server to get video thumbnails.

## Layout

```
backend/
  sql/schema.sql         tables and indexes
  src/index.js           Express app + WebSocket server
  src/auth.js            OTP, JWT sessions, auth middleware
  src/upload.js          multipart uploads, thumbnails
  src/ws.js              realtime push (messages, typing, read)
  src/routes/            auth, users, posts, stories, messages
app/
  App.js                 navigation (tabs + stack)
  src/api.js             fetch client, token storage
  src/screens/           Login, Feed, Reels, Upload, Profile, Post, Comments, Chat, ChatList, Search, EditProfile
  src/components/        PostCard, StoriesBar, VideoPlayer, ShareModal, Avatar, usePostActions
```

## API summary

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/logout`, `POST /auth/logout-all` |
| Me | `GET/PATCH /me`, `POST /me/avatar`, `GET /me/saved` |
| Users | `GET /users/search?q=`, `GET /users/:username`, `GET /users/:username/posts`, `POST/DELETE /users/:id/follow` |
| Posts | `POST /posts` (file, caption, kind, remix_of), `GET /feed`, `GET /reels`, `GET/DELETE /posts/:id`, `GET /posts/:id/remixes`, `GET /posts/:id/stats` |
| Engagement | `POST /posts/:id/view`, `POST/DELETE /posts/:id/like`, `POST/DELETE /posts/:id/save`, `POST /posts/:id/share`, `GET/POST /posts/:id/comments`, `DELETE /comments/:id` |
| Stories | `POST /stories`, `GET /stories`, `POST /stories/:id/view`, `GET /stories/:id/viewers` |
| Chat | `GET/POST /conversations`, `GET/POST /conversations/:id/messages`, `POST /conversations/:id/read`, WebSocket `/ws?token=` |

## Before going to production

This is a working foundation, not a finished product. Things you will want to add:

- **Send real OTPs**: implement `sendOtp` in `backend/src/auth.js` (Twilio, MSG91, SES, etc.) and set `DEV_RETURN_OTP=false`.
- **Media pipeline**: uploads currently go to local disk. Move to S3/R2 with presigned uploads, transcode to HLS (ffmpeg or a managed service), and put a CDN in front.
- **Recommendations**: the feed is chronological and reels are newest-first. A ranking step (watch time, likes, follows) is the next big piece.
- **Moderation and abuse controls**: reporting, blocking, rate limits per IP/user, content review for uploads.
- **Push notifications** (Expo Notifications) for messages, likes, follows.
- **Account deletion and privacy** flows (required by the app stores) and a privacy policy.
- **Scale**: counts are computed with subqueries, which is fine early on. Denormalize counters or add caching when traffic grows. Run multiple API instances behind Redis pub/sub for WebSockets.
- **Tests**: there are none yet.

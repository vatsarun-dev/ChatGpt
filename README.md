# ChatGpt

## Local development

1. Install dependencies with `npm install` in both `server` and `client`.
2. Create `server/.env` with the backend variables listed below. Use a local or development MongoDB, set `FRONTEND_URL=http://localhost:5173`, and set `NODE_ENV=development`.
3. In `server`, run `npm run build` and then `npm start`. Rebuild and restart after backend changes.
4. In `client`, run `npm run dev` and open the URL Vite prints. The client defaults to `http://localhost:5000` for the API. If you change the backend port, set `VITE_API_URL` in `client/.env.local`.

## Chat API

Send an access token in the `Authorization: Bearer <token>` header.

- `POST /api/person1/chat` accepts a JSON body with a `message` string and an optional `conversationId`. A successful request streams the reply as server-sent events and returns the conversation ID in the `X-Conversation-Id` header.
- `GET /api/person1/conversations` lists the signed-in user’s conversations, most recently updated first.
- `GET /api/person1/conversations/:conversationId/messages` returns the visible transcript for a conversation owned by the signed-in user.

## Deployment configuration

The backend needs these environment variables in the hosting service:

- `MONGOURL`: MongoDB connection string for the deployed database.
- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`: separate signing secrets.
- `OPENROUTER_API_KEY`: an active OpenRouter API key. For a provider `401 User not found`, check that the key is valid in the backend host's environment settings; if it is, retry in case of a provider outage.
- `TVLY_API_KEY`: an active Tavily API key for the assistant’s web search tool.
- `FRONTEND_URL`: the deployed frontend's origin (for example, `https://your-app.example.com`), with no API path.
- `NODE_ENV=production`
- `PORT`: set by most hosts automatically; the server defaults to `5000`.

For Render, set the backend root directory to `server`, build command to `npm install && npm run build`, and start command to `npm start`. Configure the variables above in the backend service's environment settings; do not put secrets in the frontend or commit them.

For the frontend, set `VITE_API_URL` to the backend origin (for example, `https://your-api.onrender.com`). Vite reads this at build time, so rebuild/redeploy the frontend after changing it. The client adds `/api` automatically.

The frontend and backend must use the same deployed backend service, and that service must use the same `MONGOURL` for both registration/login and chat requests. Users created against a local MongoDB are not automatically present in the deployed database; register or sign in against the deployed app.

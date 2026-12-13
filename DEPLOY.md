# Cloud demo

Keep the existing sharded MongoDB cluster for the local assignment. The cloud demo uses a separate Atlas database and does not replicate that topology.

1. Push this repository to a private GitHub repo. Never commit Backend/.env, data folders or screenshots.
2. Create an Atlas demo cluster and a database user with readWrite on UniversityDB. Keep the connection string in Render only. Allow Render's regional outbound IP ranges in Atlas. For optional seed data, temporarily allow your IP, connect Compass to the new Atlas cluster and run demo.mongosh.js in that connection's shell. Remove your temporary IP afterwards.
3. In Render select New > Blueprint, connect the repo, and use render.yaml. Set MONGODB_URI to the Atlas driver URI. For FRONTEND_ORIGIN initially use https://pending.invalid until Vercel assigns a domain. Check the Render service's Connect > Outbound IPs and update Atlas if needed, then redeploy. Check /api/health.
4. Import the same repository in Vercel at its root. Set RENDER_API_URL to the HTTPS onrender.com service URL. The build publishes dist only. Do not put the database URI or dashboard token on Vercel.
5. Set FRONTEND_ORIGIN in Render to the exact production Vercel origin without a trailing slash and redeploy. Use the generated Render DASHBOARD_TOKEN in the staff dialog. Refresh to clear it. Use synthetic data only. This shared credential is for a classroom demo.
6. Check the live directory and add, edit and remove a temporary test student. For local use keep running npm run dev with your local cluster.

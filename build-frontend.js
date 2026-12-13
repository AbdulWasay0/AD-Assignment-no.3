// Copy only the website into Vercel's public directory.
const fs = require("node:fs");
const origin = new URL(process.env.RENDER_API_URL);
if (origin.protocol !== "https:" || !origin.hostname.endsWith(".onrender.com")) {
    throw new Error("Set RENDER_API_URL to the HTTPS Render service URL.");
}

fs.mkdirSync("dist", { recursive: true });
for (const file of ["index.html", "style.css", "script.js", "campus.svg"]) {
    fs.copyFileSync("Frontend/" + file, "dist/" + file);
}
fs.writeFileSync("dist/config.js", "window.API_ORIGIN = " + JSON.stringify(origin.origin) + ";\n");

// ==========================================
// 1. Load Environment Variables
// ==========================================

require("dotenv").config();


// ==========================================
// 2. Import Required Modules
// ==========================================

const express = require("express");
const path = require("node:path");
const cors = require("cors");

const connectDB = require("./config/db");
const studentRoutes = require("./routes/studentRoutes");


// ==========================================
// 3. Create Express Application
// ==========================================

const app = express();

const PORT = Number(process.env.PORT) || 3000;


// ==========================================
// 4. Middleware Configuration
// ==========================================

// Render serves the API publicly. Local development stays on loopback.
const hosted = process.env.RENDER === "true" || process.env.NODE_ENV === "production";
const host = hosted ? "0.0.0.0" : "127.0.0.1";
const allowedOrigins = hosted
    ? [process.env.FRONTEND_ORIGIN].filter(Boolean)
    : ["http://localhost:5500", "http://127.0.0.1:5500"];
app.use(cors({ origin: allowedOrigins }));

// Parse incoming JSON data
app.use(express.json());


// ==========================================
// 5. Serve only the public frontend, alongside the API.
const frontend = path.join(__dirname, "../Frontend");
app.use(express.static(frontend));
app.get("/Frontend/index.html", (req, res) => res.redirect("/"));

// ==========================================
// 6. API 1 - Database Health Check
// ==========================================

app.get("/api/health", async (req, res) => {

    try {

        const database = req.app.locals.db;

        await database.command({ ping: 1 });

        res.status(200).json({
            status: "Healthy",
            database: "Connected",
            databaseName: database.databaseName
        });

    } catch (error) {

        res.status(503).json({
            status: "Unhealthy",
            database: "Disconnected"
        });

    }

});


// ==========================================
// 7. Student API Routes
// ==========================================

function requireAccess(req, res, next) {
    if (!hosted) return next();

    res.set("Cache-Control", "no-store");
    const secret = process.env.DASHBOARD_TOKEN;
    if (!secret || req.get("Authorization") !== "Bearer " + secret) {
        return res.status(401).json({ message: "Enter the dashboard access token." });
    }
    next();
}

app.use("/api/students", requireAccess, studentRoutes);


// ==========================================
// Express 5 forwards rejected async requests here.
app.use((error, req, res, next) => {
    if (error.code === 11000) {
        return res.status(409).json({ success: false, message: "Student ID already exists" });
    }
    if (error.status === 400 || error.status === 413) {
        return res.status(error.status).json({ success: false, message: "Invalid or oversized JSON" });
    }
    const offline = error.name.startsWith("MongoNetwork") || error.name.includes("ServerSelection");
    res.status(offline ? 503 : 500).json({
        success: false,
        message: offline ? "Database unavailable" : "Request failed"
    });
});

// 8. Start Backend Server
// ==========================================

async function startServer() {

    try {

        if (hosted && (process.env.DASHBOARD_TOKEN || "").length < 32) {
            throw new Error("Set a random DASHBOARD_TOKEN of at least 32 characters.");
        }
        // Establish MongoDB connection
        const database = await connectDB();

        // Make database accessible to all routes
        app.locals.db = database;

        // Start Express server
        app.listen(PORT, host, (error) => {
            if (error) {
                if (error.code === "EADDRINUSE") {
                    console.error(`Port ${PORT} is busy. Stop the previous backend, then run npm run dev again.`);
                } else {
                    console.error("Server startup failed:", error.message);
                }
                process.exit(1);
            }

            console.log("================================");
            console.log("Student Management System");
            console.log("================================");

            console.log(hosted ? "Render API listening on " + PORT : `Dashboard: http://127.0.0.1:${PORT}`);
            console.log(`Database: ${database.databaseName}`);
            console.log(hosted ? "API ready" : "Frontend and API ready");

            console.log("================================");

        });

    } catch (error) {

        console.error("Server startup failed:", error.message);

        process.exit(1);

    }

}


// Execute server startup function
if (require.main === module) startServer();
module.exports = app;
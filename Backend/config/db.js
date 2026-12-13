// Import MongoDB Client
const { MongoClient } = require("mongodb");

// Create MongoDB Client
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

// Connect to Database
async function connectDB() {
    try {
        await client.connect();

        const database = client.db(process.env.DB_NAME);

        await database.command({ ping: 1 });

        console.log("MongoDB Connected Successfully");

        return database;

    } catch (error) {
        console.error("Database Connection Failed:", error.message);
        throw error;
    }
}

// Export function
module.exports = connectDB;
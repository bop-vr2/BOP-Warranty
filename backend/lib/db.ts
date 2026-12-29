import mysql from "mysql2/promise";
import dotenv from "dotenv";
import path from "path";

// Load .env from the root directory
dotenv.config({ path: path.join(__dirname, "../.env") });

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
    console.error("DATABASE_URL is not defined in environment variables");
} else {
    console.log("DATABASE_URL loaded:", DATABASE_URL.substring(0, 20) + "...");
}

export const pool = mysql.createPool({
    uri: DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    },
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

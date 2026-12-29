import mysql from "mysql2/promise";
import dotenv from "dotenv";
import path from "path";

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;

async function testConnection() {
    if (!DATABASE_URL) {
        console.error("❌ DATABASE_URL is not defined in .env");
        return;
    }

    console.log("🔍 Testing connection to:", DATABASE_URL.split('@')[1] || DATABASE_URL);

    try {
        const connection = await mysql.createConnection({
            uri: DATABASE_URL,
            ssl: {
                rejectUnauthorized: false
            }
        });

        console.log("✅ Successfully connected to the database!");
        
        const orderNo = "047-1MO-050-AOB";
        console.log(`🧪 Calling CALL vr2.AICIQI_JSON_3('${orderNo}', 0)...`);
        
        const [rows]: any = await connection.query("CALL vr2.AICIQI_JSON_3(?, ?)", [orderNo, 0]);
        
        if (rows && rows[0] && rows[0][0]) {
            console.log("✅ Data found for order!");
            const firstRow = rows[0][0];
            const rawJson = firstRow.AICIQI_JSON_3 || firstRow.result_json || firstRow;
            console.log("📊 Sample Data (keys):", Object.keys(typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson));
        } else {
            console.warn("❌ No data found for this order number in the production database.");
        }

        await connection.end();
        console.log("👋 Connection closed.");
    } catch (error) {
        console.error("❌ Connection failed:");
        console.error(error);
    }
}

testConnection();

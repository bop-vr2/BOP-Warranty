
const mysql = require('mysql2/promise');
require('dotenv').config();

async function test() {
    console.log("DATABASE_URL:", process.env.DATABASE_URL);
    try {
        const connection = await mysql.createConnection({
            uri: process.env.DATABASE_URL,
            ssl: { rejectUnauthorized: false }
        });
        console.log("Connected successfully");
        
        const orderNo = '045-3WE-49-ALB';
        console.log(`Testing procedures for orderNo: ${orderNo}`);

        const [rows1] = await connection.query('CALL vr2.sp_war_buyer(?)', [orderNo]);
        console.log("sp_war_buyer result:", rows1[0]);

        const [rows2] = await connection.query('CALL vr2.WAR_Year_Order(?)', [orderNo]);
        console.log("WAR_Year_Order result:", rows2[0]);

        await connection.end();
    } catch (err) {
        console.error("Connection failed or query error:", err);
    }
}

test();

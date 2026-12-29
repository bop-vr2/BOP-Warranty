const mysql = require('mysql2/promise');
require('dotenv').config();

async function test() {
    const connectionUrl = process.env.DATABASE_URL;
    if (!connectionUrl) {
        console.error("DATABASE_URL is not defined in .env");
        return;
    }

    try {
        console.log("Connecting to MySQL with mysql2...");
        const connection = await mysql.createConnection({
            uri: connectionUrl,
            ssl: {
                rejectUnauthorized: false
            }
        });
        console.log("Connected successfully!");

        console.log("Calling CALL vr2.sp_war_buyer('044-5FR-32-AOB')...");
        const [rows1] = await connection.execute("CALL vr2.sp_war_buyer('044-5FR-32-AOB')");
        console.log("sp_war_buyer Result:", JSON.stringify(rows1[0], null, 2));

        console.log("Calling CALL vr2.WAR_Year_Order('044-5FR-32-AOB')...");
        const [rows2] = await connection.execute("CALL vr2.WAR_Year_Order('044-5FR-32-AOB')");
        console.log("WAR_Year_Order Result:", JSON.stringify(rows2[0], null, 2));

        console.log("Calling CALL vr2.sp_war_json_parameter('044-5FR-32-AOB', 2, 0)...");
        const [rows3] = await connection.execute("CALL vr2.sp_war_json_parameter('044-5FR-32-AOB', 2, 0)");
        console.log("sp_war_json_parameter Result:", JSON.stringify(rows3[0], null, 2));

        await connection.end();
    } catch (error) {
        console.error("MySQL Error:", error);
    }
}

test();

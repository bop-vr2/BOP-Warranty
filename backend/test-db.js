const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

async function test() {
    const DATABASE_URL = process.env.DATABASE_URL;
    if (!DATABASE_URL) {
        console.error("DATABASE_URL is not defined in .env");
        return;
    }

    const prisma = new PrismaClient({
        datasources: {
            db: {
                url: DATABASE_URL,
            },
        },
    });

    try {
        console.log("Testing DB connection with SELECT 1...");
        const result = await prisma.$queryRaw`SELECT 1 as result`;
        console.log("Result received:", JSON.stringify(result, null, 2));
    } catch (error) {
        console.log("FULL ERROR OBJECT:");
        console.dir(error, { depth: null });
    } finally {
        await prisma.$disconnect();
    }
}

test();

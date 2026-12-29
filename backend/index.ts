import express from "express";
import cors from "cors";
import path from "path";
import axios from "axios";
import { PrismaClient } from "@prisma/client";
import { procedureRouter } from "./routes/procedureRoutes";
import { appscriptRouter } from "./routes/appscriptRoutes";


const prisma = new PrismaClient();
const app = express();

const allowedOrigins = [
  "http://localhost:4444","https://bop.vr2.in","http://localhost:5555","https://festwarranty.vr2.in","https://bop-warranty.vr2.in","http://localhost:3010","http://localhost:5173","https://client-bop.vercel.app"
];

app.use(
  cors({
    origin: function (origin, callback) {
      const allowAll = !origin || allowedOrigins.includes(origin);
      if (allowAll) {
        callback(null, true);
      } else {
        console.error("Blocked by CORS:", origin);
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  })
);

app.use(express.json());

app.use("/api/procedure", procedureRouter);

app.get("/check", (req, res) => {
  return res.json({
    message: "Running",
    platform: process.env.VERCEL ? "Vercel (Serverless)" : "Railway (Persistent)"
  });
});

app.use("/api/appscript", appscriptRouter);



app.get("/checkHost", (req, res) => {
  const dbUrl = process.env.DATABASE_URL || "";
  return res.json({
    server: process.env.NODE_ENV === "development" ? "Development" : "Production",
    database: dbUrl.includes(":24696") ? "PROD (24696)" : "DEV (18329)",
    db_env_flag: dbUrl.includes(":24696") ? 0 : 1
  });
});


if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 7010;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;

import { Request, Response } from "express";
import axios from "axios";
import { pool } from "../lib/db";

const APPSCRIPT_URL = "https://script.google.com/macros/s/AKfycbzPpk97fQo70C7jUPsNddulOLhFH_K7a7EPjUKt2-JMd0-JbtRFr_WyDZoyiQ1zm_3gBw/exec";
export const generatePDF = async (req: Request, res: Response) => {
    try {
        const reqStart = Date.now();
        const { orderNo, sub_bu = 0, docType = 'WAR' } = req.body;

        // Auto-detect environment based on DATABASE_URL
        // Prod port: 24696, Dev port: 18329
        // User mapping: 0 = Prod, 1 = Dev
        const dbUrl = process.env.DATABASE_URL || "";
        const detectedEnv = dbUrl.includes(":24696") ? 0 : 1;

        // Use provided env_production if present, otherwise use detected
        const env_production = req.body.env_production !== undefined ? Number(req.body.env_production) : detectedEnv;

        console.log(`[ENV] Database: ${dbUrl.includes(":24696") ? "PROD" : "DEV"} | flag: ${env_production}`);

        if (!orderNo) {
            return res.status(400).json({
                success: false,
                message: "orderNo is required",
            });
        }

        let warrantyRegisterPromise: Promise<unknown> | null = null;
        let payload: any = null;

        if (['AI', 'ADV', 'CI', 'QU'].includes(docType)) {
            // 1️⃣ Direct Call to Advance Invoice Procedure
            // User requested to use 0 for template fetching regardless of actual environment
            console.log(`[ADV/AI] Fetching data directly for: ${orderNo} | Forced template env: 0`);
            const [rows]: any = await pool.query('CALL vr2.AICIQI_JSON_3(?, ?)', [orderNo, 0]);
            console.log(`[DB] AICIQI_JSON_3 returned ${rows[0]?.length || 0} rows`);

            // rows[0] is the result of the CALL procedure
            const firstRow = rows[0] && rows[0][0];

            if (firstRow) {
                console.log("[DB] First row keys:", Object.keys(firstRow));
                // Determine if result is JSON string or object (handling different procedure return keys)
                const rawJson = firstRow.AICIQI_JSON_3 || firstRow.result_json || firstRow;
                payload = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
                console.log("[DB] Payload parsed successfully");
            } else {
                console.warn(`[DB] No data found for orderNo: ${orderNo} in this database`);
                throw new Error("No data found for Advance Invoice in database");
            }

            if (!payload.parameters) payload.parameters = {};
            payload.parameters.docType = 'ADV';

        } else {
            // 1️⃣ Direct Call to Warranty Procedures in Parallel
            console.log(`[WAR] Fetching data directly for: ${orderNo}`);
            const [
                [warRes],
                [userRes],
                [paramRes]
            ]: any = await Promise.all([
                pool.query('CALL vr2.WAR_Year_Order(?)', [orderNo]),
                pool.query('CALL vr2.sp_war_buyer(?)', [orderNo]),
                pool.query('CALL vr2.sp_war_json_parameter(?, ?, ?)', [orderNo, sub_bu, env_production])
            ]);

            // For CALL, res[0] is the array of results
            const warData = warRes && warRes[0] ? warRes[0] : [];
            const userData = userRes && userRes[0] ? userRes[0] : [];
            const paramData = paramRes && paramRes[0] ? paramRes[0] : [];

            // Unwrap parameters (they come inside result_json from the procedure)
            const firstParamRow = paramData && paramData[0];
            let parameters: any = {};
            if (firstParamRow) {
                const rawParam = firstParamRow.result_json || firstParamRow;
                parameters = typeof rawParam === 'string' ? JSON.parse(rawParam) : rawParam;
            }

            console.log(">>> DEBUG: sub_bu received:", req.body.sub_bu);
            console.log(">>> DEBUG: sub_bu used:", sub_bu);
            console.log(">>> DEBUG: Fetched Parameters (Template URL):", parameters?.DOC_template_url);

            // Merge with incoming form data from frontend if provided
            const dbOneToOne = userData && userData[0] ? userData[0] : {};
            const one_to_one = {
                ...dbOneToOne,
                ...req.body // Spread the whole body to capture serialNumber, clientDetails, etc.
            };

            payload = {
                one_to_one,
                list: warData,
                parameters: parameters,
                img_qr: [],
            };

            payload.parameters.docType = 'WAR';

            // 1.1️⃣ Save to bop_Y.warranty_register in parallel with Apps Script call
            const { address, fullName, city, pincode, state, modelNumber, serialNumber, warranty } = req.body;
            console.log(`[DB SAVE] Registering warranty for: ${fullName} at ${city}`);
            warrantyRegisterPromise = pool.query(
                'INSERT INTO bop_Y.warranty_register (Address, FullName, city, pincode, state, model_number, serial_number, invoice_number, warranty_years) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [address, fullName, city, pincode, state, modelNumber, serialNumber, orderNo ?? null, warranty ?? null]
            ).catch((dbErr: any) => {
                console.error(">>> DB SAVE FAILED (warranty_register):", dbErr.message);
            });
        }


        // Common payload enrichment
        if (!payload.parameters) payload.parameters = {};
        payload.parameters.env_production = env_production;
        payload.parameters.orderNo = orderNo;
        if (!payload.img_qr) payload.img_qr = [];

        if (payload.parameters.docType === 'WAR') {
            const subFolder = Number(sub_bu) === 2 ? "INVERTER" : "BATTERY";
            payload.parameters.warranty_folder = `WARRANTY/${subFolder}`;
        }

        console.log(`[${docType}] Direct Relay to Apps Script for: ${orderNo}`);
        console.log(">>> DEBUG: Payload Parameters:", JSON.stringify(payload.parameters, null, 2));
        console.log(">>> DEBUG: Payload Structure:", {
            docType,
            orderNo,
            keys: Object.keys(payload),
            listCount: payload.list?.length || 0,
            hasParameters: !!payload.parameters
        });
        console.log(">>> DEBUG: One-to-One Sample:", JSON.stringify(payload.one_to_one, null, 2).substring(0, 300) + "...");

        // 2️⃣ Relay JSON to Google Apps Script (in parallel with warranty_register insert if any)
        const appscriptStart = Date.now();
        const [appscriptResponse] = await Promise.all([
            axios.post(APPSCRIPT_URL, payload, {
                headers: { "Content-Type": "application/json" },
                timeout: 60000,
            }),
            warrantyRegisterPromise ?? Promise.resolve(),
        ]);
        console.log(`[TIMING] Apps Script took ${Date.now() - appscriptStart}ms | Total ${Date.now() - reqStart}ms`);

        console.log("Apps Script Response:", appscriptResponse.status, appscriptResponse.data);

        // 3️⃣ Final Result relay to frontend
        const responseData = appscriptResponse.data;
        if (responseData.success || responseData.result === 'success') {
            return res.status(200).json({
                success: true,
                message: "PDF Generated Successfully",
                data: responseData
            });
        } else {
            console.error(">>> APPS SCRIPT FAILED:", responseData);
            const errMsg =
                responseData?.error ||
                responseData?.message ||
                (typeof responseData === "string" ? responseData.slice(0, 200) : null) ||
                "Apps Script rejected the request";
            return res.status(200).json({
                success: false,
                message: errMsg,
                data: responseData
            });
        }

    } catch (error: any) {
        console.error("Simplified PDF Generation Error:", error.message);
        if (error.response) {
            console.error("Apps Script Error Response:", error.response.status, error.response.data);
        }
        return res.status(500).json({
            success: false,
            message: "Failed to generate PDF",
            error: error.message,
            details: error.response?.data || null
        });
    }
};

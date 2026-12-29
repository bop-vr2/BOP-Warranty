
import { Request, Response } from "express";
import { pool } from "../lib/db";

export const getWarranty = async (req: Request, res: Response) => {
    const buyerCode = req.query.orderNo;
    console.log("Received orderNo for warranty:", buyerCode);
    try {
        const [rows]: any = await pool.query('CALL vr2.WAR_Year_Order(?)', [buyerCode]);
        // MySQL returns an array of arrays for CALL statements, the 1st one is our result
        return res.status(200).json({ message: 'Registered Successfully.', result: rows[0] });
    }
    catch (error: any) {
        console.error("MySQL getWarranty Error:", error);
        res.status(500).json({ message: "Server error", error: error.message || error });
    }
}

export const getUserDetails = async (req: Request, res: Response) => {
    const buyerCode = req.query.orderNo;

    try {
        const [rows]: any = await pool.query('CALL vr2.sp_war_buyer(?)', [buyerCode]);
        return res.status(200).json({ message: 'Registered Successfully.', result: rows[0] });
    }
    catch (error: any) {
        console.error("MySQL getUserDetails Error:", error);
        res.status(500).json({ message: "Server error", error: error.message || error });
    }
}

export const getJsonParameter = async (req: Request, res: Response) => {
    const buyerCode = req.query.orderNo;
    const sub_bu = req.query.sub_bu || 0;
    const env_production = req.query.env_production || 0;

    try {
        const [rows]: any = await pool.query('CALL vr2.sp_war_json_parameter(?, ?, ?)', [buyerCode, sub_bu, env_production]);
        return res.status(200).json({ message: 'Registered Successfully.', result: rows[0] });
    }
    catch (error: any) {
        console.error("MySQL getJsonParameter Error:", error.message);
        res.status(500).json({ message: "Server error", error: error.message });
    }
}

export const getAdvanceInvoiceData = async (req: Request, res: Response) => {
    const orderNo = req.query.orderNo;
    const env_production = req.query.env_production || 0;

    try {
        const [rows]: any = await pool.query('CALL vr2.AICIQI_JSON_3(?, ?)', [orderNo, env_production]);
        return res.status(200).json({ message: 'Fetched Successfully.', result: rows[0] });
    }
    catch (error: any) {
        console.error("MySQL getAdvanceInvoiceData Error:", error.message);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const getCityState = async (req: Request, res: Response) => {
    const pincode = req.query.pincode;

    try {
        const [rows]: any = await pool.query('CALL vr2.GiveCityState(?)', [pincode]);
        if (rows?.[0]?.length > 0) {
            return res.status(200).json({ message: 'Fetched Successfully.', result: rows[0] });
        }
    } catch (error: any) {
        console.warn("MySQL getCityState fallback (procedure unavailable):", error.message);
    }

    try {
        const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
        const data: any = await response.json();
        const postOffice = data?.[0]?.PostOffice?.[0];
        if (postOffice) {
            return res.status(200).json({
                message: 'Fetched Successfully.',
                result: [{ city: postOffice.District, state: postOffice.State }]
            });
        }
        return res.status(200).json({ message: 'Fetched Successfully.', result: [] });
    } catch (error: any) {
        console.error("getCityState Error:", error.message);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};


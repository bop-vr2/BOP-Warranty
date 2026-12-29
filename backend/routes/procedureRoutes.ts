import express from "express";
import { getWarranty, getUserDetails, getJsonParameter, getAdvanceInvoiceData, getCityState } from "../controllers/procedureController";


export const procedureRouter = express.Router();

procedureRouter.get("/warranty", getWarranty);

procedureRouter.get("/userdetails", getUserDetails);

procedureRouter.get("/jsonparameter", getJsonParameter);

procedureRouter.get("/advanceInvoice", getAdvanceInvoiceData);

procedureRouter.get("/citystate", getCityState);



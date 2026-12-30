import { useState, useEffect } from "react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { showErrorToast } from "../components/toast/showErrorToast";
import { showSuccessToast } from "../components/toast/showSuccessToast";
import { useSearchParams } from "react-router-dom";
import { Home, FileText } from "lucide-react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { decodeOrder } from "../lib/EncodeOrderNo";
import HelpCard from "../components/HelpCard";


interface WarrantyFormData {
  fullName: string;
  address: string;
  city: string;
  pincode: string;
  state: string;
  warranty: number;
  serialNumber: string;
  modelNumber: string;
  description: string;
  power?: string | number;
  buyer: string;
  startDate: Date | null;
  endDate: Date | null;
  orderNumber: string;
  subBu: number | null;
  clientDetails?: string; // Kept for backward compatibility if needed by backend
}


const detectSubBu = (product: any, buyer: any): number | null => {
  const model = product?.ModelNumber || product?.modelNumber || "";
  const desc = product?.desc_offcial || product?.description || "";
  const combined = `${model} ${desc}`;

  // 1. Detect Battery (sub_bu = 0) vs Inverter (sub_bu = 2)
  if (/\b(battery|lfp|lithium)\b/i.test(combined) || /^(SE-FE|SE-G|RW-M|BOS-G)/i.test(model)) {
    return 0; // Battery
  }
  if (/\b(inverter|ongrid|hybrid|micro)\b/i.test(combined) || /^SUN-/i.test(model)) {
    return 2; // Inverter
  }

  // 2. Fallback to Brand Fields
  const brandField = product?.Brand || product?.brand || product?.Company || product?.company || product?.v_brand || product?.v_company ||
                     buyer?.Brand || buyer?.brand || buyer?.Company || buyer?.company || buyer?.v_brand || buyer?.v_company;
  
  if (brandField) {
    if (/feston/i.test(brandField)) return 0;
    if (/deye/i.test(brandField)) return 2;
  }

  if (/feston/i.test(desc)) return 0;
  if (/deye/i.test(desc)) return 2;

  return null;
}

const WarrantyForm = () => {
  // const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const orderNu = searchParams.get("orderNu");
  const BACKEND_URL = import.meta.env.VITE_BOP_WARRANTY_BACKEND_URL;

  const [formData, setFormData] = useState<WarrantyFormData>({
    fullName: "",
    address: "",
    city: "",
    pincode: "",
    state: "",
    warranty: 0,
    serialNumber: "",
    modelNumber: "",
    description: "",
    power: "",
    buyer: "",
    startDate: new Date(),
    endDate: new Date(),
    orderNumber: "",
    subBu: null,
  });


  const [loading, setLoading] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [fetchingData, setFetchingData] = useState(false); console.log(fetchingData ? "..." : orderNu)
  const [productList, setProductList] = useState<any[]>([]);
  const [isOrderValid, setIsOrderValid] = useState(false);
  const [originalOrderNu, setOriginalOrderNu] = useState<string | null>(null);
  const [dateLimits, setDateLimits] = useState<{ min: Date | null; max: Date | null }>({ min: null, max: null });
  const [timeLeft, setTimeLeft] = useState(0);
  const [showPdfLink, setShowPdfLink] = useState(false);
  const [hasOpenedPdf, setHasOpenedPdf] = useState(false);
  const [isInvoiceEmpty, setIsInvoiceEmpty] = useState(false);
  const [showHelpCard, setShowHelpCard] = useState(false);
  const isDeye = /deye/i.test(formData.description);

  // Check for first-time user
  useEffect(() => {
    const hasWatchedTutorial = localStorage.getItem("festWarranty_tutorialWatched");
    if (!hasWatchedTutorial) {
      // Small delay for better UX
      const timer = setTimeout(() => setShowHelpCard(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);


  // Debounce logic for Commercial Invoice
  useEffect(() => {
    const timer = setTimeout(() => {
        const orderNoRegex = /^\d{2,3}-(?:1MO|2TU|3WE|4TH|5FR|6SA)-\d{3}-[A-Z]{3}[A-Z]?$/;
        if (formData.orderNumber && orderNoRegex.test(formData.orderNumber)) { 
            fetchWarrantyDetails(formData.orderNumber);
        }
    }, 2000); // 2 seconds delay

    return () => clearTimeout(timer);
  }, [formData.orderNumber]);


  // Timer logic for PDF generation countdown
  useEffect(() => {
    let timer: any;
    if (timeLeft > 0) {
      timer = setTimeout(() => setTimeLeft(prev => prev - 1), 1000);
    } else if (timeLeft === 0 && loading === false && pdfUrl) {
      setShowPdfLink(true);
      if (!hasOpenedPdf) {
        window.open(pdfUrl, "_blank");
        setHasOpenedPdf(true);
      }
    }
    return () => clearTimeout(timer);
  }, [timeLeft, loading, pdfUrl, hasOpenedPdf]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    if (name === "pincode") {
        const numericValue = value.replace(/\D/g, "").slice(0, 6);
        setFormData((prev) => ({
          ...prev,
          [name]: numericValue,
        }));
        
        if (numericValue.length === 6) {
            fetchCityState(numericValue);
        }
        return;
    }


    if (name === "modelNumber" && productList.length > 0) {
      const selected = productList.find(p => p.ModelNumber === value);
      if (selected) {
        const dbStart = selected.start_date ? new Date(selected.start_date) : null;
        const dbEnd = selected.end_date ? new Date(selected.end_date) : null;
        setDateLimits({ min: dbStart, max: dbEnd });

        setFormData(prev => ({
          ...prev,
          modelNumber: selected.ModelNumber,
          description: selected.desc_offcial || "",
          power: selected.power ?? "",
          warranty: selected.warranty || 0,
          startDate: new Date(), // Default to Today
          endDate: new Date(),
          subBu: detectSubBu(selected, {}) ?? prev.subBu // Use ?? to allow 0 (Feston) as a valid value
        }));
        console.log("Manual Selection Brand Detection:", { 
            model: selected.ModelNumber, 
            desc: selected.desc_offcial, 
            detected: detectSubBu(selected, {}) 
        });
        return;
      }
      setFormData(prev => ({
        ...prev,
        modelNumber: "",
        description: "",
        power: "",
        warranty: 0,
      }));
      return;
    }

    if (name === "serialNumber") {
      // Allow only numbers and restrict length to 10
      const numericValue = value.replace(/\D/g, "").slice(0, 10);
      setFormData((prev) => ({
        ...prev,
        [name]: numericValue,
      }));
      return;
    }

    if (name === "orderNumber") {
       setIsOrderValid(false);
       setIsInvoiceEmpty(false);
       // Reset dependent data immediately to ensure UI consistency
       setDateLimits({ min: null, max: null });
       setProductList([]); 
       setFormData(prev => ({
           ...prev,
           fullName: "",
           address: "",
           city: "",
           pincode: "",
           state: "",
           warranty: 0,
           serialNumber: "",
           modelNumber: "",
           description: "",
           buyer: "",
           startDate: new Date(),
           endDate: new Date(),
           subBu: null,
           // orderNumber will be updated by the final setFormData call
       }));
    }

    setFormData((prev) => ({
      ...prev,
      [name]: name === "warranty" ? Number(value) || 0 : value,
    }));
  };

  const fetchCityState = async (pincode: string) => {
    try {
        const res = await fetch(`${BACKEND_URL}/api/procedure/citystate?pincode=${pincode}`);
        const data = await res.json();
        
        if (data.result && data.result.length > 0) {
            const { city, state } = data.result[0];
            setFormData(prev => ({
                ...prev,
                city: city || "",
                state: state || ""
            }));
            showSuccessToast(`Located: ${city}, ${state}`);
        }
    } catch (error) {
        console.error("Error fetching city/state:", error);
    }
  };


  const fetchWarrantyDetails = async (targetOrderNo: string) => {
    if (!targetOrderNo) return;

    try {
      setFetchingData(true);

      // 1. Fetch Buyer Details
      const buyerRes = await fetch(`${BACKEND_URL}/api/procedure/userdetails?orderNo=${targetOrderNo}`);
      const buyerData = await buyerRes.json();

      // 2. Fetch Warranty/Product Details
      const warRes = await fetch(`${BACKEND_URL}/api/procedure/warranty?orderNo=${targetOrderNo}`);
      const warData = await warRes.json();

      const items = warData.result || [];
      setProductList(items);
      setIsInvoiceEmpty(items.length === 0);

      const buyerAddress = buyerData.result?.[0]?.v_buyer_address || "";
      
      // Determine Date Limits from the first item (or selected item)
      const firstItem = items.length > 0 ? items[0] : null;
      const dbStart = firstItem?.start_date ? new Date(firstItem.start_date) : null;
      const dbEnd = firstItem?.end_date ? new Date(firstItem.end_date) : null;
      
      setDateLimits({ min: dbStart, max: dbEnd });

      setFormData(prev => ({
        ...prev,
        orderNumber: targetOrderNo,
        buyer: buyerAddress,
        fullName: "",
        address: "",
        city: "",
        pincode: "",
        state: "",
        // If only one item, auto-select it
        ...(items.length === 1 ? {
          modelNumber: items[0].ModelNumber,
          description: items[0].desc_offcial || "",
          power: items[0].power ?? "",
          warranty: items[0].warranty || 0,
          startDate: new Date(), // Default to today, user must pick within range
          endDate: new Date()
        } : {}),
        subBu: null // Will update below
      }));


      // Detect Brand / SubBU
      const selectedItem = items.length === 1 ? items[0] : null; // If multiple, wait for selection
      const buyerInfo = buyerData.result?.[0] || {};
      
      const detectedSubBu = detectSubBu(selectedItem || {}, buyerInfo);
      console.log("Detected Brand Info:", { selectedItem, buyerInfo, detectedSubBu });

      setFormData(prev => ({
        ...prev,
        subBu: detectedSubBu
      }));

      setIsOrderValid(true);

    } catch (error) {
      console.error("Error fetching warranty details:", error);
      showErrorToast("Please enter a valid Commercial Invoice (e.g., 123-1MO-456-ABC) containing inverter and/or batteries.");
      setIsOrderValid(false);
    } finally {

      setFetchingData(false);
    }
  };

  // Initial fetch if orderNu is in URL (Followup Mode)
  useEffect(() => {
    if (orderNu) {
      const decoded = decodeOrder(orderNu);
      // Set the order number immediately
      setFormData(prev => ({ ...prev, orderNumber: decoded }));
      setOriginalOrderNu(decoded); // Capture the original order number for Home button logic
      fetchWarrantyDetails(decoded);
    } else {
        // Direct Mode: Do nothing, form remains empty
    }
  }, [orderNu]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const isMissingCommonFields =
      !formData.serialNumber ||
      !formData.modelNumber ||
      !formData.orderNumber;

    const isMissingNonDeyeFields =
      !isDeye &&
      (!formData.fullName ||
        !formData.address ||
        !formData.pincode ||
        !formData.city ||
        !formData.state);

    if (isMissingCommonFields || isMissingNonDeyeFields) {
      showErrorToast("Please fill all required fields");
      return;
    }


    if (formData.subBu === null) {
      showErrorToast("Could not detect Brand (Feston/Deye). Please contact support.");
      return;
    }

    setLoading(true);
    setPdfUrl(null);
    setShowPdfLink(false);
    setHasOpenedPdf(false);
    setTimeLeft(20); // Start 20s countdown

    const formattedStartDate = formData.startDate ? formData.startDate.toISOString().split('T')[0] : "";
    const formattedEndDate = formData.endDate ? formData.endDate.toISOString().split('T')[0] : "";

    try {

      const response = await fetch(
        `${BACKEND_URL}/api/appscript/generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...formData, // Send everything
            ...(isDeye
              ? {
                  fullName: "",
                  address: "",
                  pincode: "",
                  city: "",
                  state: "",
                  buyer: "",
                  clientDetails: "",
                }
              : {
                  clientDetails: `${formData.fullName}\n${formData.address}\n${formData.city}, ${formData.state} - ${formData.pincode}`, // Concatenated for template if needed
                }),
            startDate: formattedStartDate,
            endDate: formattedEndDate,
            orderNo: formData.orderNumber, // Explicitly send orderNo as expected by backend
            sub_bu: formData.subBu,
            docType: 'WAR'
          }),

        }
      );

      const result = await response.json();

      if (result.success && result.data) {
        showSuccessToast("Warranty PDF generated successfully!");
        const finalPdfUrl = result.data.cloudinaryUrl || result.data.pdfUrl;
        setPdfUrl(finalPdfUrl);
        setTimeLeft(0); // Automatically turn off timer on success
        // window.open removed here, handled by timer useEffect
      } else {
        throw new Error(result.message || "PDF generation failed");
      }

    } catch (error: any) {
      console.error(error);
      showErrorToast(error.message || "Failed to generate PDF");
    } finally {
      setLoading(false);
    }
  };

  const handleWatchDemo = () => {
    localStorage.setItem("festWarranty_tutorialWatched", "true");
    setShowHelpCard(false);
    window.open("https://youtu.be/ciu6gEzGBU0", "_blank");
  };

  const handleCloseHelp = () => {
    localStorage.setItem("festWarranty_tutorialWatched", "true");
    setShowHelpCard(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-4 px-3 sm:py-8 sm:px-4">
      <HelpCard 
        isVisible={showHelpCard} 
        onClose={handleCloseHelp}
        onWatch={handleWatchDemo}
      />
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-3xl mx-auto"
      >
        <div className="bg-white rounded-lg shadow-xl overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-6 sm:px-8 sm:py-8 flex flex-col sm:flex-row justify-between items-center sm:items-start gap-4 sm:gap-0">
            <div className="text-center sm:text-left">
              <h1 className="text-2xl sm:text-4xl font-bold text-white mb-2">
                FestGROUP Warranty Form
              </h1>
              <p className="text-blue-100 text-sm sm:text-base">
               Generate Your warranty PDF in 12 seconds
              </p>
            </div>

            {isOrderValid && originalOrderNu === formData.orderNumber && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  const target = `https://bop.vr2.in/Order_client_followup?company=A&OrderNu=${orderNu || formData.orderNumber}`;
                  window.location.href = target;
                }}
                className="bg-white text-blue-600 font-semibold px-4 py-2 sm:px-6 sm:py-3 rounded-lg shadow-lg flex items-center gap-2 text-sm sm:text-base w-full sm:w-auto justify-center"
              >
                <div className="flex items-center justify-center gap-2 w-full">
                    <Home size={18} className="sm:w-5 sm:h-5" />
                    <span>Home</span>
                </div>
              </motion.button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-4 sm:p-8 space-y-4 sm:space-y-6">
            {/* Introduction Text */}
            <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4">
                <p className="text-sm text-blue-700">
                    <span className="font-bold">Welcome to FestWarranty Web APP,</span> you can generate the Warranty certificate for each battery or inverter bought with us.
                </p>
                <p className="text-sm text-blue-700 mt-2">
                    <span className="font-bold">Step 1:</span> Enter Commercial invoice like <b>123-1MO-456-ABC</b> containing inverter and/or batteries.
                </p>
                <p className="text-sm text-blue-700">
                    <span className="font-bold">Step 2:</span> {isDeye ? (
                      <>Choose your <b>Model Number</b> then enter the <b>Serial number</b>. Then you can <b>Submit</b> and <b>20 seconds</b> later you will have your warranty certificate ready to download.</>
                    ) : (
                      <>Enter your <b>Full Name</b>, <b>Pincode</b> and <b>Address</b>. Choose your <b>Model Number</b> then enter the <b>Serial number</b>. Then you can <b>Submit</b> and <b>20 seconds</b> later you will have your warranty certificate ready to download.</>
                    )}
                </p>


            </div>

            {/* 1. Commercial Invoice */}
            <div className="flex flex-col">
              <label htmlFor="orderNumber" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                Commercial Invoice <span className="text-red-500">*</span>
              </label>
              <div className="relative group">
                <input
                  name="orderNumber"
                  value={formData.orderNumber}
                  onChange={handleInputChange}
                  className="w-full border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg transition-all outline-none bg-transparent relative z-10"
                  autoComplete="off"
                />
                {!formData.orderNumber && (
                    <div className="absolute inset-0 flex items-center p-3 pointer-events-none text-gray-400 select-none">
                        000-1MO-000-ABC
                    </div>
                )}
                {formData.orderNumber && formData.orderNumber.length < "000-1MO-000-ABC".length && (
                    <div className="absolute inset-0 flex items-center p-3 pointer-events-none text-gray-300 select-none overflow-hidden whitespace-nowrap">
                        <span className="invisible">{formData.orderNumber}</span>
                        <span>{"000-1MO-000-ABC".slice(formData.orderNumber.length)}</span>
                    </div>
                )}
              </div>

              {isInvoiceEmpty && (
                <p className="mt-2 text-sm text-red-600 font-medium">
                  This Commercial Invoice does not contain any battery or inverter. Try another CI.
                </p>
              )}
            </div>

            {/* 2. Model Number */}
            <div className="flex flex-col">
              <label htmlFor="modelNumber" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                Model Number <span className="text-red-500">*</span>
              </label>
              {productList.length > 0 ? (
                <select
                  name="modelNumber"
                  value={formData.modelNumber}
                  onChange={handleInputChange}
                  disabled={!isOrderValid}
                  className="border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg bg-white transition-all outline-none cursor-pointer w-full disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="">-- Select Model --</option>
                  {productList.map((product, idx) => (
                    <option key={idx} value={product.ModelNumber}>
                      {product.ModelNumber}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  name="modelNumber"
                  value={formData.modelNumber}
                  onChange={handleInputChange}
                  disabled={!isOrderValid}
                  placeholder="Enter model number"
                  className="border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg transition-all outline-none w-full disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              )}
            </div>

            {/* 3. Serial Number */}
            <div className="flex flex-col">
                <label htmlFor="serialNumber" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                  Serial Number <span className="text-red-500">*</span>
                </label>
                <input
                  id="serialNumber"
                  name="serialNumber"
                  value={formData.serialNumber}
                  disabled={!isOrderValid}
                  placeholder="Enter 10-digit serial number"
                  onChange={handleInputChange}
                  className="border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg transition-all outline-none w-full disabled:bg-gray-100 disabled:cursor-not-allowed"
                  maxLength={10}
                  inputMode="numeric"
                />
            </div>

            {/* 4. Product Description */}
            <div className="flex flex-col">
              <label htmlFor="Product description" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                Product Description <span className="text-red-500">*</span>
              </label>
              <input
                value={formData.description}
                readOnly
                disabled={!isOrderValid}
                placeholder="Auto-filled product description"
                className="w-full border-2 border-gray-200 p-3 rounded-lg bg-gray-50 cursor-not-allowed text-gray-600 disabled:bg-gray-100"                
              />
            </div>

            {/* 4b. Power / Capacity (KW) */}
            <div className="flex flex-col">
              <label htmlFor="power" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                Capacity (KW)
              </label>
              <input
                id="power"
                name="power"
                value={formData.power ?? ""}
                readOnly
                disabled={!isOrderValid}
                placeholder="Auto-filled capacity (KW)"
                className="w-full border-2 border-gray-200 p-3 rounded-lg bg-gray-50 cursor-not-allowed text-gray-600 disabled:bg-gray-100"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 5a. Warranty */}
              <div className="flex flex-col">
                <label htmlFor="warranty" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                  Warranty (Years) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  name="warranty"
                  value={formData.warranty}
                  readOnly
                  disabled={!isOrderValid}
                  placeholder="Auto-filled"
                  className="border-2 border-gray-200 p-3 rounded-lg bg-gray-50 cursor-not-allowed text-gray-600 w-full disabled:bg-gray-100"
                />
              </div>

              {/* 5b. Installation Date */}
              <div className="flex flex-col">
                  <label className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                    Installation Date <span className="text-red-500">*</span>
                  </label>
                  <div className="w-full">
                    <DatePicker
                        selectsRange={true}
                        startDate={formData.startDate}
                        endDate={formData.endDate}
                        onChange={(update: [Date | null, Date | null]) => {
                            const [start, end] = update;
                            setFormData(prev => ({ ...prev, startDate: start, endDate: end }));
                        }}
                        disabled={!isOrderValid}
                        minDate={dateLimits.min || new Date()} 
                        maxDate={dateLimits.max || undefined}
                        className="w-full border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg transition-all outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                        wrapperClassName="w-full"
                        placeholderText="Select installation date range"
                        dateFormat="yyyy-MM-dd"
                        value={formData.startDate ? format(formData.startDate, "yyyy-MM-dd") : ""}
                    />
                  </div>
              </div>
            </div>

            {/* 6. Buyer Details */}
            {!isDeye && (
              <div className="flex flex-col">
                <label htmlFor="buyer" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                  Buyer Details <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="buyer"
                  value={formData.buyer}
                  readOnly
                  disabled={!isOrderValid}
                  placeholder="Auto-filled buyer details"
                  className="w-full border-2 border-gray-200 p-3 rounded-lg bg-gray-50 cursor-not-allowed text-gray-600 resize-none disabled:bg-gray-100"
                  rows={5}
                />
              </div>
            )}

            {/* 7. Full Name */}
            {!isDeye && (
              <div className="flex flex-col">
                <label htmlFor="fullName" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  disabled={!isOrderValid}
                  placeholder="Enter full name"
                  className="w-full border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg transition-all outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>
            )}

            {!isDeye && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 8a. Pincode */}
                <div className="flex flex-col">
                  <label htmlFor="pincode" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                    Pincode (6-digit) <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="pincode"
                    value={formData.pincode}
                    onChange={handleInputChange}
                    disabled={!isOrderValid}
                    placeholder="Enter 6-digit pincode"
                    className="w-full border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg transition-all outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                    maxLength={6}
                    inputMode="numeric"
                  />
                </div>

                {/* 8b. City */}
                <div className="flex flex-col">
                  <label htmlFor="city" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                    City <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    disabled={!isOrderValid}
                    placeholder="City"
                    className="w-full border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg transition-all outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            )}

            {/* 9. State */}
            {!isDeye && (
              <div className="flex flex-col">
                <label htmlFor="state" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                  State <span className="text-red-500">*</span>
                </label>
                <input
                  name="state"
                  value={formData.state}
                  readOnly
                  disabled={!isOrderValid}
                  placeholder="State (Auto-filled)"
                  className="w-full border-2 border-gray-200 p-3 rounded-lg bg-gray-50 cursor-not-allowed text-gray-600 disabled:bg-gray-100"
                />
              </div>
            )}

            {/* 10. Installation Address */}
            {!isDeye && (
              <div className="flex flex-col">
                <label htmlFor="address" className="font-semibold text-gray-700 text-sm mb-1 sm:mb-2">
                  Installation Address <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  disabled={!isOrderValid}
                  placeholder="Enter installation address (Building, Street, Area)"
                  className="w-full border-2 border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 p-3 rounded-lg transition-all outline-none resize-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                  rows={3}
                />
              </div>
            )}


            <motion.button
              type="submit"
              disabled={loading || timeLeft > 0}
              whileHover={{ scale: (loading || timeLeft > 0) ? 1 : 1.02 }}
              whileTap={{ scale: (loading || timeLeft > 0) ? 1 : 0.98 }}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3 sm:py-4 rounded-lg shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base sm:text-lg"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <span>Generating PDF...</span>
                  {timeLeft > 0 && <span className="bg-white/20 px-2 py-0.5 rounded text-sm">{timeLeft}s</span>}
                </div>
              ) : timeLeft > 0 ? (
                <div className="flex items-center justify-center gap-2">
                  <span>Please wait...</span>
                  <span className="bg-white/20 px-2 py-0.5 rounded text-sm">{timeLeft}s</span>
                </div>
              ) : (
                "Generate Warranty PDF"
              )}
            </motion.button>

            {showPdfLink && pdfUrl && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center mt-6 p-4 bg-green-50 rounded-lg border border-green-200"
              >
                <motion.a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="inline-flex items-center gap-2 text-green-700 font-semibold hover:text-green-800 transition-colors"
                >
                  <FileText size={20} />
                  View Generated PDF
                </motion.a>
              </motion.div>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default WarrantyForm;

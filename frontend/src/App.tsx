import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import WarrantyForm from "./pages/WarrantyForm";

function App() {
  return (
    <Router>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/" element={<WarrantyForm />} />
        <Route path="/warranty" element={<WarrantyForm />} />
      </Routes>
    </Router>
  );
}

export default App;

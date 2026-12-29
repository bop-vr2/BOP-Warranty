import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, X, HelpCircle } from 'lucide-react';

interface HelpCardProps {
  isVisible: boolean;
  onClose: () => void;
  onWatch: () => void;
}

const HelpCard: React.FC<HelpCardProps> = ({ isVisible, onClose, onWatch }) => {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, x: 50, y: -20, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: 50, scale: 0.9 }}
          className="fixed top-4 right-4 z-50 max-w-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-indigo-100 overflow-hidden relative group">
            {/* Background Decorative Element */}
            <div className="absolute top-0 right-0 -mr-8 -mt-8 w-24 h-24 bg-indigo-50 rounded-full opacity-50 transition-transform group-hover:scale-110" />
            
            <div className="p-5 relative flex flex-col gap-4">
              <button 
                onClick={onClose}
                className="absolute top-3 right-3 p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                title="Close"
              >
                <X size={18} />
              </button>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-lg shrink-0">
                  <HelpCircle size={24} />
                </div>
                
                <div className="space-y-1 pr-6">
                  <h3 className="font-bold text-gray-900 text-lg">
                    First time here?
                  </h3>
                  <p className="text-gray-600 text-sm leading-relaxed">
                    👋 Welcome! Watch a quick 2-minute guide to get started with FestWARRANTY.
                  </p>
                </div>
              </div>

              <button
                onClick={onWatch}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg active:scale-[0.98]"
              >
                <Play size={18} fill="currentColor" />
                Watch Demo
              </button>
            </div>

            {/* Progress Bar (Fake but adds to SaaS feel) */}
            <div className="h-1 w-full bg-gray-100">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: "100%" }}
                transition={{ duration: 15, ease: "linear" }}
                className="h-full bg-indigo-600"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default HelpCard;

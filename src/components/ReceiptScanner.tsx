import React, { useState, useRef } from 'react';
import { Camera, Upload, AlertCircle, RefreshCw, Layers, CheckCircle2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ReceiptScannerProps {
  onScanComplete: (scannedData: {
    merchant: string;
    amount: number;
    currency: string;
    category: string;
    date: string;
    description: string;
  }) => void;
}

export default function ReceiptScanner({ onScanComplete }: ReceiptScannerProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Drag and drop events
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  // Convert image to base64 and send to server API
  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage("Please upload an image file (PNG, JPG, WEBP).");
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setWarningMessage(null);
    setIsLoading(true);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64String = event.target?.result as string;
      // Extract raw base64 data and mimeType
      const match = base64String.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (!match) {
        setErrorMessage("Unsupported image format.");
        setIsLoading(false);
        return;
      }

      const mimeType = match[1];
      const rawBase64 = match[2];

      await sendToOcrService(rawBase64, mimeType);
    };

    reader.onerror = () => {
      setErrorMessage("Failed to read image file.");
      setIsLoading(false);
    };

    reader.readAsDataURL(file);
  };

  const sendToOcrService = async (rawBase64: string, mimeType: string) => {
    try {
      setErrorMessage(null);
      setSuccessMessage(null);
      setWarningMessage(null);
      
      const response = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ imageBase64: rawBase64, mimeType })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Server processed request with errors.');
      }

      setSuccessMessage(`Successfully extracted receipt: ${result.data.merchant}`);
      if (result.warning) {
        setWarningMessage(result.warning);
      }
      onScanComplete(result.data);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Failed to parse receipt. Please verify server connection or Gemini API key in Settings > Secrets.");
    } finally {
      setIsLoading(false);
    }
  };

  // HTML5 Live Camera capturing
  const startCamera = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' }, 
        audio: false 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.error("Camera access failed:", err);
      setErrorMessage("Could not access your device's camera. Please verify camera permissions in browser.");
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const captureSnapshot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas) {
      const context = canvas.getContext('2d');
      if (context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const base64String = canvas.toDataURL('image/png');
        const match = base64String.match(/^data:(image\/png);base64,(.+)$/);
        
        if (match) {
          stopCamera();
          setIsLoading(true);
          sendToOcrService(match[2], match[1]);
        }
      }
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl shadow-sm space-y-4">
      <div>
        <h3 id="ocr-module-title" className="text-lg font-serif italic text-zinc-100 flex items-center gap-2 font-normal tracking-wide">
          <Layers className="text-emerald-500 w-4 h-4" /> AI Receipt Scanner (OCR)
        </h3>
        <p className="text-xs text-zinc-400 mt-0.5">Upload, drag-and-drop, or take a camera snapshot of your commercial receipt to scan with Gemini intelligence.</p>
      </div>

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-8 bg-zinc-950 border border-zinc-800 rounded-xl space-y-3" id="ocr-loader">
          <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
          <p className="text-xs font-mono text-zinc-300">Processing receipt using Gemini Vision...</p>
          <span className="text-[10px] text-zinc-550">Analysing items, total cost, taxes, and merchant records...</span>
        </div>
      )}

      {!isLoading && !cameraActive && (
        <div 
          id="receipt-dropzone"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
            isDragging 
              ? 'border-emerald-500 bg-emerald-950/20' 
              : 'border-zinc-800 hover:border-zinc-700 hover:bg-zinc-950/30'
          }`}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept="image/*" 
            className="hidden" 
          />
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="p-3 bg-zinc-950 rounded-full border border-zinc-800 text-zinc-400">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-200">
                <span className="text-emerald-500 hover:underline">Click to upload</span> or drag and drop here
              </p>
              <p className="text-xs text-zinc-500 mt-1">Accepts JPG, PNG, WEBP receipt captures</p>
            </div>
          </div>
        </div>
      )}

      {/* Live Camera View Finder Modal inside page */}
      {cameraActive && (
        <div className="bg-zinc-950 border border-zinc-800 p-4 rounded-xl relative space-y-3" id="camera-viewport-frame">
          <video 
            ref={videoRef} 
            className="w-full h-48 rounded-lg bg-black object-cover scale-x-[-1]" 
            playsInline 
            muted 
          />
          <canvas ref={canvasRef} className="hidden" />
          
          <div className="flex items-center justify-between">
            <button 
              onClick={stopCamera}
              className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs rounded-lg font-mono flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
            <button 
              onClick={captureSnapshot}
              className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-xs rounded-lg flex items-center gap-1.5 shadow-sm"
              id="btn-capture-receipt"
            >
              <Camera className="w-3.5 h-3.5" /> Capture Snapshot
            </button>
          </div>
        </div>
      )}

      {/* Button to activate camera */}
      {!isLoading && !cameraActive && (
        <div className="flex gap-2">
          <button 
            id="camera-open-btn"
            onClick={startCamera}
            className="w-full bg-zinc-950 border border-zinc-800 text-zinc-200 py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 hover:bg-zinc-900 transition-colors"
          >
            <Camera className="w-4 h-4 text-emerald-400" /> Use Device Camera
          </button>
        </div>
      )}

      {/* Error / Success Notifications */}
      <AnimatePresence>
        {errorMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-3 bg-red-950/30 border border-red-900/50 rounded-xl text-red-400 flex items-start gap-2.5 text-xs font-mono"
            id="scan-error-log"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </motion.div>
        )}

        {successMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-3 bg-emerald-950/30 border border-emerald-900/50 rounded-xl text-emerald-400 flex items-start gap-2.5 text-xs font-mono"
            id="scan-success-log"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </motion.div>
        )}

        {warningMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-3 bg-amber-950/30 border border-[#c5a059]/40 rounded-xl text-[#ebd09b] flex items-start gap-2.5 text-xs font-mono"
            id="scan-warning-log"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{warningMessage} (Verify GEMINI_API_KEY in settings to reactivate live OCR model).</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

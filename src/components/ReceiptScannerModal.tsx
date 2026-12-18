import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileImage,
  Minus,
  Plus,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ReceiptScanSkeleton } from "@/components/ui/skeleton";
import {
  ParsedReceiptItem,
  parseUkReceiptText,
  preprocessReceiptImage,
} from "@/lib/receiptParser";
import { parseReceiptWithGemini } from "@/lib/geminiReceipt";

const BYOK_SESSION_KEY = "grocery_saver_byok_gemini_key";

interface ReceiptScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddProducts: (items: Array<{ query: string; quantity: number }>) => void;
}

const ReceiptScannerModal = ({
  open,
  onOpenChange,
  onAddProducts,
}: ReceiptScannerModalProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  const [scanStage, setScanStage] = useState("Reading receipt image");
  const [scanProgress, setScanProgress] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);

  const [items, setItems] = useState<ParsedReceiptItem[]>([]);
  const [hasScanned, setHasScanned] = useState(false);
  const [newItemName, setNewItemName] = useState("");

  // Experimental Opt-In BYOK Gemini Vision state
  const [showByokSection, setShowByokSection] = useState(false);
  const [useByokGemini, setUseByokGemini] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => {
    try {
      return sessionStorage.getItem(BYOK_SESSION_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [rememberKeyInTab, setRememberKeyInTab] = useState<boolean>(() => {
    try {
      return Boolean(sessionStorage.getItem(BYOK_SESSION_KEY));
    } catch {
      return false;
    }
  });
  const [showKeyText, setShowKeyText] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    try {
      if (rememberKeyInTab && geminiApiKey.trim()) {
        sessionStorage.setItem(BYOK_SESSION_KEY, geminiApiKey.trim());
      } else {
        sessionStorage.removeItem(BYOK_SESSION_KEY);
      }
    } catch {
      // ignore sessionStorage errors
    }
  }, [rememberKeyInTab, geminiApiKey]);

  const handleClearKey = () => {
    setGeminiApiKey("");
    setRememberKeyInTab(false);
    setUseByokGemini(false);
    try {
      sessionStorage.removeItem(BYOK_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const resetScanState = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setItems([]);
    setHasScanned(false);
    setScanError(null);
    setScanProgress(0);
    setNewItemName("");
  };

  const runScan = async (file: File) => {
    setIsScanning(true);
    setScanError(null);
    setHasScanned(false);
    setItems([]);

    try {
      if (useByokGemini && geminiApiKey.trim()) {
        setScanStage("Sending receipt to your Gemini Vision API (BYOK)...");
        setScanProgress(35);
        const extracted = await parseReceiptWithGemini(file, geminiApiKey);
        setScanProgress(92);
        setScanStage("Preparing editable review list...");
        setItems(extracted);
        setHasScanned(true);
        setScanProgress(100);
        if (extracted.length === 0) {
          setScanError(
            "No grocery items were detected. Try a clearer photo or add items manually below."
          );
        }
        return;
      }

      // Default 100% free, local on-device Tesseract.js OCR
      setScanStage("Preparing receipt image on-device...");
      setScanProgress(12);
      const processedBlob = await preprocessReceiptImage(file);

      setScanStage("Loading local OCR engine...");
      setScanProgress(24);
      const tesseract = await import("tesseract.js");

      const worker = await tesseract.createWorker("eng", 1, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract",
        langPath: "/tesseract",
        logger: (info: { status?: string; progress?: number }) => {
          if (info.status === "recognizing text" && typeof info.progress === "number") {
            setScanStage("Reading receipt text on-device...");
            setScanProgress(30 + Math.round(info.progress * 60));
          } else if (info.status === "loading language traineddata") {
            setScanStage("Loading English OCR dictionary...");
            setScanProgress(28);
          }
        },
      });

      try {
        const result = await worker.recognize(processedBlob);
        setScanStage("Extracting UK grocery items...");
        setScanProgress(94);
        const parsed = parseUkReceiptText(result.data.text ?? "");
        setItems(parsed);
        setHasScanned(true);
        setScanProgress(100);
        if (parsed.length === 0) {
          setScanError(
            "Could not read clear grocery lines from this photo. Try flattening the receipt in good lighting, or add items manually below."
          );
        }
      } finally {
        await worker.terminate();
      }
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : "Receipt scanning failed. Please try another photo."
      );
      setHasScanned(true);
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setScanError("Please select an image file (JPG, PNG, or WebP).");
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(url);
    void runScan(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFileSelected(file);
  };

  const handleToggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, included: !item.included } : item
      )
    );
  };

  const handleRenameItem = (id: string, name: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name } : item))
    );
  };

  const handleQuantityChange = (id: string, delta: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, Math.min(99, item.quantity + delta)) }
          : item
      )
    );
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddMissedItem = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newItemName.trim();
    if (!clean) return;
    setItems((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        rawLine: clean,
        name: clean,
        quantity: 1,
        confidence: "high",
        included: true,
      },
    ]);
    setNewItemName("");
  };

  const includedItems = items.filter((item) => item.included && item.name.trim().length > 0);

  const handleConfirmCompare = () => {
    if (includedItems.length === 0) return;
    onAddProducts(
      includedItems.map((item) => ({
        query: item.name.trim(),
        quantity: item.quantity,
      }))
    );
    resetScanState();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto bg-card border-border rounded-2xl p-0">
        <div className="p-6 pb-4 border-b border-border/70 bg-cream/60">
          <DialogHeader>
            <DialogTitle className="font-display text-xl flex items-center gap-2.5 text-foreground">
              <span className="w-9 h-9 rounded-xl bg-terracotta-soft text-terracotta-deep flex items-center justify-center border border-terracotta/20">
                <ReceiptText className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>Scan Supermarket Receipt</span>
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              Upload or photograph any UK grocery receipt to extract items and compare them across all 6 supermarkets.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-soft text-primary font-medium">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {useByokGemini && geminiApiKey.trim()
                ? "Experimental BYOK Gemini Vision active"
                : "100% Free & Private · Runs locally in your browser"}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Hidden file inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {/* Experimental BYOK Gemini Vision collapsible section */}
          <div className="rounded-xl border border-border bg-cream/70 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowByokSection((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-linen/60 transition-colors"
              aria-expanded={showByokSection}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
                <span>Experimental: Use Your Own Gemini API Key (BYOK)</span>
                {useByokGemini && geminiApiKey.trim() && (
                  <Badge className="bg-terracotta-soft text-terracotta-deep border border-terracotta/25 text-[10px] px-1.5 py-0">
                    Active
                  </Badge>
                )}
              </div>
              {showByokSection ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {showByokSection && (
                <m.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden border-t border-border/70"
                >
                  <div className="p-4 space-y-3 text-xs text-muted-foreground">
                    <p className="leading-relaxed">
                      <strong className="text-foreground">Optional &amp; Experimental:</strong>{" "}
                      Default scanning uses free on-device OCR (nothing leaves your device). If you have
                      crumpled or heavily abbreviated receipts, you may opt in to use your own Google
                      Gemini API key directly from your browser to{" "}
                      <code className="px-1 py-0.5 rounded bg-linen text-foreground">
                        generativelanguage.googleapis.com
                      </code>
                      . Your key is <strong>never</strong> logged, hardcoded, or sent to Grocery Saver&apos;s servers.
                    </p>

                    <label className="flex items-center gap-2 text-foreground font-medium cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={useByokGemini}
                        onChange={(e) => setUseByokGemini(e.target.checked)}
                        className="rounded border-border text-terracotta focus:ring-terracotta"
                      />
                      <span>Enable Experimental Gemini Vision for this scan</span>
                    </label>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Input
                          type={showKeyText ? "text" : "password"}
                          value={geminiApiKey}
                          onChange={(e) => setGeminiApiKey(e.target.value)}
                          placeholder="Paste your Gemini API key (AIza...)"
                          autoComplete="off"
                          spellCheck={false}
                          className="h-9 pr-9 text-xs bg-card"
                          aria-label="Your Gemini API key"
                        />
                        <button
                          type="button"
                          onClick={() => setShowKeyText((v) => !v)}
                          aria-label={showKeyText ? "Hide API key" : "Show API key"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          {showKeyText ? (
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {geminiApiKey && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleClearKey}
                          className="h-9 text-xs shrink-0"
                        >
                          Clear key
                        </Button>
                      )}
                    </div>

                    <label className="flex items-center gap-2 text-muted-foreground cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberKeyInTab}
                        onChange={(e) => setRememberKeyInTab(e.target.checked)}
                        className="rounded border-border"
                      />
                      <span>
                        Remember key for this browser tab only (sessionStorage — cleared when tab closes)
                      </span>
                    </label>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
          </div>

          {scanError && (
            <div
              role="alert"
              className="rounded-xl border border-terracotta/30 bg-terracotta-soft px-3.5 py-2.5 text-xs text-terracotta-deep"
            >
              {scanError}
            </div>
          )}

          {/* Upload Dropzone (when no file chosen yet) */}
          {!selectedFile ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
                isDragging
                  ? "border-terracotta bg-terracotta-soft scale-[1.01]"
                  : "border-border bg-cream/50 hover:border-terracotta/60 hover:bg-terracotta-soft/40"
              }`}
            >
              <div className="w-14 h-14 rounded-2xl bg-terracotta-soft text-terracotta-deep flex items-center justify-center mx-auto mb-4 border border-terracotta/20">
                <Upload className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                Drop your receipt photo here
              </h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1.5 leading-relaxed">
                Works best with a flat, well-lit photo of a UK supermarket receipt (Tesco, Sainsbury&apos;s, Waitrose, Aldi, Lidl, or Ocado).
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-terracotta hover:bg-terracotta-hover text-white font-medium"
                >
                  <FileImage className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  Choose Receipt Image
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => cameraInputRef.current?.click()}
                  className="border-border bg-card hover:bg-linen text-foreground font-medium"
                >
                  <Camera className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  Take Photo
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Left: Receipt Preview */}
              <div className="md:col-span-4 space-y-2.5">
                <div className="relative rounded-xl overflow-hidden border border-border bg-linen/60 aspect-[3/4] max-h-80 flex items-center justify-center">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Uploaded supermarket receipt preview"
                      className="w-full h-full object-contain"
                    />
                  )}
                  {isScanning && (
                    <m.div
                      initial={{ top: "4%" }}
                      animate={{ top: ["4%", "92%", "4%"] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                      className="absolute inset-x-2 h-0.5 bg-terracotta shadow-[0_0_10px_rgba(180,83,42,0.8)]"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetScanState}
                    disabled={isScanning}
                    className="text-xs w-full"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                    Try Another Photo
                  </Button>
                </div>
              </div>

              {/* Right: Progress or Editable Review Checklist */}
              <div className="md:col-span-8 space-y-4">
                {isScanning ? (
                  <ReceiptScanSkeleton stage={scanStage} progress={scanProgress} />
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">
                          Review Detected Items ({includedItems.length} selected)
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Edit any abbreviated names or quantities before comparing prices.
                        </p>
                      </div>
                      {selectedFile && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void runScan(selectedFile)}
                          className="text-xs text-primary hover:text-primary"
                        >
                          Re-scan
                        </Button>
                      )}
                    </div>

                    {hasScanned && (
                      <>
                        <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                          {items.length === 0 ? (
                            <p className="text-xs text-muted-foreground py-4 text-center border border-dashed border-border rounded-xl">
                              No items listed yet — add any missed items below.
                            </p>
                          ) : (
                            items.map((item) => (
                              <div
                                key={item.id}
                                className={`flex items-center gap-2 p-2 rounded-xl border transition-colors ${
                                  item.included
                                    ? "bg-card border-border"
                                    : "bg-linen/50 border-border/50 opacity-60"
                                }`}
                              >
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={item.included}
                                  aria-label={`Include ${item.name}`}
                                  onClick={() => handleToggleItem(item.id)}
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                    item.included
                                      ? "bg-primary border-primary text-primary-foreground"
                                      : "bg-card border-input"
                                  }`}
                                >
                                  {item.included && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                                </button>

                                <Input
                                  type="text"
                                  value={item.name}
                                  onChange={(e) => handleRenameItem(item.id, e.target.value)}
                                  aria-label="Edit item name"
                                  className="h-8 text-xs bg-transparent border-transparent hover:border-border focus:border-primary focus:bg-card flex-1"
                                />

                                <div className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-cream px-1 py-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleQuantityChange(item.id, -1)}
                                    disabled={item.quantity <= 1}
                                    aria-label={`Decrease quantity for ${item.name}`}
                                    className="p-0.5 rounded hover:bg-card disabled:opacity-40"
                                  >
                                    <Minus className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                  <span className="font-price text-xs font-semibold px-1.5">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleQuantityChange(item.id, 1)}
                                    aria-label={`Increase quantity for ${item.name}`}
                                    className="p-0.5 rounded hover:bg-card"
                                  >
                                    <Plus className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteItem(item.id)}
                                  aria-label={`Remove ${item.name}`}
                                  className="p-1 text-muted-foreground hover:text-destructive rounded"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>

                        {/* Add missed item row */}
                        <form onSubmit={handleAddMissedItem} className="flex gap-2">
                          <Input
                            type="text"
                            value={newItemName}
                            onChange={(e) => setNewItemName(e.target.value)}
                            placeholder="+ Add a missed item (e.g. Semi Skimmed Milk)..."
                            className="h-9 text-xs bg-cream/60"
                          />
                          <Button
                            type="submit"
                            size="sm"
                            variant="secondary"
                            disabled={!newItemName.trim()}
                            className="h-9 text-xs shrink-0"
                          >
                            Add
                          </Button>
                        </form>

                        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-end gap-2.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onOpenChange(false)}
                            className="text-xs"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            disabled={includedItems.length === 0}
                            onClick={handleConfirmCompare}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs px-4"
                          >
                            Compare {includedItems.length}{" "}
                            {includedItems.length === 1 ? "Item" : "Items"}
                          </Button>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ReceiptScannerModal;

"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { formatInr } from "@/components/admin/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  postOrder,
  postVisit,
  type DemoDistributor,
  type DemoProduct,
  type DemoUser,
  type QueuedOperation,
  type VisitOutcome,
} from "@/lib/demo-api";
import { captureOneShotGps, type GpsSnapshot } from "@/lib/location";
import { cn } from "@/lib/utils";

type FlowStep = 1 | 2 | 3 | 4;

interface EmployeeVisitFlowProps {
  employee: DemoUser | null;
  products: DemoProduct[];
  distributors: DemoDistributor[];
  simulateOffline: boolean;
  onQueueOffline: (ops: QueuedOperation[]) => void;
  onSuccess: (message: string) => Promise<void>;
}

const MAX_PHOTO_BYTES = 150 * 1024;
const MAX_DIMENSION = 960;

async function compressImageToJpegDataUrl(file: File): Promise<{
  dataUrl: string;
  sizeKb: number;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read selected image."));
      el.src = objectUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas image compression is unavailable on this device.");

    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.78;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (estimateDataUrlBytes(dataUrl) > MAX_PHOTO_BYTES && quality > 0.42) {
      quality = Math.max(0.35, quality - 0.1);
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }

    // If still slightly above 150 KB, downscale one more step.
    if (estimateDataUrlBytes(dataUrl) > MAX_PHOTO_BYTES) {
      const smallCanvas = document.createElement("canvas");
      smallCanvas.width = Math.max(1, Math.round(width * 0.72));
      smallCanvas.height = Math.max(1, Math.round(height * 0.72));
      const smallCtx = smallCanvas.getContext("2d");
      if (smallCtx) {
        smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
        dataUrl = smallCanvas.toDataURL("image/jpeg", 0.55);
      }
    }

    return {
      dataUrl,
      sizeKb: Math.max(1, Math.round(estimateDataUrlBytes(dataUrl) / 1024)),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] ?? "";
  return Math.floor((base64.length * 3) / 4);
}

const STEP_LABELS: Array<{ id: FlowStep; label: string }> = [
  { id: 1, label: "Visit" },
  { id: 2, label: "Order" },
  { id: 3, label: "Review" },
  { id: 4, label: "Proof" },
];

export function EmployeeVisitFlow({
  employee,
  products,
  distributors,
  simulateOffline,
  onQueueOffline,
  onSuccess,
}: EmployeeVisitFlowProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<FlowStep>(1);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Visit details
  const [outletName, setOutletName] = useState("");
  const [contactName, setContactName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [outcome, setOutcome] = useState<VisitOutcome>("Order Discussed");
  const [notes, setNotes] = useState("");

  // Optional one-shot GPS tag
  const [gpsTag, setGpsTag] = useState<GpsSnapshot | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Step 2: Order details
  const [includeOrder, setIncludeOrder] = useState(true);
  const [selectedDistributorKey, setSelectedDistributorKey] = useState("");
  const [orderLines, setOrderLines] = useState<Array<{ productId: string; quantity: number }>>(
    () => (products[0] ? [{ productId: products[0].id, quantity: 1 }] : []),
  );

  // Step 4: Photo proof
  const [proofPhotoDataUrl, setProofPhotoDataUrl] = useState<string | null>(null);
  const [proofPhotoSizeKb, setProofPhotoSizeKb] = useState<number | null>(null);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Strictly filter distributors to ONLY those assigned by the admin to this employee.
  const assignedDistributorOptions = useMemo(() => {
    if (!employee) return [];
    const assignedRaw = [
      ...(employee.assignedDistributors ?? []),
      ...(employee.assignedDistributor ? [employee.assignedDistributor] : []),
    ]
      .map((v) => v.trim())
      .filter(Boolean);

    if (assignedRaw.length === 0) return [];
    const assignedLower = new Set(assignedRaw.map((v) => v.toLowerCase()));

    const matched = distributors.filter(
      (d) =>
        assignedLower.has(d.id.toLowerCase()) ||
        assignedLower.has(d.name.trim().toLowerCase()) ||
        assignedLower.has(d.code.trim().toLowerCase()),
    );

    if (matched.length > 0) {
      return matched.map((d) => ({ id: d.id, name: d.name, coverage: d.coverage }));
    }

    // Backwards-compatible fallback when an assigned distributor name isn't in directory yet.
    return Array.from(new Set(assignedRaw)).map((name) => ({
      id: name,
      name,
      coverage: "Assigned",
    }));
  }, [distributors, employee]);

  const effectiveDistributor = useMemo(() => {
    if (!includeOrder) return null;
    if (selectedDistributorKey) {
      return (
        assignedDistributorOptions.find((d) => d.id === selectedDistributorKey) ??
        assignedDistributorOptions[0] ??
        null
      );
    }
    return assignedDistributorOptions[0] ?? null;
  }, [assignedDistributorOptions, includeOrder, selectedDistributorKey]);

  const validOrderLines = useMemo(
    () =>
      orderLines
        .filter((l) => l.productId && l.quantity > 0)
        .map((l) => {
          const product = products.find((p) => p.id === l.productId);
          const unitPrice = product?.unitPrice ?? 0;
          return {
            ...l,
            productName: product?.name ?? "Medicine",
            unit: product?.unit ?? "",
            unitPrice,
            lineTotal: unitPrice * l.quantity,
          };
        }),
    [orderLines, products],
  );

  const orderTotal = useMemo(
    () => validOrderLines.reduce((sum, l) => sum + l.lineTotal, 0),
    [validOrderLines],
  );

  const handleCaptureGps = async () => {
    setGpsError(null);
    setGpsLoading(true);
    const res = await captureOneShotGps();
    setGpsLoading(false);
    if (!res.ok) {
      setGpsError(res.message);
      return;
    }
    setGpsTag(res.snapshot);
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select or capture a valid image file.");
      return;
    }
    setPhotoProcessing(true);
    try {
      const compressed = await compressImageToJpegDataUrl(file);
      setProofPhotoDataUrl(compressed.dataUrl);
      setProofPhotoSizeKb(compressed.sizeKb);
    } catch (err) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : "Could not process the photo. Check camera permission and try again.",
      );
    } finally {
      setPhotoProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const validateStep1 = (): boolean => {
    if (outletName.trim().length < 2) {
      setFlowError("Enter the store or clinic name (at least 2 characters).");
      return false;
    }
    if (contactName.trim().length < 2) {
      setFlowError("Enter the doctor or contact person's name.");
      return false;
    }
    if (licenseNumber.trim().length < 3) {
      setFlowError("Enter the required store license number.");
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    if (!includeOrder) return true;
    if (assignedDistributorOptions.length === 0) {
      setFlowError(
        "No distributor is assigned to your account. Ask your admin to assign one, or continue as visit-only.",
      );
      return false;
    }
    if (!effectiveDistributor) {
      setFlowError("Select an assigned distributor for this order.");
      return false;
    }
    if (validOrderLines.length === 0) {
      setFlowError("Add at least one medicine with quantity 1 or more.");
      return false;
    }
    return true;
  };

  const goNext = () => {
    setFlowError(null);
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    setStep((prev) => (prev < 4 ? ((prev + 1) as FlowStep) : prev));
  };

  const goBack = () => {
    setFlowError(null);
    setStep((prev) => (prev > 1 ? ((prev - 1) as FlowStep) : prev));
  };

  const resetForm = () => {
    setStep(1);
    setFlowError(null);
    setOutletName("");
    setContactName("");
    setLicenseNumber("");
    setPhone("");
    setOutcome("Order Discussed");
    setNotes("");
    setGpsTag(null);
    setGpsError(null);
    setIncludeOrder(true);
    setSelectedDistributorKey("");
    setOrderLines(products[0] ? [{ productId: products[0].id, quantity: 1 }] : []);
    setProofPhotoDataUrl(null);
    setProofPhotoSizeKb(null);
    setPhotoError(null);
  };

  const handleFinalize = async () => {
    setFlowError(null);
    if (!validateStep1() || !validateStep2()) return;

    if (includeOrder && !proofPhotoDataUrl) {
      setFlowError("Attach a store photo proof before finalizing a clinic-visit order.");
      return;
    }

    const now = new Date().toISOString();
    const visitPayload = {
      outletName: outletName.trim(),
      contactName: contactName.trim(),
      licenseNumber: licenseNumber.trim(),
      phone: phone.trim(),
      outcome,
      notes: notes.trim(),
      visitedAt: now,
      ...(effectiveDistributor
        ? { distributorId: effectiveDistributor.id, distributorName: effectiveDistributor.name }
        : {}),
      ...(proofPhotoDataUrl ? { proofPhotoDataUrl } : {}),
      ...(gpsTag
        ? {
            lat: gpsTag.lat,
            lng: gpsTag.lng,
            accuracyMeters: gpsTag.accuracyMeters,
          }
        : {}),
    };

    if (simulateOffline) {
      const ops: QueuedOperation[] = [
        {
          id: `q-visit-${Date.now()}`,
          type: "visit",
          label: `Visit: ${visitPayload.outletName}`,
          queuedAt: now,
          payload: visitPayload,
        },
      ];
      if (includeOrder && effectiveDistributor && validOrderLines.length > 0) {
        ops.push({
          id: `q-order-${Date.now() + 1}`,
          type: "order",
          label: `Order: ${visitPayload.outletName} (${formatInr(orderTotal)})`,
          queuedAt: now,
          payload: {
            outletName: visitPayload.outletName,
            notes: visitPayload.notes,
            licenseNumber: visitPayload.licenseNumber,
            distributorId: effectiveDistributor.id,
            distributorName: effectiveDistributor.name,
            ...(proofPhotoDataUrl ? { proofPhotoDataUrl } : {}),
            lines: validOrderLines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
            createdAt: now,
          },
        });
      }
      onQueueOffline(ops);
      resetForm();
      return;
    }

    setSubmitting(true);
    const visitRes = await postVisit(visitPayload);
    if (!visitRes.ok) {
      setSubmitting(false);
      setFlowError(visitRes.message);
      return;
    }

    let successMsg = `Visit logged for ${visitPayload.outletName}.`;
    if (includeOrder && effectiveDistributor && validOrderLines.length > 0) {
      const orderRes = await postOrder({
        outletName: visitPayload.outletName,
        notes: visitPayload.notes,
        visitId: visitRes.data.id,
        licenseNumber: visitPayload.licenseNumber,
        distributorId: effectiveDistributor.id,
        distributorName: effectiveDistributor.name,
        ...(proofPhotoDataUrl ? { proofPhotoDataUrl } : {}),
        lines: validOrderLines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
      });
      if (!orderRes.ok) {
        setSubmitting(false);
        await onSuccess(`Visit saved, but order failed: ${orderRes.message}`);
        setFlowError(`Visit was saved, but order failed: ${orderRes.message}`);
        return;
      }
      successMsg = `Visit & Order ${orderRes.data.orderNumber} submitted.`;
    }

    setSubmitting(false);
    resetForm();
    await onSuccess(successMsg);
  };

  return (
    <Card className="border-[#DFE7EF] bg-white shadow-[0_6px_24px_rgba(20,46,67,0.06)]">
      <CardHeader className="space-y-3 border-b border-[#DFE7EF] pb-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
              CLINIC VISIT FLOW
            </p>
            <CardTitle className="mt-0.5 font-[family-name:var(--font-manrope)] text-lg font-bold text-[#142E43]">
              {step === 1 && "Visit details"}
              {step === 2 && "Create medicine order"}
              {step === 3 && "Review visit & order"}
              {step === 4 && "Photo proof & finalize"}
            </CardTitle>
            <CardDescription className="text-xs text-[#53697D]">
              Step {step} of 4 ·{" "}
              {simulateOffline ? "Will queue offline (Pending Sync)" : "Saves directly to Brivet"}
            </CardDescription>
          </div>
          <Badge variant={includeOrder ? "secondary" : "outline"} className="shrink-0 text-[11px]">
            {includeOrder ? "Visit + Order" : "Visit only"}
          </Badge>
        </div>

        {/* 4-Step Progress Indicator */}
        <ol className="grid grid-cols-4 gap-1.5" aria-label="Visit flow steps">
          {STEP_LABELS.map((item) => {
            const isActive = step === item.id;
            const isDone = step > item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.id < step) {
                      setFlowError(null);
                      setStep(item.id);
                    }
                  }}
                  disabled={item.id > step}
                  className={cn(
                    "flex min-h-[44px] w-full flex-col items-center justify-center rounded-[10px] border px-1 py-1.5 text-[11px] font-semibold transition-colors",
                    isActive
                      ? "border-[#142E43] bg-[#142E43] text-white"
                      : isDone
                        ? "cursor-pointer border-[#BEE5D6] bg-[#E9F7F1] text-[#1E7E5A]"
                        : "border-[#DFE7EF] bg-[#F7F9FC] text-[#53697D]",
                  )}
                >
                  <span className="flex items-center gap-1">
                    {isDone ? <Check className="h-3 w-3" aria-hidden="true" /> : `${item.id}.`}
                    {item.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {flowError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-[#F7CFCF] bg-[#FEEFEF] px-3 py-2.5 text-xs font-medium text-[#C03535]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{flowError}</span>
          </div>
        )}

        {/* STEP 1: Visit Details */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="vf-outlet" className="text-xs font-semibold text-[#142E43]">
                Store / Clinic name <span className="text-[#C03535]">*</span>
              </Label>
              <Input
                id="vf-outlet"
                value={outletName}
                onChange={(e) => setOutletName(e.target.value)}
                placeholder="e.g., Apollo Care Pharmacy"
                className="h-11 rounded-[12px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vf-contact" className="text-xs font-semibold text-[#142E43]">
                Doctor / Contact person name <span className="text-[#C03535]">*</span>
              </Label>
              <Input
                id="vf-contact"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Any doctor or contact name"
                className="h-11 rounded-[12px]"
              />
            </div>

            <div className="space-y-1.5 rounded-[12px] border border-[#F7D7B5] bg-[#FEF8F0] p-3">
              <Label htmlFor="vf-license" className="text-xs font-bold text-[#142E43]">
                Store License Number <span className="text-[#C03535]">*</span>
              </Label>
              <Input
                id="vf-license"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                placeholder="e.g., CG-RPR-2024-00912"
                className="h-11 rounded-[10px] border-[#F2C694] bg-white font-mono text-sm"
              />
              <p className="text-[11px] text-[#B86214]">
                Required for every clinic or medical store visit.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="vf-phone" className="text-xs font-semibold text-[#142E43]">
                  Phone (optional)
                </Label>
                <Input
                  id="vf-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 90000 00000"
                  className="h-11 rounded-[12px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vf-outcome" className="text-xs font-semibold text-[#142E43]">
                  Outcome
                </Label>
                <Select value={outcome} onValueChange={(v) => setOutcome(v as VisitOutcome)}>
                  <SelectTrigger id="vf-outcome" className="h-11 rounded-[12px]">
                    <SelectValue placeholder="Select outcome" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Order Discussed">Order Discussed</SelectItem>
                    <SelectItem value="Follow-up Scheduled">Follow-up Scheduled</SelectItem>
                    <SelectItem value="Product Demo">Product Demo</SelectItem>
                    <SelectItem value="General Check-in">General Check-in</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vf-notes" className="text-xs font-semibold text-[#142E43]">
                Notes (optional)
              </Label>
              <Textarea
                id="vf-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key discussion points or follow-up items..."
                className="rounded-[12px]"
              />
            </div>

            {/* Optional one-shot GPS tag */}
            <div className="rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#142E43]">
                    One-shot GPS tag (optional)
                  </p>
                  <p className="text-[11px] text-[#53697D]">
                    {gpsTag
                      ? `Tagged: ${gpsTag.lat.toFixed(4)}, ${gpsTag.lng.toFixed(4)}${gpsTag.accuracyMeters ? ` (±${gpsTag.accuracyMeters}m)` : ""}`
                      : "Attach your current location if permitted."}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleCaptureGps()}
                  disabled={gpsLoading}
                  className="min-h-[44px] rounded-[10px] px-3 text-xs"
                >
                  {gpsLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                  )}
                  {gpsTag ? "Refresh GPS" : "Tag GPS"}
                </Button>
              </div>
              {gpsError && (
                <p className="mt-2 rounded-[8px] border border-[#F7D7B5] bg-[#FEF3E7] px-2.5 py-1.5 text-[11px] text-[#B86214]">
                  {gpsError}
                </p>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: Create Order */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={includeOrder ? "default" : "outline"}
                onClick={() => {
                  setFlowError(null);
                  setIncludeOrder(true);
                }}
                className="min-h-[44px] rounded-[12px] text-xs"
              >
                Add medicine order
              </Button>
              <Button
                type="button"
                variant={!includeOrder ? "default" : "outline"}
                onClick={() => {
                  setFlowError(null);
                  setIncludeOrder(false);
                }}
                className="min-h-[44px] rounded-[12px] text-xs"
              >
                Visit only (no order)
              </Button>
            </div>

            {includeOrder ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="vf-dist" className="text-xs font-semibold text-[#142E43]">
                    Assigned distributor <span className="text-[#C03535]">*</span>
                  </Label>
                  {assignedDistributorOptions.length === 0 ? (
                    <div className="flex items-start gap-2 rounded-[12px] border border-[#F7D7B5] bg-[#FEF3E7] px-3 py-3 text-xs text-[#B86214]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        No distributor is assigned to your account yet. Contact your admin to assign
                        one before placing an order, or switch to &quot;Visit only&quot;.
                      </span>
                    </div>
                  ) : (
                    <Select
                      value={effectiveDistributor?.id ?? ""}
                      onValueChange={setSelectedDistributorKey}
                    >
                      <SelectTrigger id="vf-dist" className="h-11 rounded-[12px]">
                        <SelectValue placeholder="Choose assigned distributor" />
                      </SelectTrigger>
                      <SelectContent>
                        {assignedDistributorOptions.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-[#142E43]">
                      Listed medicines <span className="text-[#C03535]">*</span>
                    </Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-[40px] px-2 text-xs font-semibold text-[#142E43]"
                      onClick={() =>
                        setOrderLines((prev) => [
                          ...prev,
                          { productId: products[0]?.id ?? "", quantity: 1 },
                        ])
                      }
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add medicine
                    </Button>
                  </div>

                  {orderLines.map((line, index) => {
                    const product = products.find((p) => p.id === line.productId);
                    const lineTotal = (product?.unitPrice ?? 0) * Math.max(0, line.quantity);
                    return (
                      <div
                        key={index}
                        className="space-y-2 rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-3"
                      >
                        <Select
                          value={line.productId}
                          onValueChange={(value) =>
                            setOrderLines((prev) =>
                              prev.map((l, i) => (i === index ? { ...l, productId: value } : l)),
                            )
                          }
                        >
                          <SelectTrigger className="h-11 rounded-[10px] bg-white">
                            <SelectValue placeholder="Choose medicine" />
                          </SelectTrigger>
                          <SelectContent>
                            {products.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name} · {formatInr(p.unitPrice)}/{p.unit}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label="Decrease quantity"
                              className="h-11 w-11 rounded-[10px] bg-white"
                              onClick={() =>
                                setOrderLines((prev) =>
                                  prev.map((l, i) =>
                                    i === index
                                      ? { ...l, quantity: Math.max(1, l.quantity - 1) }
                                      : l,
                                  ),
                                )
                              }
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Input
                              type="number"
                              min={1}
                              max={999}
                              aria-label="Quantity"
                              value={line.quantity}
                              onChange={(e) =>
                                setOrderLines((prev) =>
                                  prev.map((l, i) =>
                                    i === index
                                      ? { ...l, quantity: Math.max(1, Number(e.target.value) || 1) }
                                      : l,
                                  ),
                                )
                              }
                              className="h-11 w-16 rounded-[10px] bg-white text-center font-semibold tabular-nums"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label="Increase quantity"
                              className="h-11 w-11 rounded-[10px] bg-white"
                              onClick={() =>
                                setOrderLines((prev) =>
                                  prev.map((l, i) =>
                                    i === index ? { ...l, quantity: l.quantity + 1 } : l,
                                  ),
                                )
                              }
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#142E43] tabular-nums">
                              {formatInr(lineTotal)}
                            </span>
                            {orderLines.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Remove medicine"
                                className="h-11 w-11 rounded-[10px] text-[#53697D] hover:bg-[#FEEFEF] hover:text-[#C03535]"
                                onClick={() =>
                                  setOrderLines((prev) => prev.filter((_, i) => i !== index))
                                }
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between rounded-[12px] border border-[#DFE7EF] bg-[#EEF3F8] px-4 py-3 text-sm">
                  <span className="font-medium text-[#53697D]">Estimated order total</span>
                  <span className="font-[family-name:var(--font-manrope)] text-lg font-bold text-[#142E43] tabular-nums">
                    {formatInr(orderTotal)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-4 text-xs text-[#53697D]">
                This submission will record the clinic visit without creating a medicine order.
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Review */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-4 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-semibold text-[#142E43]">Visit summary</p>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="cursor-pointer font-semibold text-[#F28C28] hover:underline"
                >
                  Edit
                </button>
              </div>
              <div className="divide-y divide-[#DFE7EF]">
                <div className="flex justify-between gap-2 py-1.5">
                  <span className="text-[#53697D]">Store / Clinic</span>
                  <span className="text-right font-semibold text-[#142E43]">{outletName}</span>
                </div>
                <div className="flex justify-between gap-2 py-1.5">
                  <span className="text-[#53697D]">Doctor / Contact</span>
                  <span className="text-right font-semibold text-[#142E43]">{contactName}</span>
                </div>
                <div className="flex justify-between gap-2 py-1.5">
                  <span className="text-[#53697D]">License Number</span>
                  <span className="font-mono font-bold text-[#142E43]">{licenseNumber}</span>
                </div>
                <div className="flex justify-between gap-2 py-1.5">
                  <span className="text-[#53697D]">Outcome</span>
                  <span className="font-medium text-[#142E43]">{outcome}</span>
                </div>
                <div className="flex justify-between gap-2 py-1.5">
                  <span className="text-[#53697D]">GPS Tag</span>
                  <span className="text-right font-medium text-[#142E43] tabular-nums">
                    {gpsTag ? `${gpsTag.lat.toFixed(4)}, ${gpsTag.lng.toFixed(4)}` : "Not tagged"}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-4 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-semibold text-[#142E43]">Order summary</p>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="cursor-pointer font-semibold text-[#F28C28] hover:underline"
                >
                  Edit
                </button>
              </div>
              {includeOrder && effectiveDistributor ? (
                <div className="space-y-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#53697D]">Distributor</span>
                    <span className="text-right font-semibold text-[#142E43]">
                      {effectiveDistributor.name}
                    </span>
                  </div>
                  <div className="divide-y divide-[#DFE7EF] rounded-[10px] border border-[#DFE7EF] bg-white px-3">
                    {validOrderLines.map((line, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#142E43]">
                            {line.productName}
                          </p>
                          <p className="text-[11px] text-[#53697D] tabular-nums">
                            {line.quantity} × {formatInr(line.unitPrice)}
                          </p>
                        </div>
                        <span className="font-semibold text-[#142E43] tabular-nums">
                          {formatInr(line.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-sm font-bold text-[#142E43]">
                    <span>Total</span>
                    <span className="tabular-nums">{formatInr(orderTotal)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-[#53697D]">No order attached (visit only).</p>
              )}
            </div>
          </div>
        )}

        {/* STEP 4: Photo Proof & Finalize */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-3.5 text-xs text-[#53697D]">
              <p className="font-semibold text-[#142E43]">
                Store photo proof {includeOrder ? "(required)" : "(optional)"}
              </p>
              <p className="mt-0.5">
                Capture or attach a clear photo of yourself outside the store or clinic. Photos are
                compressed on your device before saving (max ~150 KB).
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handlePhotoSelected(e)}
              className="hidden"
              aria-label="Capture store photo proof"
            />

            {photoError && (
              <div className="flex items-start gap-2 rounded-[10px] border border-[#F7CFCF] bg-[#FEEFEF] px-3 py-2 text-xs font-medium text-[#C03535]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{photoError}</span>
              </div>
            )}

            {proofPhotoDataUrl ? (
              <div className="space-y-2.5">
                <div className="overflow-hidden rounded-[14px] border border-[#BEE5D6] bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={proofPhotoDataUrl}
                    alt="Store visit photo proof preview"
                    className="h-56 w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E7E5A]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Photo ready ({proofPhotoSizeKb ?? "—"} KB)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px] rounded-[10px] px-3 text-xs"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retake
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setProofPhotoDataUrl(null);
                        setProofPhotoSizeKb(null);
                      }}
                      className="min-h-[44px] rounded-[10px] px-3 text-xs text-[#C03535]"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={photoProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[120px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[#CBD5E1] bg-[#F7F9FC] p-5 text-center transition-colors hover:border-[#142E43]"
                >
                  {photoProcessing ? (
                    <Loader2 className="h-6 w-6 animate-spin text-[#142E43]" aria-hidden="true" />
                  ) : (
                    <Camera className="h-6 w-6 text-[#142E43]" aria-hidden="true" />
                  )}
                  <span className="text-sm font-semibold text-[#142E43]">
                    {photoProcessing ? "Compressing photo..." : "Capture / attach photo proof"}
                  </span>
                  <span className="text-xs text-[#53697D]">
                    Opens camera on Android or file picker on desktop
                  </span>
                </button>
                {includeOrder && (
                  <p className="rounded-[10px] border border-[#F7D7B5] bg-[#FEF3E7] px-3 py-2 text-xs text-[#B86214]">
                    Photo proof is required before you can finalize a clinic-visit order.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#DFE7EF] pt-4">
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={goBack}
              disabled={submitting}
              className="min-h-[44px] rounded-[12px] px-4"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
            </Button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <Button
              type="button"
              onClick={goNext}
              className="min-h-[48px] rounded-[12px] bg-[#F28C28] px-5 font-semibold text-white hover:bg-[#DD7A19]"
            >
              Next: {STEP_LABELS[step]?.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => void handleFinalize()}
              disabled={submitting || photoProcessing || (includeOrder && !proofPhotoDataUrl)}
              className="min-h-[48px] rounded-[12px] bg-[#F28C28] px-5 font-semibold text-white hover:bg-[#DD7A19]"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              {simulateOffline
                ? includeOrder
                  ? "Queue Visit & Order"
                  : "Queue Visit Offline"
                : includeOrder
                  ? "Finalize Visit & Order"
                  : "Save Visit"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Image as ImageIcon,
  FileSpreadsheet,
  Send,
  History,
  LogOut,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Search,
  Copy,
  Check,
  FileText,
  Video,
  Megaphone,
  ExternalLink,
  Menu,
  X,
  AlignCenterHorizontal,
  ArrowRight,
  ArrowLeft,
  CheckCheck,
  Users,
  Eye,
  XCircle,
  BadgeCheck,
  Maximize2,
  Info,
  Plus,
  Trash2,
} from "lucide-react";
import { logoutUser } from "../store/authSlice";
import jmsLogo from "../assets/jms.png";
import {
  JAIVIK_PHONE_NUMBER_ID,
  uploadJaivikTemplate,
  uploadJaivikCsv,
  runJaivikCampaign,
  fetchJaivikHistory,
  fetchJaivikPreview,
  fetchContactLists,
  uploadContactList,
  fetchContactListDetail,
  updateContactList,
  deleteContactList,
  appendContactsToList,
  deleteContactFromList,
} from "../services/jaivikApi";

const DRAFT_STORAGE_KEY = "jaivik_portal_draft_v1";

const loadDraft = () => {
  try {
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return null;
};

const FONT_OPTIONS = [
  { value: "framdcn.ttf", label: "Franklin Gothic Medium Cond", family: "TTF_framdcn", fallback: "sans-serif", local: "Franklin Gothic Medium Cond" },
  { value: "calibri.ttf", label: "Calibri", family: "TTF_calibri", fallback: "sans-serif", local: "Calibri" },
  { value: "msuighur.ttf", label: "Microsoft Uighur", family: "TTF_msuighur", fallback: "sans-serif", local: "Microsoft Uighur" },
  { value: "SitkaVF.ttf", label: "Sitla Heading Semi Bold", family: "TTF_SitkaVF", fallback: "serif", local: "Sitka Heading" },
  { value: "sylfaen.ttf", label: "Sylfaen", family: "TTF_sylfaen", fallback: "serif", local: "Sylfaen" },
];

const getFontFamily = (fontValue) => {
  const match = FONT_OPTIONS.find((f) => f.value === fontValue) || FONT_OPTIONS[0];
  return `"${match.family}", ${match.fallback}`;
};

const JAIVIK_FONT_FACE_CSS = FONT_OPTIONS.map(
  (f) => `
@font-face {
  font-family: '${f.family}';
  src: url('/fonts/${f.value}') format('truetype');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}`
).join("\n");

const COLOR_SWATCHES = [
  "#000000",
  "#FFFFFF",
  "#172033",
  "#165DFF",
  "#DC2626",
  "#059669",
  "#D97706",
];

const StatusBadge = ({ status }) => {
  const s = (status || "").toLowerCase();
  const styles =
    s === "read"
      ? "bg-blue-50 text-[#165DFF] ring-1 ring-blue-200"
      : s === "delivered"
        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
        : s === "sent"
          ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
          : s === "failed"
            ? "bg-red-50 text-red-700 ring-1 ring-red-200"
            : "bg-slate-100 text-slate-600 ring-1 ring-slate-200";
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${styles}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75" />
      {status || "Unknown"}
    </span>
  );
};

const extractError = (err) =>
  err?.response?.data?.error ||
  err?.response?.data?.detail ||
  err?.message ||
  "Something went wrong.";

const META_MEDIA_LIMITS = {
  image: { maxBytes: 5 * 1024 * 1024, label: "5 MB" },
  video: { maxBytes: 16 * 1024 * 1024, label: "16 MB" },
  document: { maxBytes: 100 * 1024 * 1024, label: "100 MB" },
};

const formatBytes = (bytes) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const ContactImagePreview = ({
  baseImageFile,
  baseImage,
  templateSaved,
  naturalWidth,
  naturalHeight,
  templateForm,
  contact,
  showAddress,
  className = "",
}) => {
  const containerRef = useRef(null);
  const thumbRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [scale, setScale] = useState({ x: 0, y: 0 });
  const [textLayer, setTextLayer] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = thumbRef.current;
    if (!el || !naturalWidth || !naturalHeight) return;
    const update = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setScale({
          x: el.clientWidth / naturalWidth,
          y: el.clientHeight / naturalHeight,
        });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [naturalWidth, naturalHeight, baseImage]);

  const showAddr = Boolean((contact.address || "").trim());

  useEffect(() => {
    if (!isVisible || (!baseImageFile && !templateSaved) || !baseImage) return;
    let cancelled = false;

    const originX =
      naturalWidth > 0
        ? Math.round(naturalWidth / 2)
        : Math.max(500, Number(templateForm.name_x) || 500);
    const originY =
      naturalHeight > 0
        ? Math.round(naturalHeight / 2)
        : Math.max(500, Number(templateForm.name_y) || 500);

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const fd = new FormData();
        if (baseImageFile) fd.append("base_image", baseImageFile);
        Object.entries(templateForm).forEach(([k, v]) => {
          if (k === "name_x" || k === "name_y") return;
          if (v !== "" && v !== null && v !== undefined) fd.append(k, String(v));
        });
        fd.append("name_x", String(originX));
        fd.append("name_y", String(originY));
        fd.append("text_only", "true");
        fd.append("sample_name", contact.name || "Name");
        fd.append("sample_address", showAddr ? contact.address || "" : "");
        const cleanSamplePhone = (contact.phone || "Phone number").replace(
          /[\s\-()]/g,
          ""
        );
        fd.append("sample_phone", cleanSamplePhone);

        const blob = await fetchJaivikPreview(fd);
        if (cancelled) return;
        if (blob && blob.type === "image/png") {
          const objectUrl = URL.createObjectURL(blob);
          setTextLayer((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return { url: objectUrl, originX, originY };
          });
        }
      } catch {
        // Ignore individual preview errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isVisible,
    baseImageFile,
    baseImage,
    templateSaved,
    naturalWidth,
    naturalHeight,
    templateForm.font_size,
    templateForm.address_font_size,
    templateForm.phone_font_size,
    templateForm.name_font,
    templateForm.address_font,
    templateForm.phone_font,
    templateForm.text_color,
    showAddr,
    contact.name,
    contact.address,
    contact.phone,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (textLayer?.url) URL.revokeObjectURL(textLayer.url);
    };
  }, [textLayer]);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-slate-100 select-none ${className}`}
    >
      <img
        ref={thumbRef}
        src={baseImage}
        alt={contact.name || contact.phone || "Preview"}
        loading="lazy"
        draggable={false}
        onLoad={() => {
          if (thumbRef.current && naturalWidth > 0 && naturalHeight > 0) {
            setScale({
              x: thumbRef.current.clientWidth / naturalWidth,
              y: thumbRef.current.clientHeight / naturalHeight,
            });
          }
        }}
        className="block w-full h-auto object-contain pointer-events-none"
      />
      {textLayer && (
        <img
          src={textLayer.url}
          alt="Exact PIL preview"
          draggable={false}
          style={{
            transform: `translate(${((Number(templateForm.name_x) || 0) - textLayer.originX) * scale.x}px, ${((Number(templateForm.name_y) || 0) - textLayer.originY) * scale.y}px)`,
            willChange: "transform",
          }}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
      )}
      {loading && !textLayer && (
        <div className="absolute inset-0 bg-slate-900/5 flex items-center justify-center pointer-events-none">
          <Loader2 size={16} className="animate-spin text-[#165DFF]" />
        </div>
      )}
    </div>
  );
};

const JaivikPortal = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const orgName =
    useSelector((s) => s.auth?.organization) ||
    localStorage.getItem("userOrg") ||
    "Jaivik Workspace";
  const ownerEmail =
    useSelector((s) => s.auth?.owner_email) ||
    localStorage.getItem("ownerEmail") ||
    "";
  const initials = orgName
    ? orgName
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
    : ownerEmail.slice(0, 2).toUpperCase() || "JW";

  const [initialDraft] = useState(() => loadDraft());

  const [activePage, setActivePage] = useState(initialDraft?.activePage || "campaign"); // "campaign" | "history"
  const [wizardStep, setWizardStep] = useState(initialDraft?.wizardStep || 1); // 1: Media, 2: Audience CSV, 3: Review & Launch
  const [designTab, setDesignTab] = useState(initialDraft?.designTab || "layout"); // "layout" | "typography"
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showExpandedPreview, setShowExpandedPreview] = useState(false);
  const modalImgRef = useRef(null);
  const [modalImgMetrics, setModalImgMetrics] = useState({
    naturalWidth: 0,
    naturalHeight: 0,
    displayWidth: 0,
    displayHeight: 0,
  });

  // ── Media Type & Language ────────────────────────────────────────────────
  const [mediaType, setMediaType] = useState(initialDraft?.mediaType || "image");
  const [languageCode, setLanguageCode] = useState(initialDraft?.languageCode || "en");

  // ── Sample Contact & All Parsed CSV Contacts for Live Preview ────────────
  const [showAddressPreview, setShowAddressPreview] = useState(
    initialDraft?.showAddressPreview ?? true
  );
  const [csvContacts, setCsvContacts] = useState(initialDraft?.csvContacts || []);
  const [previewContactIdx, setPreviewContactIdx] = useState(
    initialDraft?.previewContactIdx || 0
  );
  const [sampleContact, setSampleContact] = useState(
    initialDraft?.sampleContact || {
      name: "Name",
      address: "Address",
      phone: "Phone number",
    }
  );

  // ── Step 1: Image Template Config ────────────────────────────────────────
  const [baseImage, setBaseImage] = useState(null);
  const [baseImagePreview, setBaseImagePreview] = useState("");
  const imgRef = useRef(null);
  const [imgMetrics, setImgMetrics] = useState({
    naturalWidth: 0,
    naturalHeight: 0,
    displayWidth: 0,
    displayHeight: 0,
  });
  const [dragState, setDragState] = useState(null);
  const [templateForm, setTemplateForm] = useState(
    initialDraft?.templateForm || {
      name_x: 100,
      name_y: 100,
      font_size: 60,
      address_font_size: 45,
      phone_font_size: 45,
      text_color: "#000000",
      name_font: "framdcn.ttf",
      address_font: "framdcn.ttf",
      phone_font: "framdcn.ttf",
    }
  );
  const [templateSaved, setTemplateSaved] = useState(initialDraft?.templateSaved || false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateFeedback, setTemplateFeedback] = useState(null);

  // ── Step 1: Video / Document File ────────────────────────────────────────
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState("");
  const [mediaFileError, setMediaFileError] = useState("");
  const [documentFilename, setDocumentFilename] = useState(
    initialDraft?.documentFilename || ""
  );

  // ── Step 2: Contacts CSV ─────────────────────────────────────────────────
  const [csvFile, setCsvFile] = useState(null);
  const [csvImported, setCsvImported] = useState(initialDraft?.csvImported || false);
  const [csvPreviewRows, setCsvPreviewRows] = useState(initialDraft?.csvPreviewRows || []);
  const [csvRowFilter, setCsvRowFilter] = useState("all");
  const [csvSearch, setCsvSearch] = useState("");

  // Multiple CSV Contact Lists state
  const [contactLists, setContactLists] = useState([]);
  const [listsLoading, setListsLoading] = useState(false);
  const [selectedListId, setSelectedListId] = useState("");
  const [selectedListContacts, setSelectedListContacts] = useState([]);
  const [showAddNumbers, setShowAddNumbers] = useState(false);
  const [addNumbersTab, setAddNumbersTab] = useState("manual"); // "manual" | "csv"
  const [manualContactRows, setManualContactRows] = useState([
    { phone: "", name: "", address: "" },
  ]);
  const [extraCsvFile, setExtraCsvFile] = useState(null);
  const [listActionLoading, setListActionLoading] = useState(false);
  const [showDeleteListModal, setShowDeleteListModal] = useState(false);

  const csvAnalysis = useMemo(() => {
    const seen = new Map();
    let validCount = 0;
    let duplicateCount = 0;
    let invalidCount = 0;

    const rows = csvPreviewRows.map((cols, idx) => {
      const rawPhone = (cols[0] || "").trim();
      const digits = rawPhone.replace(/\D/g, "");
      let status = "valid";
      let reason = "";

      if (!rawPhone || !digits) {
        status = "invalid";
        reason = "Missing phone";
        invalidCount++;
      } else if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(rawPhone)) {
        status = "invalid";
        reason = "Excel scientific format";
        invalidCount++;
      } else if (/[a-zA-Z]/.test(rawPhone)) {
        status = "invalid";
        reason = "Contains letters";
        invalidCount++;
      } else if (/[^\d\s+\-().]/.test(rawPhone)) {
        status = "invalid";
        reason = "Contains invalid characters";
        invalidCount++;
      } else if (digits.length === 10) {
        if (!/^[6-9]\d{9}$/.test(digits)) {
          status = "invalid";
          reason = "Invalid Indian mobile number";
          invalidCount++;
        } else if (/^(\d)\1{9}$/.test(digits)) {
          status = "invalid";
          reason = "Dummy / repeated digits";
          invalidCount++;
        } else {
          const normalized = `91${digits}`;
          if (seen.has(normalized)) {
            status = "duplicate";
            reason = `Duplicate of #${seen.get(normalized)}`;
            duplicateCount++;
          } else {
            seen.set(normalized, idx + 1);
            status = "valid";
            validCount++;
          }
        }
      } else if (digits.length === 12 && digits.startsWith("91")) {
        const mobile10 = digits.slice(2);
        if (!/^[6-9]\d{9}$/.test(mobile10)) {
          status = "invalid";
          reason = "Invalid Indian mobile number";
          invalidCount++;
        } else if (/^(\d)\1{9}$/.test(mobile10)) {
          status = "invalid";
          reason = "Dummy / repeated digits";
          invalidCount++;
        } else {
          const normalized = digits;
          if (seen.has(normalized)) {
            status = "duplicate";
            reason = `Duplicate of #${seen.get(normalized)}`;
            duplicateCount++;
          } else {
            seen.set(normalized, idx + 1);
            status = "valid";
            validCount++;
          }
        }
      } else {
        status = "invalid";
        reason =
          digits.startsWith("91") && digits.length > 10
            ? `Invalid +91 number (${digits.length} digits, expected 12)`
            : `Invalid length (${digits.length} digits)`;
        invalidCount++;
      }

      return {
        rowNumber: idx + 1,
        contactId: selectedListId ? selectedListContacts[idx]?.id ?? null : null,
        phone: cols[0] || "-",
        name: cols[1] || "-",
        address: cols[2] || "-",
        status,
        reason,
      };
    });

    return { rows, validCount, duplicateCount, invalidCount, total: rows.length };
  }, [csvPreviewRows, selectedListId, selectedListContacts]);

  const filteredCsvRows = useMemo(() => {
    const q = csvSearch.trim().toLowerCase();
    return csvAnalysis.rows.filter((r) => {
      if (csvRowFilter !== "all" && r.status !== csvRowFilter) return false;
      if (!q) return true;
      return (
        r.phone.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.address.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [csvAnalysis.rows, csvRowFilter, csvSearch]);
  const [csvLoading, setCsvLoading] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState(null);
  const [importedCount, setImportedCount] = useState(initialDraft?.importedCount ?? null);

  // ── Step 3: Exact PIL Preview State ──────────────────────────────────────
  const [pilPreviewUrl, setPilPreviewUrl] = useState("");
  const [pilPreviewLoading, setPilPreviewLoading] = useState(false);
  const [pilTextLayer, setPilTextLayer] = useState(null); // { url, originX, originY }
  const [pilTextLayerLoading, setPilTextLayerLoading] = useState(false);
  const [isDraggingText, setIsDraggingText] = useState(false);

  // ── Step 3: Campaign Launch ──────────────────────────────────────────────
  const [campaignLoading, setCampaignLoading] = useState(false);
  const [campaignResult, setCampaignResult] = useState(null);
  const [campaignError, setCampaignError] = useState("");
  const [copiedId, setCopiedId] = useState(false);

  // ── Page 2: History & Live Report ────────────────────────────────────────
  const [historyData, setHistoryData] = useState(null);
  const [summaryReport, setSummaryReport] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyFilters, setHistoryFilters] = useState({
    campaign_run_id: "",
    template_id: "",
    status: "",
    search: "",
    date_from: "",
    date_to: "",
    page: 1,
    page_size: 50,
  });

  // ── Image Metrics & Dragging ─────────────────────────────────────────────
  const syncImgMetrics = useCallback(() => {
    const el = imgRef.current;
    if (!el || !el.naturalWidth) return;
    setImgMetrics({
      naturalWidth: el.naturalWidth,
      naturalHeight: el.naturalHeight,
      displayWidth: el.clientWidth,
      displayHeight: el.clientHeight,
    });
  }, []);

  const syncModalImgMetrics = useCallback(() => {
    const el = modalImgRef.current;
    if (!el || !el.naturalWidth) return;
    setModalImgMetrics({
      naturalWidth: el.naturalWidth,
      naturalHeight: el.naturalHeight,
      displayWidth: el.clientWidth,
      displayHeight: el.clientHeight,
    });
  }, []);

  const modalScaleX =
    modalImgMetrics.naturalWidth > 0 && modalImgMetrics.displayWidth > 0
      ? modalImgMetrics.displayWidth / modalImgMetrics.naturalWidth
      : 1;
  const modalScaleY =
    modalImgMetrics.naturalHeight > 0 && modalImgMetrics.displayHeight > 0
      ? modalImgMetrics.displayHeight / modalImgMetrics.naturalHeight
      : modalScaleX;

  const handleImageTap = (e, targetRef) => {
    const el = targetRef?.current;
    if (!el || !el.naturalWidth || !el.clientWidth) return;
    const rect = el.getBoundingClientRect();
    const displayX = e.clientX - rect.left;
    const displayY = e.clientY - rect.top;
    const actualX = Math.max(
      0,
      Math.min(
        el.naturalWidth,
        Math.round(displayX * (el.naturalWidth / el.clientWidth))
      )
    );
    const actualY = Math.max(
      0,
      Math.min(
        el.naturalHeight,
        Math.round(displayY * (el.naturalHeight / el.clientHeight))
      )
    );
    setTemplateSaved(false);
    setTemplateForm((p) => ({ ...p, name_x: actualX, name_y: actualY }));
  };

  useEffect(() => {
    window.addEventListener("resize", syncImgMetrics);
    window.addEventListener("resize", syncModalImgMetrics);
    return () => {
      window.removeEventListener("resize", syncImgMetrics);
      window.removeEventListener("resize", syncModalImgMetrics);
    };
  }, [syncImgMetrics, syncModalImgMetrics]);

  // Preload all custom TTF fonts on mount so drag overlay never flashes default fallback fonts
  useEffect(() => {
    if (typeof document === "undefined" || !document.fonts?.load) return;
    FONT_OPTIONS.forEach((f) => {
      document.fonts.load(`400 24px "${f.family}"`).catch(() => { });
    });
  }, []);

  const previewScaleX =
    imgMetrics.naturalWidth > 0 && imgMetrics.displayWidth > 0
      ? imgMetrics.displayWidth / imgMetrics.naturalWidth
      : 1;
  const previewScaleY =
    imgMetrics.naturalHeight > 0 && imgMetrics.displayHeight > 0
      ? imgMetrics.displayHeight / imgMetrics.naturalHeight
      : previewScaleX;
  const previewScale = previewScaleX;

  const handleOverlayPointerDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragState({
      startClientX: e.clientX,
      startClientY: e.clientY,
      startNameX: Number(templateForm.name_x) || 0,
      startNameY: Number(templateForm.name_y) || 0,
    });
  };

  const handleOverlayPointerMove = (e) => {
    if (!dragState || !previewScale) return;
    const dx = (e.clientX - dragState.startClientX) / previewScale;
    const dy = (e.clientY - dragState.startClientY) / previewScale;
    const maxW = imgMetrics.naturalWidth || 2000;
    const maxH = imgMetrics.naturalHeight || 2000;
    setTemplateSaved(false);
    setTemplateForm((p) => ({
      ...p,
      name_x: Math.max(0, Math.min(maxW, Math.round(dragState.startNameX + dx))),
      name_y: Math.max(0, Math.min(maxH, Math.round(dragState.startNameY + dy))),
    }));
  };

  const updateTemplate = (patch) => {
    setTemplateSaved(false);
    setTemplateForm((p) => ({ ...p, ...patch }));
  };

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleMediaTypeChange = (nextType) => {
    setMediaType(nextType);
    setMediaFile(null);
    setMediaFileError("");
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaPreviewUrl("");
    setDocumentFilename("");
    setCampaignError("");
    setCampaignResult(null);
  };

  const handleBaseImageChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (file && file.size > META_MEDIA_LIMITS.image.maxBytes) {
      setTemplateFeedback({
        type: "error",
        message: `Image is too large (${formatBytes(file.size)}). Meta WhatsApp allows maximum ${META_MEDIA_LIMITS.image.label} for images.`,
      });
      e.target.value = "";
      return;
    }
    setBaseImage(file);
    setTemplateSaved(false);
    setTemplateFeedback(null);
    setBaseImagePreview(file ? URL.createObjectURL(file) : "");
  };

  const handleDirectFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setMediaFileError("");
    if (file) {
      const limit = META_MEDIA_LIMITS[mediaType];
      if (limit && file.size > limit.maxBytes) {
        setMediaFile(null);
        if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
        setMediaPreviewUrl("");
        setMediaFileError(
          `File is too large (${formatBytes(file.size)}). Meta WhatsApp allows maximum ${limit.label} for ${mediaType}s.`
        );
        e.target.value = "";
        return;
      }
    }
    setMediaFile(file);
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    if (file) {
      setMediaPreviewUrl(URL.createObjectURL(file));
      if (mediaType === "document") setDocumentFilename(file.name);
    } else {
      setMediaPreviewUrl("");
    }
  };

  const formatPhoneForDisplay = (raw) => {
    const digits = String(raw || "").replace(/^\+/, "").replace(/\s+/g, "");
    if (digits.length === 10) return `+91 ${digits}`;
    if (digits.length === 12 && digits.startsWith("91")) return `+91 ${digits.slice(2)}`;
    return raw || "";
  };

  const loadContactLists = useCallback(async () => {
    setListsLoading(true);
    try {
      const data = await fetchContactLists();
      setContactLists(data?.lists || []);
    } catch {
      // Silent fail on initial dropdown load
    } finally {
      setListsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContactLists();
  }, [loadContactLists]);

  const loadSelectedList = useCallback(async (listId) => {
    if (!listId) return;
    setListActionLoading(true);
    setCsvFeedback(null);
    try {
      const data = await fetchContactListDetail(listId);
      const contacts = data?.contacts || [];
      setSelectedListContacts(contacts);
      const rows = contacts.map((c) => [c.phone || "", c.name || "", c.address || ""]);
      setCsvPreviewRows(rows);
      const formatted = contacts.map((c) => ({
        phone: formatPhoneForDisplay(c.phone),
        name: (c.name || "").trim(),
        address: (c.address || "").trim(),
      }));
      setCsvContacts(formatted);
      setPreviewContactIdx(0);
      setImportedCount(contacts.length);
      setCsvImported(true);
      setCsvFile(null);
      if (formatted.length > 0) {
        const first = formatted[0];
        setShowAddressPreview(Boolean(first.address));
        setSampleContact({
          name: first.name || "Name",
          address: first.address || "Address",
          phone: first.phone || "Phone number",
        });
      }
    } catch (err) {
      setCsvFeedback({ type: "error", message: extractError(err) });
    } finally {
      setListActionLoading(false);
    }
  }, []);

  const handleSelectListChange = async (nextId) => {
    setSelectedListId(nextId);
    setShowAddNumbers(false);
    setCsvFeedback(null);
    setCsvRowFilter("all");
    setCsvSearch("");
    if (!nextId) {
      setSelectedListContacts([]);
      setCsvPreviewRows([]);
      setCsvContacts([]);
      setImportedCount(null);
      setCsvImported(false);
      setCsvFile(null);
      return;
    }
    await loadSelectedList(nextId);
  };

  const handleDeleteList = async () => {
    if (!selectedListId) return;
    setListActionLoading(true);
    setCsvFeedback(null);
    try {
      await deleteContactList(selectedListId);
      setShowDeleteListModal(false);
      setSelectedListId("");
      setSelectedListContacts([]);
      setCsvPreviewRows([]);
      setCsvContacts([]);
      setImportedCount(null);
      setCsvImported(false);
      setShowAddNumbers(false);
      await loadContactLists();
      setCsvFeedback({ type: "success", message: "Contact list deleted." });
    } catch (err) {
      setShowDeleteListModal(false);
      setCsvFeedback({ type: "error", message: extractError(err) });
    } finally {
      setListActionLoading(false);
    }
  };

  const handleAddManualNumbers = async () => {
    if (!selectedListId) return;
    const contacts = manualContactRows
      .map((r) => ({
        phone: (r.phone || "").trim(),
        name: (r.name || "").trim(),
        address: (r.address || "").trim(),
      }))
      .filter((c) => c.phone);
    if (!contacts.length) return;

    setListActionLoading(true);
    setCsvFeedback(null);
    try {
      const res = await appendContactsToList(selectedListId, { contacts });
      setManualContactRows([{ phone: "", name: "", address: "" }]);
      setShowAddNumbers(false);
      await loadSelectedList(selectedListId);
      await loadContactLists();
      setCsvFeedback({
        type: "success",
        message: `${res.added_count ?? contacts.length} added, ${res.updated_count ?? 0} updated (Total: ${res.total_contacts ?? ""}).`,
      });
    } catch (err) {
      setCsvFeedback({ type: "error", message: extractError(err) });
    } finally {
      setListActionLoading(false);
    }
  };

  const handleExtraCsvSubmit = async () => {
    if (!selectedListId || !extraCsvFile) return;
    setListActionLoading(true);
    setCsvFeedback(null);
    try {
      const res = await updateContactList(selectedListId, { csvFile: extraCsvFile });
      setCsvFeedback({
        type: "success",
        message: `CSV replaced: ${res.imported_count ?? 0} contacts imported.`,
      });
      setExtraCsvFile(null);
      setShowAddNumbers(false);
      await loadSelectedList(selectedListId);
      await loadContactLists();
    } catch (err) {
      setCsvFeedback({ type: "error", message: extractError(err) });
    } finally {
      setListActionLoading(false);
    }
  };

  const handleDeleteSingleContact = async (contactId) => {
    if (!selectedListId || !contactId) return;
    setListActionLoading(true);
    try {
      await deleteContactFromList(selectedListId, contactId);
      await loadSelectedList(selectedListId);
      await loadContactLists();
    } catch (err) {
      setCsvFeedback({ type: "error", message: extractError(err) });
    } finally {
      setListActionLoading(false);
    }
  };

  const handleCsvSelect = (e) => {
    const file = e.target.files?.[0] || null;
    setCsvFile(file);
    setCsvImported(false);
    setCsvFeedback(null);
    if (!file) {
      setCsvPreviewRows([]);
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const lines = String(ev.target?.result || "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const allParsed = lines.map((l) =>
        l.split(",").map((c) => c.trim().replace(/^"|"$/g, ""))
      );
      const hasHeader =
        allParsed.length > 0 && /[a-zA-Z]/.test(allParsed[0][0] || "");
      const dataRows = hasHeader ? allParsed.slice(1) : allParsed;
      setCsvPreviewRows(dataRows);
      const formattedContacts = dataRows
        .filter((cols) => (cols[0] || "").trim())
        .map((cols) => {
          const rawPhone = (cols[0] || "").replace(/^\+/, "");
          const formattedPhone =
            rawPhone.length === 10
              ? `+91 ${rawPhone}`
              : rawPhone.length === 12 && rawPhone.startsWith("91")
                ? `+91 ${rawPhone.slice(2)}`
                : rawPhone;
          return {
            phone: formattedPhone,
            name: (cols[1] || "").trim(),
            address: (cols[2] || "").trim(),
          };
        });

      setCsvContacts(formattedContacts);
      setPreviewContactIdx(0);

      if (formattedContacts.length > 0) {
        const first = formattedContacts[0];
        setShowAddressPreview(Boolean(first.address));
        setSampleContact({
          name: first.name || "Name",
          address: first.address || "Address",
          phone: first.phone || "Phone number",
        });
      }
    };
    reader.readAsText(file);
  };

  const saveTemplateToBackend = async () => {
    setTemplateLoading(true);
    setTemplateFeedback(null);
    try {
      const fd = new FormData();
      if (baseImage) fd.append("base_image", baseImage);
      Object.entries(templateForm).forEach(([k, v]) => {
        if (v !== "" && v !== null && v !== undefined) fd.append(k, String(v));
      });
      const res = await uploadJaivikTemplate(fd);
      setTemplateSaved(true);
      setTemplateFeedback({
        type: "success",
        message: res.message || "Template saved and activated.",
      });
      return true;
    } catch (err) {
      setTemplateFeedback({ type: "error", message: extractError(err) });
      return false;
    } finally {
      setTemplateLoading(false);
    }
  };

  const handleMediaContinue = async () => {
    if (mediaType === "image" && (baseImage || !templateSaved)) {
      const ok = await saveTemplateToBackend();
      if (!ok) return;
    }
    setWizardStep(3);
  };

  const uploadCsvToBackend = async () => {
    if (!csvFile) return true;
    setCsvLoading(true);
    setCsvFeedback(null);
    try {
      const res = await uploadContactList(csvFile);
      const count = res.imported_count ?? res.list?.contact_count ?? 0;
      setImportedCount(count);
      setCsvImported(true);
      await loadContactLists();
      if (res.list?.id) {
        const newId = String(res.list.id);
        setSelectedListId(newId);
        await loadSelectedList(newId);
      }
      setCsvFeedback({
        type: "success",
        message: `${count} contacts imported successfully into "${res.list?.name || csvFile.name}".`,
      });
      return true;
    } catch (err) {
      setCsvFeedback({ type: "error", message: extractError(err) });
      return false;
    } finally {
      setCsvLoading(false);
    }
  };

  const handleCsvUpload = async (e) => {
    e.preventDefault();
    await uploadCsvToBackend();
  };

  const handleCsvContinue = async () => {
    if (csvFile && !csvImported) {
      const ok = await uploadCsvToBackend();
      if (!ok) return;
    }
    setWizardStep(2);
  };

  const handleLaunchCampaign = async () => {
    if ((mediaType === "video" || mediaType === "document") && !mediaFile) {
      setCampaignError(`Please upload a ${mediaType} file in Step 1.`);
      return;
    }
    setCampaignLoading(true);
    setCampaignResult(null);
    setCampaignError("");
    try {
      if (mediaType === "image" && (baseImage || !templateSaved)) {
        await saveTemplateToBackend();
      }
      const fd = new FormData();
      fd.append("media_type", mediaType);
      fd.append("language_code", languageCode || "en");
      if (selectedListId) {
        fd.append("contact_list_id", String(selectedListId));
      }
      if (mediaType !== "image" && mediaFile) {
        fd.append("media_file", mediaFile);
        if (mediaType === "document" && documentFilename.trim()) {
          fd.append("document_filename", documentFilename.trim());
        }
      }
      const res = await runJaivikCampaign(fd);
      setCampaignResult(res);
      // Clear saved draft so page refresh starts fresh, while keeping preview visible on screen
      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    } catch (err) {
      setCampaignError(extractError(err));
    } finally {
      setCampaignLoading(false);
    }
  };

  const loadHistory = useCallback(
    async (overrideFilters) => {
      const f = overrideFilters || historyFilters;
      setHistoryLoading(true);
      setHistoryError("");
      try {
        const data = await fetchJaivikHistory({
          campaign_run_id: f.campaign_run_id.trim(),
          template_id: f.template_id.trim(),
          status: f.status,
          search: f.search.trim(),
          date_from: f.date_from,
          date_to: f.date_to,
          page: f.page,
          page_size: f.page_size,
        });
        setHistoryData(data);
        if (!f.status) {
          setSummaryReport(
            data?.report || {
              sent: data?.total_sent ?? 0,
              delivered: data?.total_delivered ?? 0,
              read: data?.total_read ?? 0,
              failed: data?.total_failed ?? 0,
              total: (data?.total_sent ?? 0) + (data?.total_failed ?? 0),
            }
          );
        }
      } catch (err) {
        setHistoryError(extractError(err));
      } finally {
        setHistoryLoading(false);
      }
    },
    [historyFilters]
  );

  useEffect(() => {
    if (activePage !== "history") return;
    const timer = setTimeout(() => {
      loadHistory();
    }, 300);
    return () => clearTimeout(timer);
  }, [
    activePage,
    historyFilters.search,
    historyFilters.status,
    historyFilters.date_from,
    historyFilters.date_to,
    historyFilters.campaign_run_id,
    historyFilters.page,
    historyFilters.page_size,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  const jumpToHistoryWithRunId = (runId) => {
    const next = { ...historyFilters, campaign_run_id: runId, page: 1 };
    setHistoryFilters(next);
    setActivePage("history");
    loadHistory(next);
  };

  const copyRunId = (id) => {
    navigator.clipboard?.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleLogout = async () => {
    setShowLogoutModal(false);
    await dispatch(logoutUser());
    sessionStorage.clear();
    navigate("/signin", { replace: true });
  };

  const isPdfDoc =
    mediaType === "document" &&
    (mediaFile?.type === "application/pdf" ||
      mediaFile?.name?.toLowerCase().endsWith(".pdf"));

  const report = summaryReport || historyData?.report || {
    sent: historyData?.total_sent ?? 0,
    delivered: historyData?.total_delivered ?? 0,
    read: historyData?.total_read ?? 0,
    failed: historyData?.total_failed ?? 0,
    total: (historyData?.total_sent ?? 0) + (historyData?.total_failed ?? 0),
  };
  const deliveryRate =
    report.total > 0 ? Math.round((report.delivered / report.total) * 100) : 0;
  const readRate =
    report.total > 0 ? Math.round((report.read / report.total) * 100) : 0;
  const pagination = historyData?.pagination;
  const rows = historyData?.history || [];

  const activePreviewContact =
    csvContacts.length > 0
      ? csvContacts[Math.min(previewContactIdx, csvContacts.length - 1)]
      : sampleContact;

  const showAddrForActive =
    csvContacts.length > 0
      ? Boolean(activePreviewContact?.address)
      : showAddressPreview;

  // Fetch transparent PIL text-only PNG layer (re-fetches ONLY when font/size/color/contact changes, NOT on X/Y drag)
  useEffect(() => {
    if (
      activePage !== "campaign" ||
      mediaType !== "image" ||
      (wizardStep !== 2 && wizardStep !== 3) ||
      !baseImagePreview
    ) {
      return;
    }
    if (!baseImage && !templateSaved) return;

    let cancelled = false;
    // Always render the transparent text layer near the center of the canvas so text is NEVER clipped at the edges (e.g. when default name_x=100)
    const originX =
      imgMetrics.naturalWidth > 0
        ? Math.round(imgMetrics.naturalWidth / 2)
        : Math.max(500, Number(templateForm.name_x) || 500);
    const originY =
      imgMetrics.naturalHeight > 0
        ? Math.round(imgMetrics.naturalHeight / 2)
        : Math.max(500, Number(templateForm.name_y) || 500);

    const timer = setTimeout(async () => {
      setPilTextLayerLoading(true);
      try {
        const fd = new FormData();
        if (baseImage) fd.append("base_image", baseImage);
        Object.entries(templateForm).forEach(([k, v]) => {
          if (k === "name_x" || k === "name_y") return;
          if (v !== "" && v !== null && v !== undefined) fd.append(k, String(v));
        });
        fd.append("name_x", String(originX));
        fd.append("name_y", String(originY));
        fd.append("text_only", "true");
        fd.append("sample_name", activePreviewContact.name || "Name");
        fd.append(
          "sample_address",
          showAddrForActive ? activePreviewContact.address || "" : ""
        );
        const cleanSamplePhone = (activePreviewContact.phone || "Phone number")
          .replace(/[\s\-()]/g, "");
        fd.append("sample_phone", cleanSamplePhone);

        const blob = await fetchJaivikPreview(fd);
        if (cancelled) return;
        if (blob && blob.type === "image/png") {
          const objectUrl = URL.createObjectURL(blob);
          setPilTextLayer((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return { url: objectUrl, originX, originY };
          });
        } else {
          setPilTextLayer((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return null;
          });
        }
      } catch {
        // Fallback to full PIL preview silently
      } finally {
        if (!cancelled) setPilTextLayerLoading(false);
      }
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    activePage,
    wizardStep,
    mediaType,
    baseImage,
    baseImagePreview,
    templateSaved,
    templateForm.font_size,
    templateForm.address_font_size,
    templateForm.phone_font_size,
    templateForm.text_color,
    templateForm.name_font,
    templateForm.address_font,
    templateForm.phone_font,
    previewContactIdx,
    csvContacts.length,
    showAddrForActive,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (
      activePage !== "campaign" ||
      mediaType !== "image" ||
      (wizardStep !== 2 && wizardStep !== 3)
    ) {
      return;
    }
    if (!baseImage && !templateSaved) return;
    if (isDraggingText) return;
    // If transparent PIL text layer is active or loading, skip full JPEG fetch and clear any stuck loading state
    if ((wizardStep === 2 || wizardStep === 3) && baseImagePreview && (pilTextLayer || pilTextLayerLoading)) {
      setPilPreviewLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPilPreviewLoading(true);
      try {
        const fd = new FormData();
        if (baseImage) fd.append("base_image", baseImage);
        Object.entries(templateForm).forEach(([k, v]) => {
          if (v !== "" && v !== null && v !== undefined) fd.append(k, String(v));
        });
        fd.append("sample_name", activePreviewContact.name || "Name");
        fd.append(
          "sample_address",
          showAddrForActive ? activePreviewContact.address || "" : ""
        );
        const cleanSamplePhone = (activePreviewContact.phone || "Phone number")
          .replace(/[\s\-()]/g, "");
        fd.append("sample_phone", cleanSamplePhone);

        const blob = await fetchJaivikPreview(fd);
        if (cancelled) return;
        const objectUrl = URL.createObjectURL(blob);
        setPilPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return objectUrl;
        });
      } catch {
        // Fallback to CSS preview silently if preview endpoint fails
      } finally {
        if (!cancelled) setPilPreviewLoading(false);
      }
    }, wizardStep === 2 ? 100 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    activePage,
    wizardStep,
    mediaType,
    baseImage,
    templateSaved,
    templateForm,
    isDraggingText,
    pilTextLayer,
    baseImagePreview,
    previewContactIdx,
    csvContacts.length,
    showAddrForActive,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTextLayerPointerDown = (e, targetRef) => {
    if (!pilTextLayer || !baseImagePreview) {
      handleImageTap(e, targetRef);
      return;
    }
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (targetRef === modalImgRef) {
      syncModalImgMetrics();
    } else {
      syncImgMetrics();
    }
    setIsDraggingText(true);
    handleImageTap(e, targetRef);
  };

  const handleTextLayerPointerMove = (e, targetRef) => {
    if (!isDraggingText) return;
    handleImageTap(e, targetRef);
  };

  const handleTextLayerPointerUp = (e) => {
    if (!isDraggingText) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setIsDraggingText(false);
  };

  // Clean Borderless Preview (Only Media, No Card)
  const renderPreviewCard = (interactive = true) => (
    <div className="flex flex-col items-center">
      <div className="w-full flex flex-col items-center">
        {mediaType === "image" && (
          <>
            {baseImagePreview || pilPreviewUrl ? (
              <div className="flex flex-col items-center">
                <div
                  onPointerDown={interactive ? (e) => handleTextLayerPointerDown(e, imgRef) : undefined}
                  onPointerMove={interactive ? (e) => handleTextLayerPointerMove(e, imgRef) : undefined}
                  onPointerUp={interactive ? handleTextLayerPointerUp : undefined}
                  onPointerCancel={interactive ? handleTextLayerPointerUp : undefined}
                  style={{ touchAction: interactive && pilTextLayer ? "none" : "auto" }}
                  className={`relative inline-block overflow-hidden select-none ${interactive ? "cursor-crosshair" : ""
                    }`}
                >
                  {(pilPreviewLoading || pilTextLayerLoading) && !isDraggingText && (
                    <div className="absolute inset-0 bg-slate-900/10 flex items-center justify-center z-10 pointer-events-none">
                      <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/95 shadow-md border border-slate-200 text-xs font-semibold text-[#172033]">
                        <Loader2 size={15} className="animate-spin text-[#165DFF]" />
                        <span>Updating preview...</span>
                      </div>
                    </div>
                  )}
                  <img
                    ref={interactive ? imgRef : undefined}
                    src={baseImagePreview || pilPreviewUrl}
                    alt="Template preview"
                    onLoad={interactive ? syncImgMetrics : undefined}
                    draggable={false}
                    className="block max-h-[600px] w-auto max-w-full object-contain pointer-events-none"
                  />
                  {pilTextLayer && baseImagePreview ? (
                    <img
                      src={pilTextLayer.url}
                      alt="Exact PIL text layer"
                      draggable={false}
                      style={{
                        transform: `translate(${((Number(templateForm.name_x) || 0) - pilTextLayer.originX) * previewScaleX}px, ${((Number(templateForm.name_y) || 0) - pilTextLayer.originY) * previewScaleY}px)`,
                        willChange: "transform",
                      }}
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                    />
                  ) : pilPreviewUrl ? (
                    <img
                      src={pilPreviewUrl}
                      alt="Exact WhatsApp PIL preview"
                      draggable={false}
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                    />
                  ) : null}
                  {!pilTextLayer && !pilPreviewUrl && imgMetrics.naturalWidth > 0 && (
                    <div
                      style={{
                        left: interactive
                          ? `${(Number(templateForm.name_x) || 0) * previewScaleX}px`
                          : `${(Number(templateForm.name_x) / imgMetrics.naturalWidth) * 100}%`,
                        top: interactive
                          ? `${(Number(templateForm.name_y) || 0) * previewScaleY}px`
                          : `${(Number(templateForm.name_y) / imgMetrics.naturalHeight) * 100}%`,
                        transform: `translateX(-50%) scale(${previewScale})`,
                        transformOrigin: "top center",
                        color: templateForm.text_color || "#000000",
                        gap: "6px",
                        fontSynthesis: "none",
                        textRendering: "geometricPrecision",
                        WebkitFontSmoothing: "antialiased",
                        MozOsxFontSmoothing: "grayscale",
                      }}
                      className="absolute flex flex-col items-center text-center whitespace-nowrap leading-none pointer-events-none"
                    >
                      <div
                        style={{
                          fontSize: `${Number(templateForm.font_size) || 60}px`,
                          fontFamily: getFontFamily(templateForm.name_font),
                          fontWeight: 400,
                          lineHeight: 1,
                        }}
                      >
                        {activePreviewContact.name}
                      </div>
                      {showAddrForActive && (
                        <div
                          style={{
                            fontSize: `${Number(templateForm.address_font_size) || 45}px`,
                            fontFamily: getFontFamily(templateForm.address_font),
                            fontWeight: 400,
                            lineHeight: 1,
                          }}
                        >
                          {activePreviewContact.address}
                        </div>
                      )}
                      <div
                        style={{
                          fontSize: `${Number(templateForm.phone_font_size) || 45}px`,
                          fontFamily: getFontFamily(templateForm.phone_font),
                          fontWeight: 400,
                          lineHeight: 1,
                        }}
                      >
                        {activePreviewContact.phone}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#64748B] px-1 mt-1">
                  <span>
                    X: {templateForm.name_x}px, Y: {templateForm.name_y}px
                  </span>
                  {imgMetrics.naturalWidth > 0 && (
                    <span className="ml-3">
                      {imgMetrics.naturalWidth}×{imgMetrics.naturalHeight}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-64 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center p-6">
                <ImageIcon size={28} className="text-slate-300 mb-2" />
                <p className="text-xs font-medium text-[#64748B]">
                  Upload a base image to preview
                </p>
              </div>
            )}
          </>
        )}

        {mediaType === "video" && (
          <>
            {mediaPreviewUrl ? (
              <video
                key={mediaPreviewUrl}
                src={mediaPreviewUrl}
                controls
                className="w-full max-h-[380px] rounded-xl bg-black"
              />
            ) : (
              <div className="h-64 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center p-6">
                <Video size={28} className="text-slate-300 mb-2" />
                <p className="text-xs font-medium text-[#64748B]">
                  Upload a video to preview
                </p>
              </div>
            )}
          </>
        )}

        {mediaType === "document" && (
          <>
            {mediaPreviewUrl ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0">
                    <FileText size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#172033] truncate">
                      {documentFilename || mediaFile?.name}
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      {formatBytes(mediaFile?.size)}
                    </p>
                  </div>
                  <a
                    href={mediaPreviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg hover:bg-slate-200/70 text-[#64748B]"
                  >
                    <ExternalLink size={14} />
                  </a>
                </div>
                {isPdfDoc && (
                  <iframe
                    src={mediaPreviewUrl}
                    title="PDF Preview"
                    className="w-full h-72 rounded-xl border border-slate-200 bg-white"
                  />
                )}
              </div>
            ) : (
              <div className="h-64 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center p-6">
                <FileText size={28} className="text-slate-300 mb-2" />
                <p className="text-xs font-medium text-[#64748B]">
                  Upload a document to preview
                </p>
              </div>
            )}
          </>
        )}

      </div>

      {/* Contact Switcher Bar when CSV contacts are loaded */}
      {mediaType === "image" && csvContacts.length > 0 && (
        <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={previewContactIdx <= 0}
            onClick={() => setPreviewContactIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-[#172033] hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <div className="text-center min-w-0">
            <p className="text-xs font-semibold text-[#172033] truncate">
              {activePreviewContact.name || activePreviewContact.phone}
            </p>
            <p className="text-[10px] text-[#64748B]">
              Contact {previewContactIdx + 1} of {csvContacts.length}
            </p>
          </div>
          <button
            type="button"
            disabled={previewContactIdx >= csvContacts.length - 1}
            onClick={() =>
              setPreviewContactIdx((i) => Math.min(csvContacts.length - 1, i + 1))
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-[#172033] hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );

  // ── Left Sidebar (Exact SaaS CRM Theme) ──────────────────────────────────
  const renderSidebar = () => (
    <div className="flex flex-col h-full w-[230px] bg-white text-[#172033] border-r border-[#E5E7EB] shadow-xs font-sans">
      <div className="h-16 px-4 flex items-center justify-center relative border-b border-[#E5E7EB]/80 flex-shrink-0">
        <img src={jmsLogo} alt="JMS Logo" className="h-11 sm:h-12 w-auto object-contain" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden absolute right-3 p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {[
          { id: "campaign", label: "Create Campaign", icon: Megaphone, color: "#8B5CF6" },
          { id: "history", label: "Campaign History", icon: History, color: "#165DFF" },
        ].map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActivePage(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-150 cursor-pointer ${active
                ? "bg-white text-[#172033] font-semibold shadow-sm border border-slate-200/90"
                : "text-[#64748B] hover:bg-slate-100/70 hover:text-[#172033] font-medium border border-transparent"
                }`}
            >
              <div
                className="flex-shrink-0 flex items-center justify-center w-5 h-5"
                style={{ color: item.color }}
              >
                <Icon size={18} strokeWidth={active ? 2.3 : 1.9} />
              </div>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#E5E7EB] p-2.5 space-y-2 flex-shrink-0">
        <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
          <span className="text-[10px] font-mono font-semibold text-emerald-700 truncate">
            ID: {JAIVIK_PHONE_NUMBER_ID}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 p-1.5 rounded-xl hover:bg-slate-50 transition-colors">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0 text-xs font-semibold text-[#165DFF]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#172033] truncate leading-tight">
                {orgName}
              </p>
              <p className="text-[10px] text-[#64748B] truncate leading-tight mt-0.5">
                {ownerEmail || "admin@jms.com"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#EF4444] hover:bg-red-50 transition-colors cursor-pointer"
            title="Log Out"
          >
            <LogOut size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#FAFAFC] text-[#172033] font-sans overflow-hidden">
      <style>{JAIVIK_FONT_FACE_CSS}</style>

      <aside className="hidden lg:flex flex-shrink-0">{renderSidebar()}</aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 h-full">{renderSidebar()}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 px-4 sm:px-8 bg-white border-b border-[#E5E7EB] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#64748B] hover:bg-slate-100"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-[15px] font-bold text-[#172033] tracking-tight">
              {activePage === "campaign" ? "Create Campaign" : "Campaign History"}
            </h1>
          </div>

          {/* Clean 3-Step Wizard Stepper */}
          {activePage === "campaign" && (
            <div className="hidden sm:flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/70">
              {[
                { step: 1, label: "1. Audience CSV" },
                { step: 2, label: "2. Media & Design" },
                { step: 3, label: "3. Review & Send" },
              ].map((s) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setWizardStep(s.step)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${wizardStep === s.step
                    ? "bg-white text-[#165DFF] shadow-xs"
                    : "text-[#64748B] hover:text-[#172033]"
                    }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-7">
          <div className="max-w-7xl mx-auto">
            {/* ═════════════════════════════════════════════════════════════
                PAGE 1: 3-STEP CAMPAIGN WIZARD (Spacious, Un-cluttered)
            ═════════════════════════════════════════════════════════════ */}
            {activePage === "campaign" && (
              <>
                {/* STEP 2: MEDIA & DESIGN */}
                {wizardStep === 2 && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                    <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-6">
                      {/* Header + Dropdown */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                        <div>
                          <h2 className="text-base font-bold text-[#172033]">
                            Media &amp; Design
                          </h2>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            Select campaign type and prepare your media.
                          </p>
                        </div>
                        <select
                          value={mediaType}
                          onChange={(e) => handleMediaTypeChange(e.target.value)}
                          className="sm:w-52 px-3.5 py-2 text-xs font-semibold text-[#172033] bg-[#FAFAFC] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#165DFF]/20 focus:border-[#165DFF] cursor-pointer"
                        >
                          <option value="image">Image (Customizable)</option>
                          <option value="video">Video (Direct)</option>
                          <option value="document">Document / PDF (Direct)</option>
                        </select>
                      </div>

                      {mediaType === "image" && (
                        <div className="space-y-5">
                          {templateFeedback && (
                            <div
                              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border ${templateFeedback.type === "success"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-red-50 border-red-200 text-red-800"
                                }`}
                            >
                              {templateFeedback.type === "success" ? (
                                <CheckCircle2 size={15} />
                              ) : (
                                <AlertCircle size={15} />
                              )}
                              <span>{templateFeedback.message}</span>
                            </div>
                          )}

                          {/* Upload Base Image */}
                          <label className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-dashed border-slate-300 bg-[#FAFAFC] hover:border-[#165DFF] cursor-pointer transition-colors">
                            <div className="flex items-center gap-3 min-w-0">
                              <Upload size={16} className="text-[#165DFF] flex-shrink-0" />
                              <span className="text-xs font-semibold text-[#172033] truncate">
                                {baseImage ? baseImage.name : "Upload Base Image (PNG / JPG)"}
                              </span>
                            </div>
                            <span className="text-xs font-semibold text-[#165DFF]">
                              Browse
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleBaseImageChange}
                              className="hidden"
                            />
                          </label>

                          {/* Clean Categorized Sub-Tabs: Layout & Color | Typography */}
                          <div className="flex items-center gap-1 border-b border-slate-200">
                            {[
                              { id: "layout", label: "Position & Color" },
                              { id: "typography", label: "Fonts & Sizes" },
                            ].map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setDesignTab(t.id)}
                                className={`px-4 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors cursor-pointer ${designTab === t.id
                                  ? "border-[#165DFF] text-[#165DFF]"
                                  : "border-transparent text-[#64748B] hover:text-[#172033]"
                                  }`}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>

                          {designTab === "layout" ? (
                            <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                                    Center X (px)
                                  </label>
                                  <input
                                    type="number"
                                    value={templateForm.name_x}
                                    onChange={(e) =>
                                      updateTemplate({ name_x: e.target.value })
                                    }
                                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                                    Top Y (px)
                                  </label>
                                  <input
                                    type="number"
                                    value={templateForm.name_y}
                                    onChange={(e) =>
                                      updateTemplate({ name_y: e.target.value })
                                    }
                                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-[#64748B] mb-1.5">
                                  Text Color
                                </label>
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <input
                                    type="color"
                                    value={templateForm.text_color}
                                    onChange={(e) =>
                                      updateTemplate({ text_color: e.target.value })
                                    }
                                    className="h-9 w-10 rounded-lg border border-slate-200 p-0.5 bg-white cursor-pointer"
                                  />
                                  <input
                                    type="text"
                                    value={templateForm.text_color}
                                    onChange={(e) =>
                                      updateTemplate({ text_color: e.target.value })
                                    }
                                    className="w-24 px-2.5 py-2 text-xs font-mono rounded-xl border border-slate-200"
                                  />
                                  {COLOR_SWATCHES.map((hex) => (
                                    <button
                                      key={hex}
                                      type="button"
                                      onClick={() => updateTemplate({ text_color: hex })}
                                      style={{ backgroundColor: hex }}
                                      className={`w-6 h-6 rounded-full border cursor-pointer ${templateForm.text_color.toLowerCase() ===
                                        hex.toLowerCase()
                                        ? "ring-2 ring-[#165DFF] ring-offset-1 border-slate-400"
                                        : "border-slate-300"
                                        }`}
                                    />
                                  ))}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              {[
                                { sizeKey: "font_size", fontKey: "name_font", label: "Name" },
                                { sizeKey: "address_font_size", fontKey: "address_font", label: "Address" },
                                { sizeKey: "phone_font_size", fontKey: "phone_font", label: "Phone" },
                              ].map(({ sizeKey, fontKey, label }) => (
                                <div
                                  key={label}
                                  className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAFAFC] border border-slate-200/70"
                                >
                                  <div>
                                    <label className="block text-[11px] font-semibold text-[#172033] mb-1">
                                      {label} Font
                                    </label>
                                    <select
                                      value={templateForm[fontKey]}
                                      onChange={(e) =>
                                        updateTemplate({ [fontKey]: e.target.value })
                                      }
                                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                                    >
                                      {FONT_OPTIONS.map((f) => (
                                        <option key={f.value} value={f.value}>
                                          {f.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <div className="flex items-center justify-between text-[11px] mb-1">
                                      <span className="font-semibold text-[#172033]">
                                        {label} Size
                                      </span>
                                      <span className="font-mono font-bold text-[#165DFF]">
                                        {templateForm[sizeKey]}px
                                      </span>
                                    </div>
                                    <input
                                      type="range"
                                      min={12}
                                      max={160}
                                      value={Number(templateForm[sizeKey]) || 12}
                                      onChange={(e) =>
                                        updateTemplate({
                                          [sizeKey]: Number(e.target.value),
                                        })
                                      }
                                      className="w-full accent-[#165DFF] cursor-pointer mt-1"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {(mediaType === "video" || mediaType === "document") && (
                        <div className="space-y-4">
                          {mediaFileError && (
                            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium bg-red-50 border border-red-200 text-red-800">
                              <AlertCircle size={15} className="flex-shrink-0" />
                              <span>{mediaFileError}</span>
                            </div>
                          )}
                          <label className="flex flex-col items-center justify-center gap-2 p-8 rounded-2xl border-2 border-dashed border-slate-300 bg-[#FAFAFC] hover:border-[#165DFF] cursor-pointer transition-colors">
                            {mediaType === "video" ? (
                              <Video size={28} className="text-[#165DFF]" />
                            ) : (
                              <FileText size={28} className="text-[#165DFF]" />
                            )}
                            <span className="text-xs font-semibold text-[#172033]">
                              {mediaFile ? mediaFile.name : `Click to upload ${mediaType} file`}
                            </span>
                            <span className="text-[11px] text-[#64748B]">
                              {mediaFile
                                ? `${formatBytes(mediaFile.size)} • Max ${META_MEDIA_LIMITS[mediaType].label} (Meta limit)`
                                : `Max ${META_MEDIA_LIMITS[mediaType].label} allowed by Meta WhatsApp`}
                            </span>
                            <input
                              type="file"
                              accept={
                                mediaType === "video"
                                  ? "video/*"
                                  : ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                              }
                              onChange={handleDirectFileChange}
                              className="hidden"
                            />
                          </label>
                        </div>
                      )}

                      {/* Footer Action */}
                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setWizardStep(1)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#64748B] hover:text-[#172033] cursor-pointer"
                        >
                          <ArrowLeft size={14} /> Back
                        </button>
                        <div className="flex items-center gap-3">
                          {mediaType === "image" && (
                            <button
                              type="button"
                              onClick={saveTemplateToBackend}
                              disabled={templateLoading}
                              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#172033] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                            >
                              {templateLoading ? "Saving..." : "Save Template"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleMediaContinue}
                            disabled={
                              templateLoading ||
                              Boolean(mediaFileError) ||
                              (mediaType === "image" && (!templateSaved || templateFeedback?.type === "error")) ||
                              ((mediaType === "video" || mediaType === "document") && !mediaFile)
                            }
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#165DFF] hover:bg-[#1249CC] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <span>Continue to Review</span>
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-6">
                      {renderPreviewCard(true)}
                    </div>

                    {csvContacts.length > 0 && (
                      <div className="lg:col-span-12 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <Users size={16} className="text-[#165DFF]" />
                            <h3 className="text-sm font-bold text-[#172033]">
                              All Contacts Preview
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#165DFF]/10 text-[#165DFF]">
                              {csvContacts.length}
                            </span>
                            <span className="hidden sm:inline text-xs text-[#64748B]">
                              · Click any contact to focus above
                            </span>
                          </div>
                        </div>

                        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                          {csvContacts.map((contact, idx) => {
                            const isSelected = idx === previewContactIdx;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setPreviewContactIdx(idx)}
                                className={`group text-left rounded-xl border overflow-hidden transition-all cursor-pointer flex flex-col bg-white ${isSelected
                                  ? "border-[#165DFF] ring-2 ring-[#165DFF]/20 shadow-sm"
                                  : "border-slate-200 hover:border-slate-300 hover:shadow-sm"
                                  }`}
                              >
                                {mediaType === "image" && baseImagePreview && (
                                  <ContactImagePreview
                                    baseImageFile={baseImage}
                                    baseImage={baseImagePreview}
                                    templateSaved={templateSaved}
                                    naturalWidth={imgMetrics.naturalWidth}
                                    naturalHeight={imgMetrics.naturalHeight}
                                    templateForm={templateForm}
                                    contact={contact}
                                    showAddress={showAddressPreview}
                                    className="w-full border-b border-slate-100"
                                  />
                                )}
                                <div className="p-3 space-y-0.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#172033] truncate">
                                      {contact.name || "-"}
                                    </span>
                                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${isSelected
                                      ? "bg-[#165DFF] text-white"
                                      : "bg-slate-100 text-[#64748B]"
                                      }`}>
                                      #{idx + 1}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-mono text-[#475569] truncate">
                                    {contact.phone || "-"}
                                  </p>
                                  {mediaType === "image" && contact.address && (
                                    <p className="text-[11px] text-[#64748B] truncate">
                                      {contact.address}
                                    </p>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 1: AUDIENCE CSV */}
                {wizardStep === 1 && (
                  <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-7 space-y-6">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-bold text-[#172033]">
                            Upload Audience CSV
                          </h2>
                          <span className="group relative inline-flex items-center text-[#165DFF] cursor-help">
                            <Info size={15} />
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-0 top-full mt-2 w-64 px-3 py-2 rounded-xl bg-[#172033] text-white text-[11px] font-normal shadow-lg z-30 leading-relaxed">
                              Keep a <strong>5–7 day gap</strong> before re-campaigning to existing contacts to maintain high delivery and avoid WhatsApp restrictions.
                            </span>
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {mediaType === "image" ? (
                            <>
                              UTF-8 <code>.csv</code> with columns:{" "}
                              <strong>phone, name, address</strong>
                            </>
                          ) : (
                            <>
                              UTF-8 <code>.csv</code> with columns:{" "}
                              <strong>phone, name</strong>
                            </>
                          )}
                        </p>
                      </div>
                      {importedCount !== null && (
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {importedCount} Imported
                        </span>
                      )}
                    </div>

                    {csvFeedback && (
                      <div
                        className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border ${csvFeedback.type === "success"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-red-50 border-red-200 text-red-800"
                          }`}
                      >
                        {csvFeedback.type === "success" ? (
                          <CheckCircle2 size={15} />
                        ) : (
                          <AlertCircle size={15} />
                        )}
                        <span>{csvFeedback.message}</span>
                      </div>
                    )}

                    <form onSubmit={handleCsvUpload} className="space-y-4">
                      {/* Saved CSV Lists Dropdown & Actions */}
                      <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex-1 min-w-[200px]">
                            <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                              Select Saved CSV List or Upload New
                            </label>
                            <select
                              value={selectedListId}
                              onChange={(e) => handleSelectListChange(e.target.value)}
                              disabled={listsLoading || listActionLoading}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#165DFF]"
                            >
                              <option value="">+ Upload New CSV</option>
                              {contactLists.map((lst) => (
                                <option key={lst.id} value={String(lst.id)}>
                                  {lst.name} ({lst.contact_count} contacts)
                                </option>
                              ))}
                            </select>
                          </div>

                          {selectedListId && (
                            <div className="flex items-center gap-1.5 pt-4 sm:pt-5">
                              <button
                                type="button"
                                onClick={() => setShowAddNumbers((v) => !v)}
                                disabled={listActionLoading}
                                className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${showAddNumbers
                                  ? "border-[#165DFF] bg-[#165DFF] text-white"
                                  : "border-[#165DFF]/30 bg-[#165DFF]/5 text-[#165DFF] hover:bg-[#165DFF]/10"
                                  }`}
                              >
                                <Plus size={13} />
                                <span>Add / Update</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setShowDeleteListModal(true)}
                                disabled={listActionLoading}
                                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-600 hover:bg-red-100 cursor-pointer"
                                title="Delete entire list"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Inline Add Numbers / Replace CSV Panel */}
                        {selectedListId && showAddNumbers && (
                          <div className="pt-3 border-t border-slate-200/80 space-y-3">
                            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                              <button
                                type="button"
                                onClick={() => setAddNumbersTab("manual")}
                                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${addNumbersTab === "manual"
                                  ? "bg-[#165DFF] text-white"
                                  : "text-[#64748B] hover:text-[#172033]"
                                  }`}
                              >
                                Add Numbers Manually
                              </button>
                              <button
                                type="button"
                                onClick={() => setAddNumbersTab("csv")}
                                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${addNumbersTab === "csv"
                                  ? "bg-[#165DFF] text-white"
                                  : "text-[#64748B] hover:text-[#172033]"
                                  }`}
                              >
                                Replace CSV
                              </button>
                            </div>

                            {addNumbersTab === "manual" ? (
                              <div className="space-y-2.5">
                                <div className="space-y-2">
                                  {manualContactRows.map((row, idx) => (
                                    <div
                                      key={idx}
                                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                                    >
                                      <input
                                        type="text"
                                        value={row.phone}
                                        onChange={(e) =>
                                          setManualContactRows((prev) =>
                                            prev.map((item, i) =>
                                              i === idx ? { ...item, phone: e.target.value } : item
                                            )
                                          )
                                        }
                                        placeholder="Phone * (e.g. 9876543210)"
                                        className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono text-[#172033] focus:outline-none focus:border-[#165DFF]"
                                      />
                                      <input
                                        type="text"
                                        value={row.name}
                                        onChange={(e) =>
                                          setManualContactRows((prev) =>
                                            prev.map((item, i) =>
                                              i === idx ? { ...item, name: e.target.value } : item
                                            )
                                          )
                                        }
                                        placeholder="Name"
                                        className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-[#172033] focus:outline-none focus:border-[#165DFF]"
                                      />
                                      <div className="sm:col-span-4 flex items-center gap-1.5">
                                        <input
                                          type="text"
                                          value={row.address}
                                          onChange={(e) =>
                                            setManualContactRows((prev) =>
                                              prev.map((item, i) =>
                                                i === idx ? { ...item, address: e.target.value } : item
                                              )
                                            )
                                          }
                                          placeholder="Address"
                                          className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-[#172033] focus:outline-none focus:border-[#165DFF]"
                                        />
                                        {manualContactRows.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setManualContactRows((prev) =>
                                                prev.filter((_, i) => i !== idx)
                                              )
                                            }
                                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                                            title="Remove row"
                                          >
                                            <X size={14} />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                                <div className="flex items-center justify-between pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setManualContactRows((prev) => [
                                        ...prev,
                                        { phone: "", name: "", address: "" },
                                      ])
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#172033] hover:bg-slate-50 cursor-pointer"
                                  >
                                    <Plus size={13} />
                                    <span>Add Row</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleAddManualNumbers}
                                    disabled={
                                      listActionLoading ||
                                      !manualContactRows.some((r) => r.phone.trim())
                                    }
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#165DFF] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                  >
                                    {listActionLoading && <Loader2 size={12} className="animate-spin" />}
                                    <span>Add to List</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="file"
                                  accept=".csv,text/csv"
                                  onChange={(e) => setExtraCsvFile(e.target.files?.[0] || null)}
                                  className="text-xs text-[#64748B] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-white file:text-xs file:font-semibold file:text-[#172033] hover:file:bg-slate-50"
                                />
                                <button
                                  type="button"
                                  onClick={handleExtraCsvSubmit}
                                  disabled={listActionLoading || !extraCsvFile}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#165DFF] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  {listActionLoading && <Loader2 size={12} className="animate-spin" />}
                                  <span>Replace CSV</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* New CSV Upload Dropzone (only when "+ Upload New CSV" is selected) */}
                      {!selectedListId && (
                        <label className="flex flex-col items-center justify-center gap-2 p-8 rounded-2xl border-2 border-dashed border-slate-300 bg-[#FAFAFC] hover:border-[#165DFF] cursor-pointer transition-colors">
                          <FileSpreadsheet size={30} className="text-[#165DFF]" />
                          <span className="text-xs font-semibold text-[#172033]">
                            {csvFile ? csvFile.name : "Click to choose your .csv file"}
                          </span>
                          <span className="text-[11px] text-[#64748B]">
                            {csvFile
                              ? formatBytes(csvFile.size)
                              : mediaType === "image"
                                ? "phone, name, address"
                                : "phone, name"}
                          </span>
                          <input
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleCsvSelect}
                            className="hidden"
                          />
                        </label>
                      )}

                      {csvPreviewRows.length > 0 && (
                        <div className="rounded-xl border border-slate-200 overflow-hidden">
                          <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setCsvRowFilter("all")}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${csvRowFilter === "all"
                                  ? "bg-[#172033] text-white"
                                  : "bg-white text-[#64748B] border border-slate-200 hover:bg-slate-100"
                                  }`}
                              >
                                All ({csvAnalysis.total})
                              </button>
                              <button
                                type="button"
                                onClick={() => setCsvRowFilter("valid")}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${csvRowFilter === "valid"
                                  ? "bg-emerald-600 text-white"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                  }`}
                              >
                                Valid ({csvAnalysis.validCount})
                              </button>
                              <button
                                type="button"
                                onClick={() => setCsvRowFilter("duplicate")}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${csvRowFilter === "duplicate"
                                  ? "bg-amber-500 text-white"
                                  : "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                                  }`}
                              >
                                Duplicate ({csvAnalysis.duplicateCount})
                              </button>
                              <button
                                type="button"
                                onClick={() => setCsvRowFilter("invalid")}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${csvRowFilter === "invalid"
                                  ? "bg-red-600 text-white"
                                  : "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                                  }`}
                              >
                                Invalid ({csvAnalysis.invalidCount})
                              </button>
                            </div>
                            <div className="relative w-full sm:w-56">
                              <Search
                                size={13}
                                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
                              />
                              <input
                                type="text"
                                value={csvSearch}
                                onChange={(e) => setCsvSearch(e.target.value)}
                                placeholder="Search phone, name..."
                                className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-[#172033] placeholder:text-slate-400 focus:outline-none focus:border-[#165DFF]"
                              />
                              {csvSearch && (
                                <button
                                  type="button"
                                  onClick={() => setCsvSearch("")}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                  title="Clear search"
                                >
                                  <X size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="overflow-x-auto max-h-96 overflow-y-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] sticky top-0 z-10">
                                <tr>
                                  <th className="px-4 py-2 font-semibold w-12">#</th>
                                  <th className="px-4 py-2 font-semibold">Phone</th>
                                  <th className="px-4 py-2 font-semibold">Name</th>
                                  {mediaType === "image" && (
                                    <th className="px-4 py-2 font-semibold">Address</th>
                                  )}
                                  <th className="px-4 py-2 font-semibold">Status</th>
                                  {selectedListId && (
                                    <th className="px-3 py-2 font-semibold w-10 text-right"></th>
                                  )}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {filteredCsvRows.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={(mediaType === "image" ? 5 : 4) + (selectedListId ? 1 : 0)}
                                      className="px-4 py-6 text-center text-[#64748B]"
                                    >
                                      No {csvRowFilter} numbers found.
                                    </td>
                                  </tr>
                                ) : (
                                  filteredCsvRows.map((row) => (
                                    <tr
                                      key={row.rowNumber}
                                      className={
                                        row.status === "invalid"
                                          ? "bg-red-50/40"
                                          : row.status === "duplicate"
                                            ? "bg-amber-50/40"
                                            : ""
                                      }
                                    >
                                      <td className="px-4 py-2 text-[#64748B]">{row.rowNumber}</td>
                                      <td className="px-4 py-2 font-mono">{row.phone}</td>
                                      <td className="px-4 py-2">{row.name}</td>
                                      {mediaType === "image" && (
                                        <td className="px-4 py-2 text-[#64748B]">{row.address}</td>
                                      )}
                                      <td className="px-4 py-2 whitespace-nowrap">
                                        {row.status === "valid" && (
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            Valid
                                          </span>
                                        )}
                                        {row.status === "duplicate" && (
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                            {row.reason}
                                          </span>
                                        )}
                                        {row.status === "invalid" && (
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
                                            Invalid · {row.reason}
                                          </span>
                                        )}
                                      </td>
                                      {selectedListId && (
                                        <td className="px-3 py-2 text-right">
                                          {row.contactId && (
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteSingleContact(row.contactId)}
                                              disabled={listActionLoading}
                                              className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                              title="Remove contact"
                                            >
                                              <Trash2 size={13} />
                                            </button>
                                          )}
                                        </td>
                                      )}
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                        {!selectedListId && (
                          <button
                            type="submit"
                            disabled={csvLoading || !csvFile}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#172033] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                          >
                            {csvLoading && <Loader2 size={14} className="animate-spin" />}
                            <span>Import CSV</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleCsvContinue}
                          disabled={csvLoading || listActionLoading || !csvImported}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#165DFF] hover:bg-[#1249CC] text-white text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <span>Continue to Media</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* STEP 3: REVIEW & LAUNCH */}
                {wizardStep === 3 && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                    <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-6">
                      <div className="pb-4 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-bold text-[#172033]">
                            Review &amp; Launch Campaign
                          </h2>
                          <span className="group relative inline-flex items-center text-[#165DFF] cursor-help">
                            <Info size={15} />
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-0 top-full mt-2 w-64 px-3 py-2 rounded-xl bg-[#172033] text-white text-[11px] font-normal shadow-lg z-30 leading-relaxed">
                              Keep a <strong>5–7 day gap</strong> before re-campaigning to existing contacts to maintain high delivery and avoid WhatsApp restrictions.
                            </span>
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          Verify your campaign settings and preview before sending.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-[#FAFAFC] border border-slate-200/80">
                          <p className="text-[11px] text-[#64748B]">Campaign Type</p>
                          <p className="text-sm font-bold text-[#172033] capitalize mt-0.5">
                            {mediaType} Broadcast
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-[#FAFAFC] border border-slate-200/80">
                          <p className="text-[11px] text-[#64748B]">Imported Contacts</p>
                          <p className="text-sm font-bold text-[#172033] mt-0.5">
                            {importedCount !== null ? `${importedCount} Contacts` : "Using saved contacts"}
                          </p>
                        </div>
                      </div>

                      {campaignError && (
                        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium bg-red-50 border border-red-200 text-red-800">
                          <AlertCircle size={15} />
                          <span>{campaignError}</span>
                        </div>
                      )}

                      {campaignResult && (
                        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                              <CheckCircle2 size={16} />
                              {campaignResult.message
                                ? campaignResult.message
                                : campaignResult.status === "queued" ||
                                    campaignResult.queued_count !== undefined
                                  ? `Campaign launched! Messages are being sent to ${campaignResult.queued_count ?? 0} contacts in the background.`
                                  : `Sent successfully to ${campaignResult.sent_count ?? 0} contacts`}
                            </span>
                            {campaignResult.campaign_run_id && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => copyRunId(campaignResult.campaign_run_id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-mono text-[#172033] cursor-pointer"
                                >
                                  {copiedId ? <Check size={12} /> : <Copy size={12} />}
                                  {campaignResult.campaign_run_id.slice(0, 8)}...
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    jumpToHistoryWithRunId(campaignResult.campaign_run_id)
                                  }
                                  className="px-3 py-1 rounded-lg bg-[#165DFF] text-white text-xs font-semibold cursor-pointer"
                                >
                                  View Report
                                </button>
                              </div>
                            )}
                          </div>

                          {Array.isArray(campaignResult.errors) &&
                            campaignResult.errors.length > 0 && (
                              <div className="max-h-36 overflow-y-auto bg-white rounded-lg border border-red-200 text-[11px]">
                                <table className="w-full text-left">
                                  <thead className="bg-red-50 text-red-800">
                                    <tr>
                                      <th className="px-3 py-1.5 font-semibold">Phone</th>
                                      <th className="px-3 py-1.5 font-semibold">Error</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-red-100">
                                    {campaignResult.errors.map((err, i) => (
                                      <tr key={i}>
                                        <td className="px-3 py-1.5 font-mono">{err.phone}</td>
                                        <td className="px-3 py-1.5 text-red-700">
                                          {typeof err.error === "string"
                                            ? err.error
                                            : JSON.stringify(err.error)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                        </div>
                      )}

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setWizardStep(2)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#64748B] hover:text-[#172033] cursor-pointer"
                        >
                          <ArrowLeft size={14} /> Back
                        </button>
                        <button
                          type="button"
                          onClick={handleLaunchCampaign}
                          disabled={campaignLoading}
                          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#165DFF] hover:bg-[#1249CC] text-white text-xs font-semibold shadow-sm shadow-blue-500/20 disabled:opacity-60 cursor-pointer"
                        >
                          {campaignLoading ? (
                            <>
                              <Loader2 size={14} className="animate-spin" />
                              <span>Sending Campaign...</span>
                            </>
                          ) : (
                            <>
                              <Send size={14} />
                              <span>Launch Campaign Now</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-5 lg:sticky lg:top-6">
                      {renderPreviewCard(false)}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ═════════════════════════════════════════════════════════════
                PAGE 2: CAMPAIGN HISTORY & LIVE REPORT
            ═════════════════════════════════════════════════════════════ */}
            {activePage === "history" && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
                  {[
                    { label: "Total", statusKey: "", value: report.total, color: "text-[#172033]", icon: Users, bg: "bg-slate-100 text-slate-600" },
                    { label: "Sent", statusKey: "sent", value: report.sent, color: "text-amber-600", icon: Send, bg: "bg-amber-50 text-amber-600" },
                    { label: "Delivered", statusKey: "delivered", value: report.delivered, sub: `${deliveryRate}% rate`, color: "text-emerald-600", icon: CheckCheck, bg: "bg-emerald-50 text-emerald-600" },
                    { label: "Read", statusKey: "read", value: report.read, sub: `${readRate}% rate`, color: "text-[#165DFF]", icon: Eye, bg: "bg-blue-50 text-[#165DFF]" },
                    { label: "Failed", statusKey: "failed", value: report.failed, color: "text-red-600", icon: XCircle, bg: "bg-red-50 text-red-600" },
                  ].map((stat) => {
                    const Icon = stat.icon;
                    const isSelected = historyFilters.status === stat.statusKey;
                    return (
                      <button
                        key={stat.label}
                        type="button"
                        onClick={() =>
                          setHistoryFilters((p) => ({
                            ...p,
                            page: 1,
                            status: stat.statusKey,
                          }))
                        }
                        className={`text-left bg-white rounded-2xl border p-4 shadow-xs flex items-start justify-between transition-all cursor-pointer ${isSelected
                          ? "border-[#165DFF] ring-2 ring-[#165DFF]/15"
                          : "border-slate-200/90 hover:border-slate-300"
                          }`}
                      >
                        <div>
                          <p className="text-[11px] font-medium text-[#64748B]">
                            {stat.label}
                          </p>
                          <p className={`text-2xl font-bold mt-1 ${stat.color}`}>
                            {stat.value ?? 0}
                          </p>
                          {stat.sub && (
                            <p className="text-[10px] font-semibold text-[#64748B] mt-0.5">
                              {stat.sub}
                            </p>
                          )}
                        </div>
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${stat.bg}`}>
                          <Icon size={16} />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-xs flex flex-wrap lg:flex-nowrap items-center gap-2.5">
                  {/* Search */}
                  <div className="relative flex-1 min-w-[180px]">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={historyFilters.search}
                      onChange={(e) =>
                        setHistoryFilters((p) => ({
                          ...p,
                          page: 1,
                          search: e.target.value,
                        }))
                      }
                      placeholder="Search phone or name..."
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#165DFF]/20 focus:border-[#165DFF]"
                    />
                  </div>

                  {/* Status */}
                  <select
                    value={historyFilters.status}
                    onChange={(e) =>
                      setHistoryFilters((p) => ({
                        ...p,
                        page: 1,
                        status: e.target.value,
                      }))
                    }
                    className="w-32 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#165DFF]/20 focus:border-[#165DFF] cursor-pointer"
                  >
                    <option value="">All Status</option>
                    <option value="sent">Sent</option>
                    <option value="delivered">Delivered</option>
                    <option value="read">Read</option>
                    <option value="failed">Failed</option>
                  </select>

                  {/* Compact From - To Date Range */}
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 bg-[#FAFAFC]">
                    <span className="text-[11px] font-medium text-[#64748B]">From</span>
                    <input
                      type="date"
                      value={historyFilters.date_from}
                      onChange={(e) =>
                        setHistoryFilters((p) => ({
                          ...p,
                          page: 1,
                          date_from: e.target.value,
                        }))
                      }
                      className="bg-transparent text-xs text-[#172033] py-0.5 focus:outline-none cursor-pointer"
                    />
                    <span className="text-slate-300">–</span>
                    <span className="text-[11px] font-medium text-[#64748B]">To</span>
                    <input
                      type="date"
                      value={historyFilters.date_to}
                      onChange={(e) =>
                        setHistoryFilters((p) => ({
                          ...p,
                          page: 1,
                          date_to: e.target.value,
                        }))
                      }
                      className="bg-transparent text-xs text-[#172033] py-0.5 focus:outline-none cursor-pointer"
                    />
                  </div>

                  {/* Per Page */}
                  <select
                    value={historyFilters.page_size}
                    onChange={(e) =>
                      setHistoryFilters((p) => ({
                        ...p,
                        page: 1,
                        page_size: Number(e.target.value),
                      }))
                    }
                    className="w-20 px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-white cursor-pointer"
                    title="Records per page"
                  >
                    {[50, 100, 200, 500].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>

                  {/* Reset */}
                  {(historyFilters.search ||
                    historyFilters.status ||
                    historyFilters.date_from ||
                    historyFilters.date_to ||
                    historyFilters.campaign_run_id) && (
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryFilters({
                            campaign_run_id: "",
                            template_id: "",
                            status: "",
                            search: "",
                            date_from: "",
                            date_to: "",
                            page: 1,
                            page_size: 50,
                          })
                        }
                        className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#64748B] cursor-pointer"
                      >
                        Reset
                      </button>
                    )}

                  {/* Refresh */}
                  <button
                    type="button"
                    onClick={() => loadHistory()}
                    disabled={historyLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#172033] cursor-pointer flex-shrink-0"
                    title="Refresh live status"
                  >
                    <RefreshCw
                      size={14}
                      className={historyLoading ? "animate-spin" : ""}
                    />
                    <span className="hidden xl:inline">Refresh</span>
                  </button>
                </div>

                {historyError && (
                  <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                    <AlertCircle size={15} />
                    <span>{historyError}</span>
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full table-fixed text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B]">
                        <tr>
                          <th className="w-[22%] px-4 py-3 font-semibold">Phone</th>
                          <th className="w-[33%] px-4 py-3 font-semibold">Name</th>
                          <th className="w-[20%] px-4 py-3 font-semibold">Status</th>
                          <th className="w-[25%] px-4 py-3 font-semibold">Sent At</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {historyLoading ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-12 text-center text-[#64748B]">
                              <Loader2 size={18} className="animate-spin inline mr-2" />
                              Loading history...
                            </td>
                          </tr>
                        ) : rows.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-12 text-center text-[#64748B]">
                              No campaign records found.
                            </td>
                          </tr>
                        ) : (
                          rows.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 font-mono font-medium text-[#172033] truncate">
                                {row.phone}
                              </td>
                              <td
                                className="px-4 py-3 text-[#172033] truncate"
                                title={row.name || ""}
                              >
                                {row.name || "-"}
                              </td>
                              <td className="px-4 py-3">
                                {row.status?.toLowerCase() === "failed" &&
                                  row.error_message &&
                                  !String(row.error_message).startsWith("wamid:") ? (
                                  <span className="group relative inline-flex items-center cursor-help">
                                    <StatusBadge status={row.status} />
                                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-0 top-full mt-1.5 w-64 px-3 py-2 rounded-xl bg-[#172033] text-white text-[11px] font-normal shadow-lg z-30 leading-relaxed whitespace-normal">
                                      {row.error_message}
                                    </span>
                                  </span>
                                ) : (
                                  <StatusBadge status={row.status} />
                                )}
                              </td>
                              <td className="px-4 py-3 text-[#64748B] whitespace-nowrap">
                                {row.sent_at
                                  ? new Date(row.sent_at).toLocaleString()
                                  : "-"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {pagination && (
                    <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-[#64748B]">
                      <span>
                        Page <strong>{pagination.current_page}</strong> of{" "}
                        <strong>{pagination.total_pages}</strong> (
                        {pagination.total_records} records)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!pagination.has_previous || historyLoading}
                          onClick={() =>
                            setHistoryFilters((p) => ({
                              ...p,
                              page: Math.max(1, p.page - 1),
                            }))
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                        >
                          <ChevronLeft size={14} /> Prev
                        </button>
                        <button
                          type="button"
                          disabled={!pagination.has_next || historyLoading}
                          onClick={() =>
                            setHistoryFilters((p) => ({ ...p, page: p.page + 1 }))
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                        >
                          Next <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Large Interactive Expanded Preview Modal */}
      {showExpandedPreview && (
        <div
          onClick={() => setShowExpandedPreview(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#172033]">
                  Large Live Preview
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  {mediaType === "image"
                    ? `Tap anywhere on the image to place text • X: ${templateForm.name_x}px, Y: ${templateForm.name_y}px`
                    : `Full ${mediaType} preview`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExpandedPreview(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 overflow-auto bg-[#EFEAE2] flex items-center justify-center">
              {mediaType === "image" && baseImagePreview && (
                <div
                  onClick={(e) => handleImageTap(e, modalImgRef)}
                  className="relative inline-block overflow-hidden select-none cursor-crosshair"
                >
                  <img
                    ref={modalImgRef}
                    src={baseImagePreview}
                    alt="Expanded template preview"
                    onLoad={syncModalImgMetrics}
                    draggable={false}
                    className="block max-h-[78vh] w-auto max-w-full object-contain pointer-events-none"
                  />
                  {modalImgMetrics.naturalWidth > 0 && (
                    <div
                      style={{
                        left: `${(Number(templateForm.name_x) || 0) * modalScaleX}px`,
                        top: `${(Number(templateForm.name_y) || 0) * modalScaleY}px`,
                        transform: `translateX(-50%) scale(${modalScaleX})`,
                        transformOrigin: "top center",
                        color: templateForm.text_color || "#000000",
                        gap: "6px",
                        fontSynthesis: "none",
                        textRendering: "geometricPrecision",
                        WebkitFontSmoothing: "antialiased",
                        MozOsxFontSmoothing: "grayscale",
                      }}
                      className="absolute flex flex-col items-center text-center whitespace-nowrap leading-none pointer-events-none"
                    >
                      <div
                        style={{
                          fontSize: `${Number(templateForm.font_size) || 60}px`,
                          fontFamily: getFontFamily(templateForm.name_font),
                          fontWeight: 400,
                          lineHeight: 1,
                        }}
                      >
                        {sampleContact.name}
                      </div>
                      {showAddressPreview && (
                        <div
                          style={{
                            fontSize: `${Number(templateForm.address_font_size) || 45}px`,
                            fontFamily: getFontFamily(templateForm.address_font),
                            fontWeight: 400,
                            lineHeight: 1,
                          }}
                        >
                          {sampleContact.address}
                        </div>
                      )}
                      <div
                        style={{
                          fontSize: `${Number(templateForm.phone_font_size) || 45}px`,
                          fontFamily: getFontFamily(templateForm.phone_font),
                          fontWeight: 400,
                          lineHeight: 1,
                        }}
                      >
                        {sampleContact.phone}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {mediaType === "video" && mediaPreviewUrl && (
                <video
                  src={mediaPreviewUrl}
                  controls
                  className="max-h-[78vh] rounded-xl bg-black"
                />
              )}
              {mediaType === "document" && mediaPreviewUrl && (
                <iframe
                  src={mediaPreviewUrl}
                  title="Expanded Document Preview"
                  className="w-full h-[78vh] rounded-xl bg-white border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Contact List Modal */}
      {showDeleteListModal && (() => {
        const currentList = contactLists.find(
          (l) => String(l.id) === String(selectedListId)
        );
        return (
          <div
            onClick={() => !listActionLoading && setShowDeleteListModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-slate-200"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-[#EF4444] shrink-0">
                  <Trash2 size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#172033]">
                    Delete Contact List?
                  </h3>
                  <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                    Are you sure you want to delete{" "}
                    <span className="font-semibold text-[#172033]">
                      &ldquo;{currentList?.name || "this list"}&rdquo;
                    </span>
                    {currentList?.contact_count != null && (
                      <> and all <strong>{currentList.contact_count}</strong> contacts</>
                    )}
                    ? This action cannot be undone.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 mt-6">
                <button
                  type="button"
                  disabled={listActionLoading}
                  onClick={() => setShowDeleteListModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-100 rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={listActionLoading}
                  onClick={handleDeleteList}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#EF4444] hover:bg-[#DC2626] rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  {listActionLoading && <Loader2 size={13} className="animate-spin" />}
                  <span>Delete List</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Logout Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-[#172033]">
              Log out of your account?
            </h3>
            <p className="text-xs text-[#64748B] mt-1.5">
              You will need to sign back in to access your campaign workspace.
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#EF4444] hover:bg-[#DC2626] rounded-xl cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JaivikPortal;


"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";

import {
  LayoutDashboard,
  Images,
  Sparkles,
  CalendarDays,
  Cloud,
  Settings,
  Bell,
  Plus,
  ArrowUpRight,
  Image as ImageIcon,
  Users,
  FolderOpen,
  ScanFace,
  X,
  RefreshCw,
  Maximize2,
  Search,
  Upload,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Award,
  Gauge,
  Copy,
  Download,
  SlidersHorizontal,
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000";

type Section =
  | "Overview"
  | "Face Search"
  | "All Photos"
  | "Best Shots"
  | "Duplicates"
  | "Events"
  | "Creator Studio"
  | "Photo Editor";

const menu: {
  name: Section;
  icon: typeof LayoutDashboard;
}[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Face Search", icon: ScanFace },
  { name: "All Photos", icon: Images },
  { name: "Best Shots", icon: Sparkles },
  { name: "Duplicates", icon: Copy },
  { name: "Events", icon: CalendarDays },
  { name: "Creator Studio", icon: ImageIcon },
  { name: "Photo Editor", icon: SlidersHorizontal },
];

type DashboardData = {
  total_photos: number;
  people_indexed: number;
  total_events: number;
  storage_used: string;
};

type Photo = {
  id: string;
  filename: string;
  url: string;
  size_bytes: number;
  created_at: number;
};

type FaceMatch = {
  filename: string;
  similarity: number;
  similarity_percent: number;
  faces_found: number;
  url: string;
};

type DuplicatePhoto = {
  filename: string;
  url: string;
};

type DuplicateGroup = {
  original: string;
  photos: DuplicatePhoto[];
  duplicate_count: number;
};

type EventPhoto = {
  filename: string;
  url: string;
  captured_at: string;
};

type SmartEvent = {
  event_id: number;
  title: string;
  photo_count: number;
  start_time: string;
  end_time: string;
  cover_photo: string;
  photos: EventPhoto[];
};

type SmartAlbum = {
  album_id: string;
  title: string;
  photo_count: number;
  cover_photo: string;
  photos: EventPhoto[];
};

type BestShot = {
  filename: string;
  url: string;
  width: number;
  height: number;
  megapixels: number;
  sharpness: number;
  brightness: number;
  sharpness_score: number;
  exposure_score: number;
  resolution_score: number;
  quality_score: number;
};

export default function Home() {
  const [backendStatus, setBackendStatus] = useState("Connecting...");
  const [activeSection, setActiveSection] =
    useState<Section>("Overview");

  const [dashboard, setDashboard] = useState<DashboardData>({
    total_photos: 0,
    people_indexed: 0,
    total_events: 0,
    storage_used: "0 GB",
  });

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [isLoadingPhotos, setIsLoadingPhotos] = useState(true);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState(false);

  const [selectedPhoto, setSelectedPhoto] =
    useState<Photo | null>(null);

  // FACE SEARCH STATES
  const [isSearchingFace, setIsSearchingFace] = useState(false);
  const [faceSearchError, setFaceSearchError] = useState("");
  const [faceSearchMatches, setFaceSearchMatches] =
    useState<FaceMatch[]>([]);
  const [faceReferenceName, setFaceReferenceName] = useState("");
  const [referencePreview, setReferencePreview] = useState("");

  const [selectedFacePhoto, setSelectedFacePhoto] =
    useState<FaceMatch | null>(null);

  const [searchCompleted, setSearchCompleted] = useState(false);

  // BEST SHOTS STATES
  const [bestShots, setBestShots] = useState<BestShot[]>([]);
  const [isLoadingBestShots, setIsLoadingBestShots] = useState(false);
  const [bestShotsError, setBestShotsError] = useState("");
  const [bestShotsAnalyzed, setBestShotsAnalyzed] = useState(0);
  const [bestShotsSort, setBestShotsSort] = useState<
    "quality_score" | "sharpness_score" | "exposure_score" | "resolution_score"
  >("quality_score");

  // DUPLICATE DETECTION STATES
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [duplicatesScanned, setDuplicatesScanned] = useState(0);
  const [isLoadingDuplicates, setIsLoadingDuplicates] = useState(false);
  const [duplicatesError, setDuplicatesError] = useState("");

  // SMART EVENTS STATES
  const [smartEvents, setSmartEvents] = useState<SmartEvent[]>([]);
  const [eventsPhotoCount, setEventsPhotoCount] = useState(0);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<SmartEvent | null>(null);
  const [selectedEventPhoto, setSelectedEventPhoto] = useState<EventPhoto | null>(null);

  // SMART ALBUMS / CREATOR STUDIO STATES
  const [smartAlbums, setSmartAlbums] = useState<SmartAlbum[]>([]);
  const [albumsPhotoCount, setAlbumsPhotoCount] = useState(0);
  const [isLoadingAlbums, setIsLoadingAlbums] = useState(false);
  const [albumsError, setAlbumsError] = useState("");
  const [selectedAlbum, setSelectedAlbum] = useState<SmartAlbum | null>(null);

  // COLLAGE MAKER STATES
  const [selectedCollagePhotos, setSelectedCollagePhotos] = useState<Photo[]>([]);
  const [collageLayout, setCollageLayout] = useState<"two" | "three">("two");
  const [collageFormat, setCollageFormat] = useState<"story" | "square" | "custom">("square");
  const [customCollageWidth, setCustomCollageWidth] = useState(1800);
  const [customCollageHeight, setCustomCollageHeight] = useState(1200);
  const [isDownloadingCollage, setIsDownloadingCollage] = useState(false);
  const [collageError, setCollageError] = useState("");
  const collageCanvasRef = useRef<HTMLCanvasElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const faceSearchInputRef = useRef<HTMLInputElement>(null);

  // --------------------------------------------------
  // REFRESH DASHBOARD AND GALLERY
  // --------------------------------------------------

  const refreshDashboard = async () => {
    try {
      const healthResponse = await fetch(`${API_URL}/api/health`);

      if (!healthResponse.ok) {
        throw new Error("Backend health check failed");
      }

      const healthData = await healthResponse.json();

      const dashboardResponse = await fetch(
        `${API_URL}/api/dashboard`
      );

      if (!dashboardResponse.ok) {
        throw new Error("Dashboard API failed");
      }

      const dashboardData = await dashboardResponse.json();

      setDashboard(dashboardData);
      setBackendStatus(healthData.status);

      const photosResponse = await fetch(`${API_URL}/api/media`);

      if (!photosResponse.ok) {
        throw new Error("Could not load photos");
      }

      const photosData = await photosResponse.json();

      setPhotos(photosData.photos || []);
    } catch (error) {
      console.error("Backend connection error:", error);
      setBackendStatus("Offline");
    } finally {
      setIsLoadingPhotos(false);
    }
  };

  useEffect(() => {
    refreshDashboard();
  }, []);

  // --------------------------------------------------
  // BEST SHOTS AI
  // --------------------------------------------------

  const fetchBestShots = async () => {
    setIsLoadingBestShots(true);
    setBestShotsError("");

    try {
      const response = await fetch(`${API_URL}/api/best-shots?limit=30`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Best Shots analysis failed.");
      }

      setBestShots(result.best_shots || []);
      setBestShotsAnalyzed(result.total_analyzed || 0);
    } catch (error) {
      console.error("Best Shots error:", error);
      setBestShotsError(
        error instanceof Error
          ? error.message
          : "Could not analyze your photos."
      );
    } finally {
      setIsLoadingBestShots(false);
    }
  };

  useEffect(() => {
    if (activeSection === "Best Shots") {
      fetchBestShots();
    }
  }, [activeSection]);

  // --------------------------------------------------
  // AI DUPLICATE PHOTO DETECTION
  // --------------------------------------------------

  const fetchDuplicates = async () => {
    setIsLoadingDuplicates(true);
    setDuplicatesError("");

    try {
      const response = await fetch(`${API_URL}/api/duplicates?threshold=8`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Duplicate scan failed.");
      }

      setDuplicateGroups(result.duplicate_groups || []);
      setDuplicatesScanned(result.total_scanned || 0);
    } catch (error) {
      console.error("Duplicate detection error:", error);
      setDuplicatesError(
        error instanceof Error ? error.message : "Could not scan for duplicate photos."
      );
    } finally {
      setIsLoadingDuplicates(false);
    }
  };

  useEffect(() => {
    if (activeSection === "Duplicates") {
      fetchDuplicates();
    }
  }, [activeSection]);

  // --------------------------------------------------
  // SMART EVENTS
  // --------------------------------------------------

  const fetchSmartEvents = async () => {
    setIsLoadingEvents(true);
    setEventsError("");

    try {
      const response = await fetch(`${API_URL}/api/events?gap_hours=6`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Smart Events loading failed.");
      }

      setSmartEvents(result.events || []);
      setEventsPhotoCount(result.total_photos || 0);
      setSelectedEvent((current) => {
        if (!current) return null;
        return (result.events || []).find(
          (event: SmartEvent) => event.event_id === current.event_id
        ) || null;
      });
    } catch (error) {
      console.error("Smart Events error:", error);
      setEventsError(
        error instanceof Error ? error.message : "Could not load smart events."
      );
    } finally {
      setIsLoadingEvents(false);
    }
  };

  useEffect(() => {
    if (activeSection === "Events") {
      fetchSmartEvents();
    }
  }, [activeSection]);


  // --------------------------------------------------
  // CREATOR STUDIO - SMART ALBUMS
  // --------------------------------------------------

  const fetchSmartAlbums = async () => {
    setIsLoadingAlbums(true);
    setAlbumsError("");

    try {
      const response = await fetch(`${API_URL}/api/smart-albums`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Smart Albums loading failed.");
      }

      setSmartAlbums(result.albums || []);
      setAlbumsPhotoCount(result.total_photos || 0);
      setSelectedAlbum((current) => {
        if (!current) return null;
        return (result.albums || []).find(
          (album: SmartAlbum) => album.album_id === current.album_id
        ) || null;
      });
    } catch (error) {
      console.error("Smart Albums error:", error);
      setAlbumsError(
        error instanceof Error ? error.message : "Could not load smart albums."
      );
    } finally {
      setIsLoadingAlbums(false);
    }
  };

  useEffect(() => {
    if (activeSection === "Creator Studio") {
      fetchSmartAlbums();
    }
  }, [activeSection]);


  // --------------------------------------------------
  // COLLAGE MAKER
  // --------------------------------------------------

  const toggleCollagePhoto = (photo: Photo) => {
    setCollageError("");
    const alreadySelected = selectedCollagePhotos.some((item) => item.id === photo.id);

    if (alreadySelected) {
      setSelectedCollagePhotos((current) => current.filter((item) => item.id !== photo.id));
      return;
    }

    if (selectedCollagePhotos.length >= 9) {
      setCollageError("You can select up to 9 photos for one collage.");
      return;
    }

    setSelectedCollagePhotos((current) => [...current, photo]);
  };

  const downloadCollage = async () => {
    const canvas = collageCanvasRef.current;
    if (!canvas || selectedCollagePhotos.length < 2) {
      setCollageError("Select at least 2 photos to create a collage.");
      return;
    }

    setIsDownloadingCollage(true);
    setCollageError("");

    try {
      const columns = collageLayout === "two" ? 2 : 3;
      const padding = 30;
      const gap = 18;
      const outputWidth =
        collageFormat === "story" ? 1080 :
        collageFormat === "square" ? 1800 : customCollageWidth;
      const outputHeight =
        collageFormat === "story" ? 1920 :
        collageFormat === "square" ? 1800 : customCollageHeight;

      if (
        !Number.isFinite(outputWidth) ||
        !Number.isFinite(outputHeight) ||
        outputWidth < 600 ||
        outputHeight < 600 ||
        outputWidth > 3000 ||
        outputHeight > 3000
      ) {
        throw new Error("Custom dimensions must be between 600 and 3000 pixels.");
      }

      const rows = Math.ceil(selectedCollagePhotos.length / columns);
      const cellWidth = (outputWidth - padding * 2 - gap * (columns - 1)) / columns;
      const cellHeight = (outputHeight - padding * 2 - gap * (rows - 1)) / rows;

      if (cellWidth <= 0 || cellHeight <= 0) {
        throw new Error("These dimensions are too small for the selected grid.");
      }

      canvas.width = outputWidth;
      canvas.height = outputHeight;

      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not prepare the collage canvas.");

      context.fillStyle = "#0b1119";
      context.fillRect(0, 0, canvas.width, canvas.height);

      for (let index = 0; index < selectedCollagePhotos.length; index += 1) {
        const photo = selectedCollagePhotos[index];
        const response = await fetch(`${API_URL}${photo.url}`);
        if (!response.ok) {
          throw new Error(`Could not load ${photo.filename}.`);
        }

        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);

        try {
          const image = new Image();
          image.src = objectUrl;
          await image.decode();

          const column = index % columns;
          const row = Math.floor(index / columns);
          const x = padding + column * (cellWidth + gap);
          const y = padding + row * (cellHeight + gap);
          const scale = Math.max(cellWidth / image.naturalWidth, cellHeight / image.naturalHeight);
          const sourceWidth = cellWidth / scale;
          const sourceHeight = cellHeight / scale;
          const sourceX = (image.naturalWidth - sourceWidth) / 2;
          const sourceY = (image.naturalHeight - sourceHeight) / 2;

          context.save();
          context.beginPath();
          context.roundRect(x, y, cellWidth, cellHeight, 18);
          context.clip();
          context.drawImage(
            image,
            sourceX,
            sourceY,
            sourceWidth,
            sourceHeight,
            x,
            y,
            cellWidth,
            cellHeight
          );
          context.restore();
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      }

      const output = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Could not export the collage image."));
        }, "image/png");
      });

      const downloadUrl = URL.createObjectURL(output);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `memento-collage-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error("Collage download error:", error);
      setCollageError(
        error instanceof Error ? error.message : "Could not create the collage."
      );
    } finally {
      setIsDownloadingCollage(false);
    }
  };

  // --------------------------------------------------
  // PHOTO UPLOAD
  // --------------------------------------------------

  const handlePhotoUpload = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFiles = event.target.files;

    if (!selectedFiles || selectedFiles.length === 0) return;

    const files = Array.from(selectedFiles);

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    const invalidFiles = files.filter(
      (file) =>
        !allowedTypes.includes(file.type) ||
        file.size > 20 * 1024 * 1024
    );

    if (invalidFiles.length > 0) {
      setUploadError(true);
      setUploadMessage(
        "Only JPG, PNG and WEBP images up to 20 MB each are allowed."
      );
      event.target.value = "";
      return;
    }

    const formData = new FormData();

    files.forEach((file) => {
      formData.append("files", file);
    });

    setIsUploading(true);
    setUploadMessage("");
    setUploadError(false);

    try {
      const response = await fetch(
        `${API_URL}/api/media/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Photo upload failed");
      }

      setUploadMessage(
        `Successfully uploaded ${result.uploaded_count ?? files.length} photo(s)!`
      );

      await refreshDashboard();
    } catch (error) {
      console.error("Upload error:", error);

      setUploadError(true);

      setUploadMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong during upload."
      );
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  };

  // --------------------------------------------------
  // AI FACE SEARCH
  // --------------------------------------------------

  const handleFaceSearch = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setFaceSearchError(
        "Please select a JPG, PNG or WEBP image."
      );
      event.target.value = "";
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setFaceSearchError(
        "Reference photo must be under 20 MB."
      );
      event.target.value = "";
      return;
    }

    // Previous preview cleanup
    if (referencePreview) {
      URL.revokeObjectURL(referencePreview);
    }

    const previewUrl = URL.createObjectURL(file);

    setReferencePreview(previewUrl);
    setFaceReferenceName(file.name);
    setFaceSearchError("");
    setFaceSearchMatches([]);
    setSearchCompleted(false);
    setIsSearchingFace(true);

    const formData = new FormData();

    formData.append("reference", file);
    formData.append("threshold", "0.363");

    try {
      const response = await fetch(
        `${API_URL}/api/face-search`,
        {
          method: "POST",
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Face search failed."
        );
      }

      setFaceSearchMatches(result.matches || []);
      setSearchCompleted(true);
    } catch (error) {
      console.error("Face search error:", error);

      setFaceSearchError(
        error instanceof Error
          ? error.message
          : "Something went wrong during face search."
      );
    } finally {
      setIsSearchingFace(false);
      event.target.value = "";
    }
  };

  // --------------------------------------------------
  // HELPERS
  // --------------------------------------------------

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString(
      "en-IN",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      }
    );
  };

  const resetFaceSearch = () => {
    if (referencePreview) {
      URL.revokeObjectURL(referencePreview);
    }

    setReferencePreview("");
    setFaceReferenceName("");
    setFaceSearchMatches([]);
    setFaceSearchError("");
    setSearchCompleted(false);
  };

  const stats = [
    {
      label: "Total Photos",
      value: dashboard.total_photos,
      icon: Images,
    },
    {
      label: "People Indexed",
      value: dashboard.people_indexed,
      icon: Users,
    },
    {
      label: "Events",
      value: dashboard.total_events,
      icon: CalendarDays,
    },
    {
      label: "Storage Used",
      value: dashboard.storage_used,
      icon: FolderOpen,
    },
  ];

  const isOnline = backendStatus === "healthy";

  const bestMatches = [...faceSearchMatches]
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 30);

  const sortedBestShots = [...bestShots].sort(
    (a, b) => b[bestShotsSort] - a[bestShotsSort]
  );

  // --------------------------------------------------
  // PHOTO CARD
  // --------------------------------------------------

  const renderMatchCard = (
    match: FaceMatch,
    index?: number
  ) => (
    <button
      key={`${match.filename}-${index ?? "all"}`}
      onClick={() => setSelectedFacePhoto(match)}
      className="group text-left bg-[#111720] border border-white/10 rounded-2xl overflow-hidden hover:border-cyan-400/50 transition"
    >
      <div className="relative aspect-square overflow-hidden bg-black">
        {typeof index === "number" && (
          <span className="absolute top-3 left-3 z-10 bg-black/80 text-cyan-300 text-xs px-2.5 py-1 rounded-lg">
            #{index + 1}
          </span>
        )}

        <img
          src={`${API_URL}${match.url}`}
          alt="Matching face"
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
        />

        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
          <Maximize2
            size={25}
            className="text-white opacity-0 group-hover:opacity-100 transition"
          />
        </div>
      </div>

      <div className="p-3">
        <p
          className="text-xs text-gray-300 truncate"
          title={match.filename}
        >
          {match.filename}
        </p>

        <p className="text-cyan-300 text-sm font-semibold mt-2">
          {match.similarity_percent.toFixed(2)}% similarity
        </p>

        <p className="text-gray-500 text-xs mt-1">
          {match.faces_found} face(s) detected
        </p>
      </div>
    </button>
  );

  // --------------------------------------------------
  // MAIN UI
  // --------------------------------------------------

  return (
    <main className="min-h-screen bg-[#090b10] text-white flex">

      {/* HIDDEN PHOTO INPUT */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        multiple
        hidden
        onChange={handlePhotoUpload}
      />

      {/* HIDDEN FACE SEARCH INPUT */}
      <input
        ref={faceSearchInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        hidden
        onChange={handleFaceSearch}
      />

      {/* SIDEBAR */}
      <aside className="hidden md:flex w-64 border-r border-white/10 p-6 flex-col shrink-0">

        <div className="flex items-center gap-3 mb-12">
          <div className="bg-cyan-400 text-black p-2 rounded-xl">
            <ScanFace size={23} />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-wide">
              MEMENTO
            </h1>

            <p className="text-[10px] tracking-[4px] text-cyan-400">
              AI STUDIO
            </p>
          </div>
        </div>

        <p className="text-xs text-gray-500 mb-4">
          WORKSPACE
        </p>

        <nav className="space-y-2">
          {menu.map((item) => (
            <button
              key={item.name}
              onClick={() => setActiveSection(item.name)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${
                activeSection === item.name
                  ? "bg-cyan-400/10 text-cyan-300 border border-cyan-400/20"
                  : "text-gray-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <item.icon size={19} />

              <span className="text-sm">
                {item.name}
              </span>
            </button>
          ))}
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-2xl bg-[#121923] border border-white/10 p-4">
            <Cloud className="text-cyan-400 mb-3" />

            <p className="text-sm font-semibold">
              Connect your Drive
            </p>

            <p className="text-xs text-gray-500 mt-1">
              Find your memories across cloud storage.
            </p>

            <button className="text-cyan-300 text-xs mt-4">
              Connect Drive →
            </button>
          </div>

          <div className="flex items-center gap-3 text-gray-400 p-3 cursor-pointer">
            <Settings size={18} />
            <span className="text-sm">Settings</span>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <section className="flex-1 min-w-0">

        {/* HEADER */}
        <header className="min-h-20 border-b border-white/10 flex items-center justify-between px-5 md:px-10 py-4 gap-4">

          <div>
            <p className="text-xs text-gray-500">
              WORKSPACE / {activeSection.toUpperCase()}
            </p>

            <h2 className="text-lg font-semibold mt-1">
              {activeSection}
            </h2>
          </div>

          <div className="flex items-center gap-4">

            <div className="flex items-center gap-2 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  isOnline
                    ? "bg-green-400 shadow-[0_0_10px_#4ade80]"
                    : backendStatus === "Connecting..."
                    ? "bg-yellow-400 animate-pulse"
                    : "bg-red-400"
                }`}
              />

              <span className="text-gray-400 hidden sm:block">
                {isOnline ? "AI Server Online" : backendStatus}
              </span>
            </div>

            <button className="text-gray-400 hover:text-white">
              <Bell size={20} />
            </button>

            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center font-bold text-black">
              M
            </div>

          </div>
        </header>

        {/* PAGE CONTENT */}
        <div className="p-5 md:p-10 max-w-7xl mx-auto">

          {/* ========================================
              OVERVIEW PAGE
          ======================================== */}

          {activeSection === "Overview" && (
            <>
              {/* WELCOME */}
              <div className="flex flex-col md:flex-row justify-between gap-5 mb-9">

                <div>
                  <p className="text-cyan-400 text-sm mb-2">
                    ✦ YOUR AI MEMORY ASSISTANT
                  </p>

                  <h1 className="text-3xl md:text-4xl font-bold">
                    Every memory,{" "}
                    <span className="text-cyan-400">
                      found.
                    </span>
                  </h1>

                  <p className="text-gray-400 mt-3 text-sm">
                    Search people, discover moments and organize your memories.
                  </p>
                </div>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="bg-cyan-400 hover:bg-cyan-300 text-black font-semibold px-5 py-3 rounded-xl flex items-center gap-2 h-fit transition disabled:opacity-50"
                >
                  <Plus size={19} />
                  {isUploading ? "Uploading..." : "Import Photos"}
                </button>
              </div>

              {/* STATISTICS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">

                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-[#111720] border border-white/10 rounded-2xl p-5 hover:border-cyan-400/30 transition"
                  >
                    <div className="flex justify-between text-gray-400">
                      <span className="text-sm">
                        {stat.label}
                      </span>

                      <stat.icon
                        size={19}
                        className="text-cyan-400"
                      />
                    </div>

                    <h3 className="text-3xl font-bold mt-5">
                      {stat.value}
                    </h3>

                    <p className="text-xs text-gray-500 mt-2">
                      Your workspace
                    </p>
                  </div>
                ))}

              </div>

              {/* UPLOAD MESSAGE */}
              {uploadMessage && (
                <div
                  className={`mb-6 rounded-xl border p-4 text-sm ${
                    uploadError
                      ? "bg-red-500/10 border-red-500/20 text-red-300"
                      : "bg-cyan-400/10 border-cyan-400/20 text-cyan-300"
                  }`}
                >
                  {uploadMessage}
                </div>
              )}

              {/* FEATURE CARDS */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                <div className="lg:col-span-2 bg-gradient-to-br from-[#122432] to-[#111720] border border-cyan-400/20 rounded-3xl p-7 md:p-9">

                  <div className="w-12 h-12 rounded-2xl bg-cyan-400/10 flex items-center justify-center text-cyan-400 mb-6">
                    <ScanFace size={27} />
                  </div>

                  <p className="text-cyan-300 text-xs tracking-widest mb-3">
                    AI POWERED SEARCH
                  </p>

                  <h2 className="text-2xl md:text-3xl font-bold max-w-md">
                    Find every photo of a person in seconds.
                  </h2>

                  <p className="text-gray-400 text-sm mt-3 max-w-md">
                    Upload a reference photo. Our AI will find matching faces across your photo library.
                  </p>

                  <button
                    onClick={() => setActiveSection("Face Search")}
                    className="mt-7 bg-cyan-400 hover:bg-cyan-300 text-black rounded-xl px-5 py-3 font-semibold text-sm flex items-center gap-2 transition"
                  >
                    Start Face Search
                    <ArrowUpRight size={17} />
                  </button>

                </div>

                <div className="bg-[#111720] border border-white/10 rounded-3xl p-6">

                  <Sparkles
                    className="text-cyan-400 mb-5"
                    size={25}
                  />

                  <h3 className="text-lg font-bold">
                    Smart Curation
                  </h3>

                  <p className="text-gray-400 text-sm mt-2">
                    Discover your sharpest photos, best expressions and unique moments.
                  </p>

                  <div className="mt-8 border-t border-white/10 pt-5">
                    <p className="text-xs text-gray-500">
                      STATUS
                    </p>

                    <p className="text-sm text-cyan-300 mt-2">
                      {dashboard.total_photos > 0
                        ? "Photos imported"
                        : "Waiting for media"}
                    </p>
                  </div>

                </div>
              </div>

              {/* RECENT PHOTOS */}
              <div className="mt-10">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <p className="text-cyan-400 text-xs tracking-widest mb-2">
                      YOUR COLLECTION
                    </p>

                    <h2 className="text-2xl font-bold">
                      Recent Photos
                      <span className="text-gray-500 text-base font-normal ml-3">
                        {photos.length} photos
                      </span>
                    </h2>
                  </div>

                  <button
                    onClick={() => setActiveSection("All Photos")}
                    className="text-cyan-300 text-sm hover:text-cyan-200"
                  >
                    View all →
                  </button>
                </div>

                <PhotoGallery
                  photos={photos.slice(0, 5)}
                  isLoading={isLoadingPhotos}
                  onSelect={setSelectedPhoto}
                  formatDate={formatDate}
                  formatFileSize={formatFileSize}
                  onAdd={() => fileInputRef.current?.click()}
                />
              </div>
            </>
          )}

          {/* ========================================
              FACE SEARCH PAGE
          ======================================== */}

          {activeSection === "Face Search" && (
            <div>

              <div className="mb-8">
                <p className="text-cyan-400 text-xs tracking-widest mb-2">
                  INTELLIGENT PHOTO DISCOVERY
                </p>

                <h1 className="text-3xl md:text-4xl font-bold">
                  Find your{" "}
                  <span className="text-cyan-400">
                    people.
                  </span>
                </h1>

                <p className="text-gray-400 text-sm mt-3">
                  Upload a reference face and discover matching memories from your collection.
                </p>
              </div>

              {/* REFERENCE UPLOAD */}
              <div className="bg-gradient-to-br from-[#122432] to-[#111720] border border-cyan-400/20 rounded-3xl p-6 md:p-8">

                <div className="flex flex-col md:flex-row gap-7 items-center">

                  <div className="w-full md:w-52 shrink-0">
                    <div className="aspect-square rounded-2xl border border-dashed border-cyan-400/40 bg-[#090f17] overflow-hidden flex items-center justify-center">

                      {referencePreview ? (
                        <img
                          src={referencePreview}
                          alt="Reference face preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center p-5">
                          <ScanFace
                            size={45}
                            className="text-cyan-400 mx-auto mb-3"
                          />
                          <p className="text-xs text-gray-500">
                            Reference photo preview
                          </p>
                        </div>
                      )}

                    </div>
                  </div>

                  <div className="flex-1 w-full">

                    <p className="text-cyan-300 text-xs tracking-widest mb-3">
                      REFERENCE PHOTO
                    </p>

                    <h2 className="text-2xl font-bold">
                      Who are you looking for?
                    </h2>

                    <p className="text-gray-400 text-sm mt-3 max-w-xl">
                      Select a clear photo containing the person you want to find. YuNet and SFace will scan your uploaded gallery for matching faces.
                    </p>

                    {faceReferenceName && (
                      <div className="flex items-center gap-2 mt-4 text-sm text-cyan-300">
                        <CheckCircle2 size={16} />
                        <span className="break-all">
                          {faceReferenceName}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-3 mt-6">

                      <button
                        onClick={() =>
                          faceSearchInputRef.current?.click()
                        }
                        disabled={isSearchingFace}
                        className="bg-cyan-400 hover:bg-cyan-300 text-black font-semibold px-6 py-3 rounded-xl flex items-center gap-2 transition disabled:opacity-50"
                      >
                        <Upload size={18} />
                        {faceReferenceName
                          ? "Change Photo"
                          : "Choose Reference Photo"}
                      </button>

                      {faceReferenceName && (
                        <button
                          onClick={resetFaceSearch}
                          disabled={isSearchingFace}
                          className="border border-white/10 hover:bg-white/5 text-gray-300 px-5 py-3 rounded-xl text-sm transition"
                        >
                          Reset Search
                        </button>
                      )}

                    </div>

                    <p className="text-gray-600 text-xs mt-4">
                      JPG, PNG or WEBP · Maximum 20 MB
                    </p>

                  </div>
                </div>
              </div>

              {/* SEARCH PROGRESS */}
              {isSearchingFace && (
                <div className="mt-8 bg-[#111720] border border-cyan-400/20 rounded-2xl p-8 text-center">

                  <RefreshCw
                    size={35}
                    className="animate-spin text-cyan-400 mx-auto mb-4"
                  />

                  <h3 className="font-semibold text-lg">
                    Searching your memories...
                  </h3>

                  <p className="text-gray-400 text-sm mt-2">
                    AI is detecting and comparing faces in your gallery.
                  </p>

                  <div className="w-full max-w-sm mx-auto h-1.5 bg-white/10 rounded-full mt-6 overflow-hidden">
                    <div className="h-full w-2/3 bg-cyan-400 rounded-full animate-pulse" />
                  </div>

                </div>
              )}

              {/* ERROR */}
              {faceSearchError && (
                <div className="mt-6 flex items-start gap-3 bg-red-500/10 border border-red-500/20 text-red-300 rounded-2xl p-5">
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">
                      Face Search Error
                    </p>
                    <p className="text-sm mt-1">
                      {faceSearchError}
                    </p>
                  </div>
                </div>
              )}

              {/* SEARCH RESULTS */}
              {searchCompleted && !isSearchingFace && (
                <div className="mt-10">

                  {/* RESULT SUMMARY */}
                  <div className="flex flex-col sm:flex-row justify-between gap-4 mb-8">

                    <div>
                      <p className="text-cyan-400 text-xs tracking-widest">
                        SEARCH COMPLETED
                      </p>

                      <h2 className="text-2xl md:text-3xl font-bold mt-2">
                        Your matching memories
                      </h2>

                      <p className="text-gray-400 text-sm mt-2">
                        {faceSearchMatches.length} matching photos found.
                      </p>
                    </div>

                    <div className="bg-[#111720] border border-white/10 rounded-2xl px-6 py-4">
                      <p className="text-gray-500 text-xs">
                        TOTAL MATCHES
                      </p>

                      <p className="text-3xl font-bold text-cyan-400 mt-1">
                        {faceSearchMatches.length}
                      </p>
                    </div>

                  </div>

                  {faceSearchMatches.length === 0 ? (
                    <div className="bg-[#111720] border border-white/10 rounded-3xl p-12 text-center">

                      <Search
                        size={40}
                        className="text-gray-500 mx-auto mb-5"
                      />

                      <h3 className="text-xl font-semibold">
                        No matching photos found
                      </h3>

                      <p className="text-gray-500 text-sm mt-3">
                        Try a clearer reference photo or adjust the matching threshold later.
                      </p>

                    </div>
                  ) : (
                    <>
                      {/* ALL MATCHES */}
                      <section className="mb-14">

                        <div className="flex flex-wrap justify-between items-end gap-3 mb-6">

                          <div>
                            <p className="text-cyan-400 text-xs tracking-widest mb-2">
                              COMPLETE COLLECTION
                            </p>

                            <h3 className="text-2xl font-bold">
                              All Matches
                            </h3>

                            <p className="text-gray-500 text-sm mt-2">
                              Every photo that passed the similarity threshold.
                            </p>
                          </div>

                          <span className="text-cyan-300 text-sm">
                            {faceSearchMatches.length} photos
                          </span>

                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                          {faceSearchMatches.map((match, index) =>
                            renderMatchCard(match, index)
                          )}
                        </div>

                      </section>

                      {/* BEST 30 */}
                      <section>

                        <div className="flex flex-wrap justify-between items-end gap-3 mb-6">

                          <div>
                            <p className="text-cyan-400 text-xs tracking-widest mb-2">
                              AI SELECTED HIGHLIGHTS
                            </p>

                            <h3 className="text-2xl font-bold flex items-center gap-2">
                              <Sparkles
                                className="text-cyan-400"
                                size={24}
                              />
                              Best 30 Photos
                            </h3>

                            <p className="text-gray-500 text-sm mt-2">
                              Your highest-scoring matches, ranked by similarity.
                            </p>
                          </div>

                          <span className="text-cyan-300 text-sm">
                            Top {bestMatches.length}
                          </span>

                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                          {bestMatches.map((match, index) =>
                            renderMatchCard(match, index)
                          )}
                        </div>

                      </section>
                    </>
                  )}

                  <p className="text-gray-600 text-xs mt-10">
                    Similarity scores are not probabilities of identity.
                    Please verify matches visually.
                  </p>

                </div>
              )}

            </div>
          )}

          {/* ========================================
              ALL PHOTOS PAGE
          ======================================== */}

          {activeSection === "All Photos" && (
            <div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">

                <div>
                  <p className="text-cyan-400 text-xs tracking-widest mb-2">
                    YOUR COLLECTION
                  </p>

                  <h1 className="text-3xl font-bold">
                    All Photos
                  </h1>

                  <p className="text-gray-500 text-sm mt-2">
                    {photos.length} uploaded memories.
                  </p>
                </div>

                <div className="flex gap-3">

                  <button
                    onClick={refreshDashboard}
                    disabled={isLoadingPhotos}
                    className="flex items-center gap-2 border border-white/10 hover:border-cyan-400/40 rounded-xl px-4 py-3 text-sm text-gray-300 transition"
                  >
                    <RefreshCw
                      size={16}
                      className={isLoadingPhotos ? "animate-spin" : ""}
                    />
                    Refresh
                  </button>

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="flex items-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-black rounded-xl px-4 py-3 text-sm font-semibold transition"
                  >
                    <Plus size={17} />
                    Add Photos
                  </button>

                </div>
              </div>

              {uploadMessage && (
                <div
                  className={`mb-6 rounded-xl border p-4 text-sm ${
                    uploadError
                      ? "bg-red-500/10 border-red-500/20 text-red-300"
                      : "bg-cyan-400/10 border-cyan-400/20 text-cyan-300"
                  }`}
                >
                  {uploadMessage}
                </div>
              )}

              <PhotoGallery
                photos={photos}
                isLoading={isLoadingPhotos}
                onSelect={setSelectedPhoto}
                formatDate={formatDate}
                formatFileSize={formatFileSize}
                onAdd={() => fileInputRef.current?.click()}
              />

            </div>
          )}

          {/* ========================================
              BEST SHOTS AI PAGE
          ======================================== */}

          {activeSection === "Best Shots" && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-8">
                <div>
                  <p className="text-cyan-400 text-xs tracking-widest mb-2">
                    AI POWERED PHOTO CURATION
                  </p>
                  <h1 className="text-3xl md:text-4xl font-bold">
                    Your best <span className="text-cyan-400">shots.</span>
                  </h1>
                  <p className="text-gray-400 text-sm mt-3 max-w-2xl">
                    Memento AI analyzes sharpness, exposure and resolution to rank the strongest photos in your collection.
                  </p>
                </div>

                <button
                  onClick={fetchBestShots}
                  disabled={isLoadingBestShots}
                  className="flex items-center justify-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-black font-semibold px-5 py-3 rounded-xl transition disabled:opacity-50"
                >
                  <RefreshCw size={17} className={isLoadingBestShots ? "animate-spin" : ""} />
                  {isLoadingBestShots ? "Analyzing..." : "Analyze Again"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Photos analyzed <Images size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold mt-4">{bestShotsAnalyzed}</p>
                </div>
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Best shots selected <Award size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold mt-4">{bestShots.length}</p>
                </div>
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Top quality score <Gauge size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold text-cyan-300 mt-4">
                    {bestShots.length ? `${bestShots[0].quality_score.toFixed(2)}%` : "—"}
                  </p>
                </div>
              </div>

              {bestShotsError && (
                <div className="mb-6 flex items-start gap-3 bg-red-500/10 border border-red-500/20 text-red-300 rounded-2xl p-5">
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">Best Shots Error</p>
                    <p className="text-sm mt-1">{bestShotsError}</p>
                  </div>
                </div>
              )}

              {isLoadingBestShots ? (
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-12 text-center">
                  <RefreshCw size={30} className="animate-spin text-cyan-400 mx-auto mb-4" />
                  <h3 className="font-semibold">Analyzing your photo library...</h3>
                  <p className="text-gray-500 text-sm mt-2">Checking sharpness, brightness and resolution.</p>
                </div>
              ) : bestShots.length === 0 && !bestShotsError ? (
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-12 text-center">
                  <Sparkles size={34} className="text-cyan-400 mx-auto mb-4" />
                  <h3 className="font-semibold text-lg">No photos to rank yet</h3>
                  <p className="text-gray-500 text-sm mt-2">Import photos into your library, then analyze again.</p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-6 bg-cyan-400 hover:bg-cyan-300 text-black rounded-xl px-5 py-3 text-sm font-semibold"
                  >
                    <Plus size={16} className="inline mr-2" />
                    Import Photos
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
                    <div>
                      <p className="text-cyan-400 text-xs tracking-widest mb-2">RANKED BY AI QUALITY</p>
                      <h2 className="text-2xl font-bold">Best 30 Photos</h2>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <span className="text-cyan-300 text-sm">Top {sortedBestShots.length} of {bestShotsAnalyzed}</span>
                      <select
                        value={bestShotsSort}
                        onChange={(event) => setBestShotsSort(event.target.value as typeof bestShotsSort)}
                        className="bg-[#111720] border border-white/10 text-gray-200 text-sm rounded-xl px-4 py-3 outline-none focus:border-cyan-400/50"
                        aria-label="Sort best shots"
                      >
                        <option value="quality_score">Sort: Overall quality</option>
                        <option value="sharpness_score">Sort: Sharpness</option>
                        <option value="exposure_score">Sort: Exposure</option>
                        <option value="resolution_score">Sort: Resolution</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                    {sortedBestShots.map((shot, index) => (
                      <article
                        key={shot.filename}
                        className="bg-[#111720] border border-white/10 rounded-2xl overflow-hidden hover:border-cyan-400/40 transition"
                      >
                        <div className="relative aspect-[4/3] bg-black overflow-hidden">
                          <img
                            src={`${API_URL}${shot.url}`}
                            alt={shot.filename}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-3 left-3 bg-black/80 text-cyan-300 text-xs font-semibold px-3 py-1.5 rounded-lg">
                            #{index + 1} BEST
                          </span>
                          <span className="absolute top-3 right-3 bg-cyan-400 text-black text-sm font-bold px-3 py-1.5 rounded-lg">
                            {shot.quality_score.toFixed(1)}%
                          </span>
                        </div>

                        <div className="p-4">
                          <p className="text-sm text-gray-200 truncate" title={shot.filename}>
                            {shot.filename}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {shot.width} × {shot.height} · {shot.megapixels.toFixed(2)} MP
                          </p>

                          <div className="mt-4 space-y-3">
                            {[
                              { label: "Sharpness", value: shot.sharpness_score },
                              { label: "Exposure", value: shot.exposure_score },
                              { label: "Resolution", value: shot.resolution_score },
                            ].map((metric) => (
                              <div key={metric.label}>
                                <div className="flex justify-between text-xs mb-1.5">
                                  <span className="text-gray-400">{metric.label}</span>
                                  <span className="text-gray-200">{metric.value.toFixed(1)}%</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-cyan-400"
                                    style={{ width: `${Math.max(0, Math.min(100, metric.value))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>

                  <p className="text-gray-600 text-xs mt-8">
                    Quality scores are heuristic estimates based on image sharpness, exposure and resolution; they are not a guarantee of photographic quality.
                  </p>
                </>
              )}
            </div>
          )}

          {/* ========================================
              DUPLICATE DETECTION PAGE
          ======================================== */}

          {activeSection === "Duplicates" && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-8">
                <div>
                  <p className="text-cyan-400 text-xs tracking-widest mb-2">
                    SMART LIBRARY CLEANUP
                  </p>
                  <h1 className="text-3xl md:text-4xl font-bold">
                    Find <span className="text-cyan-400">duplicates.</span>
                  </h1>
                  <p className="text-gray-400 text-sm mt-3 max-w-2xl">
                    Detect identical and visually similar photos in your uploaded collection.
                    Review each group before deciding what to keep.
                  </p>
                </div>

                <button
                  onClick={fetchDuplicates}
                  disabled={isLoadingDuplicates}
                  className="flex items-center justify-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-black font-semibold px-5 py-3 rounded-xl transition disabled:opacity-50"
                >
                  <RefreshCw size={17} className={isLoadingDuplicates ? "animate-spin" : ""} />
                  {isLoadingDuplicates ? "Scanning..." : "Scan Again"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Photos scanned <Images size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold mt-4">{duplicatesScanned}</p>
                </div>
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Duplicate groups <Copy size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold mt-4">{duplicateGroups.length}</p>
                </div>
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Extra copies found <Images size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold text-cyan-300 mt-4">
                    {duplicateGroups.reduce((total, group) => total + group.duplicate_count, 0)}
                  </p>
                </div>
              </div>

              {duplicatesError && (
                <div className="mb-6 flex items-start gap-3 bg-red-500/10 border border-red-500/20 text-red-300 rounded-2xl p-5">
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">Duplicate Scan Error</p>
                    <p className="text-sm mt-1">{duplicatesError}</p>
                  </div>
                </div>
              )}

              {isLoadingDuplicates ? (
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-12 text-center">
                  <RefreshCw size={30} className="animate-spin text-cyan-400 mx-auto mb-4" />
                  <h3 className="font-semibold">Scanning your photo library...</h3>
                  <p className="text-gray-500 text-sm mt-2">Comparing visual fingerprints of your photos.</p>
                </div>
              ) : duplicateGroups.length === 0 && !duplicatesError ? (
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-12 text-center">
                  <CheckCircle2 size={36} className="text-cyan-400 mx-auto mb-4" />
                  <h3 className="font-semibold text-lg">No duplicate groups found</h3>
                  <p className="text-gray-500 text-sm mt-2">
                    Your current collection has no photos matching the scan threshold.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {duplicateGroups.map((group, groupIndex) => (
                    <section key={`${group.original}-${groupIndex}`} className="bg-[#111720] border border-white/10 rounded-2xl p-5 md:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                        <div>
                          <p className="text-cyan-400 text-xs tracking-widest mb-1">DUPLICATE GROUP {groupIndex + 1}</p>
                          <h2 className="text-lg font-semibold">{group.photos.length} similar photos</h2>
                        </div>
                        <span className="text-xs text-gray-300 bg-white/5 border border-white/10 rounded-lg px-3 py-2">
                          {group.duplicate_count} extra {group.duplicate_count === 1 ? "copy" : "copies"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {group.photos.map((photo) => {
                          const isOriginal = photo.filename === group.original;
                          return (
                            <article key={photo.filename} className={`overflow-hidden rounded-xl border ${isOriginal ? "border-cyan-400/40" : "border-white/10"} bg-[#090b10]`}>
                              <div className="relative aspect-[4/3] bg-black">
                                <img
                                  src={`${API_URL}${photo.url}`}
                                  alt={photo.filename}
                                  loading="lazy"
                                  className="w-full h-full object-cover"
                                />
                                <span className={`absolute top-3 left-3 text-xs font-semibold px-3 py-1.5 rounded-lg ${isOriginal ? "bg-cyan-400 text-black" : "bg-black/80 text-gray-200"}`}>
                                  {isOriginal ? "Reference photo" : "Similar photo"}
                                </span>
                              </div>
                              <div className="p-3">
                                <p className="text-xs text-gray-300 truncate" title={photo.filename}>{photo.filename}</p>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              )}

              <p className="text-gray-600 text-xs mt-8">
                Similarity is based on perceptual image fingerprints. Review photos yourself before deleting anything; this page does not delete files.
              </p>
            </div>
          )}

          {/* ========================================
              SMART EVENTS PAGE
          ======================================== */}

          {activeSection === "Events" && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-8">
                <div>
                  <p className="text-cyan-400 text-xs tracking-widest mb-2">
                    AUTOMATIC MEMORY TIMELINE
                  </p>
                  <h1 className="text-3xl md:text-4xl font-bold">
                    Your moments, <span className="text-cyan-400">organized.</span>
                  </h1>
                  <p className="text-gray-400 text-sm mt-3 max-w-2xl">
                    Memento groups uploaded photos into events using their capture date and time.
                  </p>
                </div>

                <button
                  onClick={fetchSmartEvents}
                  disabled={isLoadingEvents}
                  className="flex items-center justify-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-black font-semibold px-5 py-3 rounded-xl transition disabled:opacity-50"
                >
                  <RefreshCw size={17} className={isLoadingEvents ? "animate-spin" : ""} />
                  {isLoadingEvents ? "Organizing..." : "Refresh Events"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Photos organized <Images size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold mt-4">{eventsPhotoCount}</p>
                </div>
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Events discovered <CalendarDays size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold mt-4">{smartEvents.length}</p>
                </div>
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Grouping interval <RefreshCw size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold text-cyan-300 mt-4">6 hours</p>
                </div>
              </div>

              {eventsError && (
                <div className="mb-6 flex items-start gap-3 bg-red-500/10 border border-red-500/20 text-red-300 rounded-2xl p-5">
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">Smart Events Error</p>
                    <p className="text-sm mt-1">{eventsError}</p>
                  </div>
                </div>
              )}

              {isLoadingEvents ? (
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-12 text-center">
                  <RefreshCw size={30} className="animate-spin text-cyan-400 mx-auto mb-4" />
                  <h3 className="font-semibold">Organizing your memories...</h3>
                  <p className="text-gray-500 text-sm mt-2">Reading photo timestamps and grouping nearby moments.</p>
                </div>
              ) : smartEvents.length === 0 && !eventsError ? (
                <div className="bg-[#111720] border border-white/10 rounded-3xl p-12 text-center">
                  <CalendarDays size={36} className="text-cyan-400 mx-auto mb-4" />
                  <h3 className="font-semibold text-lg">No events found yet</h3>
                  <p className="text-gray-500 text-sm mt-2">
                    Upload photos with capture dates to let Memento organize them into events.
                  </p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-6 bg-cyan-400 hover:bg-cyan-300 text-black rounded-xl px-5 py-3 text-sm font-semibold"
                  >
                    <Plus size={16} className="inline mr-2" />
                    Import Photos
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-end justify-between gap-3 mb-5">
                    <div>
                      <p className="text-cyan-400 text-xs tracking-widest mb-2">YOUR TIMELINE</p>
                      <h2 className="text-2xl font-bold">Discovered Events</h2>
                    </div>
                    <span className="text-cyan-300 text-sm">{smartEvents.length} event(s)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                    {smartEvents.map((event) => (
                      <button
                        key={event.event_id}
                        onClick={() => setSelectedEvent(
                          selectedEvent?.event_id === event.event_id ? null : event
                        )}
                        className={`group text-left bg-[#111720] border rounded-2xl overflow-hidden transition ${
                          selectedEvent?.event_id === event.event_id
                            ? "border-cyan-400/60"
                            : "border-white/10 hover:border-cyan-400/40"
                        }`}
                      >
                        <div className="relative aspect-[16/10] bg-black overflow-hidden">
                          <img
                            src={`${API_URL}${event.cover_photo}`}
                            alt={event.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                          <span className="absolute top-3 left-3 bg-black/75 text-cyan-300 text-xs font-semibold px-3 py-1.5 rounded-lg">
                            EVENT {event.event_id}
                          </span>
                          <span className="absolute bottom-3 right-3 bg-black/75 text-white text-xs px-3 py-1.5 rounded-lg">
                            {event.photo_count} photos
                          </span>
                        </div>
                        <div className="p-4">
                          <h3 className="text-lg font-semibold">{event.title}</h3>
                          <p className="text-gray-500 text-xs mt-2">
                            {new Date(event.start_time).toLocaleString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                          <p className="text-cyan-300 text-xs mt-3">
                            {selectedEvent?.event_id === event.event_id
                              ? "Hide photos ↑"
                              : "View event photos →"}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  {selectedEvent && (
                    <section className="mt-10">
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
                        <div>
                          <p className="text-cyan-400 text-xs tracking-widest mb-2">EVENT COLLECTION</p>
                          <h2 className="text-2xl font-bold">{selectedEvent.title}</h2>
                          <p className="text-gray-500 text-sm mt-2">
                            {selectedEvent.photos.length} photos · Select any photo to preview it.
                          </p>
                        </div>
                        <button
                          onClick={() => setSelectedEvent(null)}
                          className="text-gray-400 hover:text-white text-sm"
                        >
                          Close event
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                        {selectedEvent.photos.map((photo) => (
                          <button
                            key={photo.filename}
                            onClick={() => setSelectedEventPhoto(photo)}
                            className="group text-left bg-[#111720] border border-white/10 rounded-xl overflow-hidden hover:border-cyan-400/50 transition"
                          >
                            <div className="aspect-square bg-black overflow-hidden">
                              <img
                                src={`${API_URL}${photo.url}`}
                                alt={photo.filename}
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                              />
                            </div>
                            <div className="p-3">
                              <p className="text-xs text-gray-300 truncate" title={photo.filename}>
                                {photo.filename}
                              </p>
                              <p className="text-[10px] text-gray-500 mt-2">
                                {new Date(photo.captured_at).toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}

              <p className="text-gray-600 text-xs mt-8">
                Events are currently grouped by photo timestamps with a 6-hour gap. If EXIF capture time is unavailable, the backend falls back to the file timestamp; event names are date-based.
              </p>
            </div>
          )}

          {/* CREATOR STUDIO - SMART ALBUMS */}
          {activeSection === "Creator Studio" && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-8">
                <div>
                  <p className="text-cyan-400 text-xs tracking-widest mb-2">
                    YOUR MEMORIES, BEAUTIFULLY ORGANIZED
                  </p>
                  <h1 className="text-3xl md:text-4xl font-bold">
                    Creator <span className="text-cyan-400">Studio.</span>
                  </h1>
                  <p className="text-gray-400 text-sm mt-3 max-w-2xl">
                    Automatically turn your photo library into monthly memory albums.
                    Open an album to explore every photo inside.
                  </p>
                </div>

                <button
                  onClick={fetchSmartAlbums}
                  disabled={isLoadingAlbums}
                  className="flex items-center justify-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-black font-semibold px-5 py-3 rounded-xl transition disabled:opacity-50"
                >
                  <RefreshCw size={17} className={isLoadingAlbums ? "animate-spin" : ""} />
                  {isLoadingAlbums ? "Organizing..." : "Refresh Albums"}
                </button>
              </div>

              {/* COLLAGE MAKER */}
              <section className="mb-10 bg-[#111720] border border-cyan-400/20 rounded-3xl p-5 md:p-7">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5 mb-6">
                  <div>
                    <p className="text-cyan-400 text-xs tracking-widest mb-2">CREATE SOMETHING TO KEEP</p>
                    <h2 className="text-2xl font-bold">Collage <span className="text-cyan-400">Maker.</span></h2>
                    <p className="text-gray-400 text-sm mt-2 max-w-2xl">
                      Choose 2–9 photos, pick a grid and export your memory collage as a PNG.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setCollageLayout("two")}
                      className={`px-4 py-2.5 rounded-xl border text-sm transition ${
                        collageLayout === "two"
                          ? "bg-cyan-400 text-black border-cyan-400 font-semibold"
                          : "bg-white/5 text-gray-300 border-white/10 hover:border-cyan-400/40"
                      }`}
                    >
                      2-column
                    </button>
                    <button
                      onClick={() => setCollageLayout("three")}
                      className={`px-4 py-2.5 rounded-xl border text-sm transition ${
                        collageLayout === "three"
                          ? "bg-cyan-400 text-black border-cyan-400 font-semibold"
                          : "bg-white/5 text-gray-300 border-white/10 hover:border-cyan-400/40"
                      }`}
                    >
                      3-column
                    </button>
                    <button
                      onClick={() => setSelectedCollagePhotos([])}
                      disabled={selectedCollagePhotos.length === 0}
                      className="px-4 py-2.5 rounded-xl border border-white/10 text-gray-300 text-sm hover:bg-white/5 disabled:opacity-40"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="mb-6 rounded-2xl border border-white/10 bg-[#090b10] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <p className="text-sm font-semibold">Export format</p>
                      <p className="text-xs text-gray-500 mt-1">Choose a social-ready size or set your own dimensions.</p>
                    </div>
                    <span className="text-xs text-cyan-300">
                      {collageFormat === "story"
                        ? "1080 × 1920 px"
                        : collageFormat === "square"
                        ? "1800 × 1800 px"
                        : `${customCollageWidth} × ${customCollageHeight} px`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setCollageFormat("story")}
                      className={`rounded-xl border px-4 py-2.5 text-sm transition ${
                        collageFormat === "story"
                          ? "border-cyan-400 bg-cyan-400 text-black font-semibold"
                          : "border-white/10 bg-white/5 text-gray-300 hover:border-cyan-400/40"
                      }`}
                    >
                      Instagram Story · 9:16
                    </button>
                    <button
                      onClick={() => setCollageFormat("square")}
                      className={`rounded-xl border px-4 py-2.5 text-sm transition ${
                        collageFormat === "square"
                          ? "border-cyan-400 bg-cyan-400 text-black font-semibold"
                          : "border-white/10 bg-white/5 text-gray-300 hover:border-cyan-400/40"
                      }`}
                    >
                      Instagram Post · 1:1
                    </button>
                    <button
                      onClick={() => setCollageFormat("custom")}
                      className={`rounded-xl border px-4 py-2.5 text-sm transition ${
                        collageFormat === "custom"
                          ? "border-cyan-400 bg-cyan-400 text-black font-semibold"
                          : "border-white/10 bg-white/5 text-gray-300 hover:border-cyan-400/40"
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                  {collageFormat === "custom" && (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                      <label className="text-xs text-gray-400">
                        Width (600–3000 px)
                        <input
                          type="number"
                          min={600}
                          max={3000}
                          value={customCollageWidth}
                          onChange={(event) => setCustomCollageWidth(Number(event.target.value))}
                          className="mt-2 w-full rounded-xl border border-white/10 bg-[#111720] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/50"
                        />
                      </label>
                      <label className="text-xs text-gray-400">
                        Height (600–3000 px)
                        <input
                          type="number"
                          min={600}
                          max={3000}
                          value={customCollageHeight}
                          onChange={(event) => setCustomCollageHeight(Number(event.target.value))}
                          className="mt-2 w-full rounded-xl border border-white/10 bg-[#111720] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/50"
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <p className="text-sm text-gray-300">
                    <span className="text-cyan-300 font-semibold">{selectedCollagePhotos.length}/9</span> photos selected
                  </p>
                  <button
                    onClick={downloadCollage}
                    disabled={selectedCollagePhotos.length < 2 || isDownloadingCollage}
                    className="flex items-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-black font-semibold px-5 py-3 rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isDownloadingCollage ? (
                      <RefreshCw size={17} className="animate-spin" />
                    ) : (
                      <Download size={17} />
                    )}
                    {isDownloadingCollage ? "Creating..." : "Download Collage"}
                  </button>
                </div>

                {collageError && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
                    <AlertCircle size={17} className="shrink-0 mt-0.5" />
                    {collageError}
                  </div>
                )}

                {selectedCollagePhotos.length > 0 && (
                  <div className="mb-6 rounded-2xl border border-white/10 bg-[#090b10] p-3 md:p-4">
                    <p className="text-xs text-gray-500 tracking-widest mb-3">LIVE PREVIEW</p>
                    <div className={`grid ${collageLayout === "two" ? "grid-cols-2" : "grid-cols-3"} gap-2 md:gap-3`}>
                      {selectedCollagePhotos.map((photo) => (
                        <div key={photo.id} className="relative aspect-square overflow-hidden rounded-xl bg-black">
                          <img
                            src={`${API_URL}${photo.url}`}
                            alt={photo.filename}
                            className="w-full h-full object-cover"
                          />
                          <button
                            onClick={() => toggleCollagePhoto(photo)}
                            className="absolute top-2 right-2 rounded-lg bg-black/75 px-2 py-1 text-xs text-white hover:bg-red-500/90"
                            aria-label={`Remove ${photo.filename} from collage`}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 mb-3">
                  <h3 className="font-semibold">Select photos</h3>
                  <span className="text-xs text-gray-500">Click a photo to add or remove it</span>
                </div>

                {photos.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
                    <Images size={30} className="mx-auto text-gray-500 mb-3" />
                    <p className="text-gray-400 text-sm">Import photos first to start creating a collage.</p>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-4 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-black"
                    >
                      <Plus size={15} className="inline mr-2" />Import Photos
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {photos.map((photo) => {
                      const isSelected = selectedCollagePhotos.some((item) => item.id === photo.id);
                      const selectionNumber = selectedCollagePhotos.findIndex((item) => item.id === photo.id) + 1;
                      return (
                        <button
                          key={photo.id}
                          onClick={() => toggleCollagePhoto(photo)}
                          aria-pressed={isSelected}
                          className={`group relative aspect-square overflow-hidden rounded-xl border-2 transition ${
                            isSelected ? "border-cyan-400" : "border-white/10 hover:border-white/30"
                          }`}
                        >
                          <img
                            src={`${API_URL}${photo.url}`}
                            alt={photo.filename}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          <span className={`absolute inset-0 transition ${
                            isSelected ? "bg-cyan-400/15" : "bg-black/0 group-hover:bg-black/20"
                          }`} />
                          <span className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                            isSelected ? "bg-cyan-400 text-black" : "bg-black/65 text-white"
                          }`}>
                            {isSelected ? selectionNumber : "+"}
                          </span>
                          <span className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-2 text-left text-[10px] text-white truncate">
                            {photo.filename}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <canvas ref={collageCanvasRef} className="hidden" />
              </section>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Photos organized <Images size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold mt-4">{albumsPhotoCount}</p>
                </div>
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Smart albums <FolderOpen size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-3xl font-bold mt-4">{smartAlbums.length}</p>
                </div>
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-sm">
                    Organization <CalendarDays size={18} className="text-cyan-400" />
                  </div>
                  <p className="text-lg font-bold text-cyan-300 mt-5">By month</p>
                </div>
              </div>

              {albumsError && (
                <div className="mb-6 flex items-start gap-3 bg-red-500/10 border border-red-500/20 text-red-300 rounded-2xl p-5">
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">Smart Albums Error</p>
                    <p className="text-sm mt-1">{albumsError}</p>
                  </div>
                </div>
              )}

              {isLoadingAlbums ? (
                <div className="bg-[#111720] border border-white/10 rounded-2xl p-12 text-center">
                  <RefreshCw size={30} className="animate-spin text-cyan-400 mx-auto mb-4" />
                  <h3 className="font-semibold">Creating your memory albums...</h3>
                  <p className="text-gray-500 text-sm mt-2">Organizing photos by capture month.</p>
                </div>
              ) : smartAlbums.length === 0 && !albumsError ? (
                <div className="bg-[#111720] border border-white/10 rounded-3xl p-12 text-center">
                  <FolderOpen size={38} className="text-cyan-400 mx-auto mb-5" />
                  <h3 className="text-xl font-semibold">No albums yet</h3>
                  <p className="text-gray-500 text-sm mt-2">
                    Import photos into your library to automatically create your first album.
                  </p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-6 bg-cyan-400 hover:bg-cyan-300 text-black rounded-xl px-5 py-3 text-sm font-semibold"
                  >
                    <Plus size={16} className="inline mr-2" />
                    Import Photos
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div>
                      <p className="text-cyan-400 text-xs tracking-widest mb-2">YOUR COLLECTIONS</p>
                      <h2 className="text-2xl font-bold">Memory Albums</h2>
                    </div>
                    <span className="text-cyan-300 text-sm">{smartAlbums.length} albums</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                    {smartAlbums.map((album) => (
                      <button
                        key={album.album_id}
                        onClick={() => setSelectedAlbum(album)}
                        className="group text-left bg-[#111720] border border-white/10 rounded-2xl overflow-hidden hover:border-cyan-400/50 transition"
                      >
                        <div className="relative aspect-[16/10] bg-black overflow-hidden">
                          <img
                            src={`${API_URL}${album.cover_photo}`}
                            alt={`${album.title} album cover`}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                          <span className="absolute top-3 left-3 bg-black/75 text-cyan-300 text-xs px-3 py-1.5 rounded-lg">
                            SMART ALBUM
                          </span>
                          <span className="absolute bottom-3 right-3 bg-black/75 text-white text-xs px-3 py-1.5 rounded-lg">
                            {album.photo_count} photos
                          </span>
                        </div>
                        <div className="p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-semibold text-lg truncate">{album.title}</h3>
                            <p className="text-xs text-gray-500 mt-1">Monthly photo collection</p>
                          </div>
                          <ArrowUpRight size={19} className="text-cyan-400 shrink-0" />
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {selectedAlbum && (
                <section className="mt-10 bg-[#111720] border border-cyan-400/20 rounded-3xl p-5 md:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                    <div>
                      <p className="text-cyan-400 text-xs tracking-widest mb-2">ALBUM COLLECTION</p>
                      <h2 className="text-2xl font-bold">{selectedAlbum.title}</h2>
                      <p className="text-gray-500 text-sm mt-2">
                        {selectedAlbum.photos.length} photos · Select any photo to preview it.
                      </p>
                    </div>
                    <button
                      onClick={() => setSelectedAlbum(null)}
                      className="text-gray-400 hover:text-white text-sm border border-white/10 rounded-xl px-4 py-2"
                    >
                      Close album
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {selectedAlbum.photos.map((photo) => (
                      <button
                        key={photo.filename}
                        onClick={() => setSelectedEventPhoto(photo)}
                        className="group text-left bg-[#090b10] border border-white/10 rounded-xl overflow-hidden hover:border-cyan-400/50 transition"
                      >
                        <div className="aspect-square bg-black overflow-hidden">
                          <img
                            src={`${API_URL}${photo.url}`}
                            alt={photo.filename}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        </div>
                        <div className="p-3">
                          <p className="text-xs text-gray-300 truncate" title={photo.filename}>
                            {photo.filename}
                          </p>
                          <p className="text-[10px] text-gray-500 mt-2">
                            {new Date(photo.captured_at).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <p className="text-gray-600 text-xs mt-8">
                Albums are currently grouped by photo capture month. If EXIF capture time is unavailable,
                the backend uses the file timestamp. Photos are organized into albums without moving or deleting originals.
              </p>
            </div>
          )}

          {/* PHOTO EDITOR PAGE */}
          {activeSection === "Photo Editor" && (
            <PhotoEditor photos={photos} />
          )}

          {/* FOOTER */}
          <footer className="text-center text-gray-600 text-xs mt-12">
            MEMENTO AI © 2026 · YOUR VISUAL MEMORIES, INTELLIGENTLY FOUND
          </footer>

        </div>
      </section>

      {/* ========================================
          FULL PHOTO PREVIEW
      ======================================== */}

      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedPhoto(null)}
        >

          <div
            className="relative w-full max-w-5xl bg-[#111720] border border-white/10 rounded-2xl overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="flex justify-between items-center p-4 border-b border-white/10">

              <div className="min-w-0 pr-4">
                <h3 className="text-sm font-semibold truncate">
                  {selectedPhoto.filename}
                </h3>

                <p className="text-xs text-gray-500 mt-1">
                  {formatDate(selectedPhoto.created_at)}
                  {" · "}
                  {formatFileSize(selectedPhoto.size_bytes)}
                </p>
              </div>

              <button
                onClick={() => setSelectedPhoto(null)}
                className="shrink-0 p-2 rounded-lg hover:bg-white/10 text-gray-300"
                aria-label="Close preview"
              >
                <X size={22} />
              </button>

            </div>

            <div className="flex items-center justify-center bg-black/40 p-3 min-h-[250px] max-h-[75vh]">
              <img
                src={`${API_URL}${selectedPhoto.url}`}
                alt={selectedPhoto.filename}
                className="max-h-[70vh] max-w-full object-contain rounded-lg"
              />
            </div>

          </div>
        </div>
      )}

      {/* ========================================
          FACE MATCH PREVIEW
      ======================================== */}

      {selectedFacePhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedFacePhoto(null)}
        >

          <div
            className="relative w-full max-w-5xl bg-[#111720] border border-white/10 rounded-2xl overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="flex justify-between items-center p-4 border-b border-white/10">

              <div className="min-w-0">
                <h3 className="text-sm font-semibold truncate">
                  {selectedFacePhoto.filename}
                </h3>

                <p className="text-cyan-300 text-xs mt-1">
                  {selectedFacePhoto.similarity_percent.toFixed(2)}% similarity
                </p>
              </div>

              <button
                onClick={() => setSelectedFacePhoto(null)}
                className="p-2 rounded-lg hover:bg-white/10 text-gray-300"
              >
                <X size={22} />
              </button>

            </div>

            <div className="flex items-center justify-center bg-black/40 p-3 min-h-[250px] max-h-[75vh]">
              <img
                src={`${API_URL}${selectedFacePhoto.url}`}
                alt="Face search result"
                className="max-h-[70vh] max-w-full object-contain rounded-lg"
              />
            </div>

          </div>
        </div>
      )}

      {/* SMART EVENT PHOTO PREVIEW */}
      {selectedEventPhoto && (
        <div
          className="fixed inset-0 z-[70] bg-black/95 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedEventPhoto(null)}
        >
          <div
            className="relative w-full max-w-5xl bg-[#111720] border border-white/10 rounded-2xl overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex justify-between items-center p-4 border-b border-white/10">
              <div className="min-w-0 pr-4">
                <h3 className="text-sm font-semibold truncate">{selectedEventPhoto.filename}</h3>
                <p className="text-xs text-gray-500 mt-1">
                  {new Date(selectedEventPhoto.captured_at).toLocaleString("en-IN")}
                </p>
              </div>
              <button
                onClick={() => setSelectedEventPhoto(null)}
                className="shrink-0 p-2 rounded-lg hover:bg-white/10 text-gray-300"
                aria-label="Close event photo preview"
              >
                <X size={22} />
              </button>
            </div>
            <div className="flex items-center justify-center bg-black/40 p-3 min-h-[250px] max-h-[75vh]">
              <img
                src={`${API_URL}${selectedEventPhoto.url}`}
                alt={selectedEventPhoto.filename}
                className="max-h-[70vh] max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

    </main>
  );
}

// --------------------------------------------------
// REUSABLE PHOTO GALLERY
// --------------------------------------------------

function PhotoGallery({
  photos,
  isLoading,
  onSelect,
  formatDate,
  formatFileSize,
  onAdd,
}: {
  photos: Photo[];
  isLoading: boolean;
  onSelect: (photo: Photo) => void;
  formatDate: (timestamp: number) => string;
  formatFileSize: (bytes: number) => string;
  onAdd: () => void;
}) {
  if (isLoading) {
    return (
      <div className="bg-[#111720] border border-white/10 rounded-2xl p-12 text-center">
        <RefreshCw
          className="animate-spin text-cyan-400 mx-auto mb-4"
          size={28}
        />
        <p className="text-gray-400 text-sm">
          Loading your memories...
        </p>
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className="bg-[#111720] border border-white/10 rounded-3xl p-12 text-center">

        <div className="mx-auto w-16 h-16 rounded-2xl bg-cyan-400/10 flex items-center justify-center text-cyan-400 mb-5">
          <Images size={30} />
        </div>

        <h3 className="font-semibold text-lg">
          No photos yet
        </h3>

        <p className="text-gray-500 text-sm mt-2">
          Import your first photos to start your visual memory collection.
        </p>

        <button
          onClick={onAdd}
          className="mt-6 bg-cyan-400 hover:bg-cyan-300 text-black rounded-xl px-5 py-3 text-sm font-semibold"
        >
          <Plus size={16} className="inline mr-2" />
          Import Photos
        </button>

      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">

      {photos.map((photo) => (
        <button
          key={photo.id}
          onClick={() => onSelect(photo)}
          className="group text-left bg-[#111720] border border-white/10 rounded-2xl overflow-hidden hover:border-cyan-400/50 transition"
        >

          <div className="relative aspect-square overflow-hidden bg-[#090b10]">

            <img
              src={`${API_URL}${photo.url}`}
              alt={photo.filename}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
            />

            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
              <Maximize2
                size={25}
                className="text-white opacity-0 group-hover:opacity-100 transition"
              />
            </div>

          </div>

          <div className="p-3">

            <p
              className="text-xs text-gray-300 truncate"
              title={photo.filename}
            >
              {photo.filename}
            </p>

            <div className="flex justify-between items-center mt-2 gap-2">

              <span className="text-[10px] text-gray-500">
                {formatDate(photo.created_at)}
              </span>

              <span className="text-[10px] text-cyan-400">
                {formatFileSize(photo.size_bytes)}
              </span>

            </div>

          </div>

        </button>
      ))}

    </div>
  );
}

// --------------------------------------------------
// PHOTO EDITOR
// --------------------------------------------------

function PhotoEditor({ photos }: { photos: Photo[] }) {
  const [selectedPhotoId, setSelectedPhotoId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageError, setImageError] = useState("");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [preset, setPreset] = useState("original");
  const [rotation, setRotation] = useState(0);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  const selectedPhoto = photos.find((photo) => photo.id === selectedPhotoId);

  useEffect(() => {
    if (!selectedPhotoId && photos.length > 0) {
      setSelectedPhotoId(photos[0].id);
    }
  }, [photos, selectedPhotoId]);

  useEffect(() => {
    if (!selectedPhoto) {
      setImageUrl("");
      return;
    }

    let cancelled = false;
    let objectUrl = "";

    setImageUrl("");
    setImageError("");

    const loadImage = async () => {
      try {
        const response = await fetch(`${API_URL}${selectedPhoto.url}`);
        if (!response.ok) throw new Error("Could not load this photo.");
        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setImageUrl(objectUrl);
      } catch (error) {
        if (!cancelled) {
          setImageError(error instanceof Error ? error.message : "Photo loading failed.");
        }
      }
    };

    loadImage();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedPhoto]);

  const filters: Record<string, string> = {
    original: "none",
    vintage: "sepia(35%)",
    mono: "grayscale(100%)",
    warm: "sepia(20%) saturate(125%)",
    cool: "saturate(110%) hue-rotate(12deg)",
  };

  // CSS rejects values such as "none brightness(120%)". Build the
  // filter list without the "none" keyword so Original adjustments work too.
  const editedFilter = [
    filters[preset] === "none" ? "" : filters[preset],
    `brightness(${brightness}%)`,
    `contrast(${contrast}%)`,
    `saturate(${saturation}%)`,
  ].filter(Boolean).join(" ");

  const previewFilter = showOriginal ? "none" : editedFilter;

  const resetEditor = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setPreset("original");
    setRotation(0);
    setShowOriginal(false);
  };

  const exportPhoto = async () => {
    const image = imageRef.current;
    if (!image || !image.complete || !image.naturalWidth) {
      setImageError("Please wait for the photo to load.");
      return;
    }

    setIsExporting(true);
    setImageError("");

    try {
      const angle = ((rotation % 360) + 360) % 360;
      const sideways = angle === 90 || angle === 270;
      const canvas = document.createElement("canvas");
      canvas.width = sideways ? image.naturalHeight : image.naturalWidth;
      canvas.height = sideways ? image.naturalWidth : image.naturalHeight;

      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create the edited image.");

      context.translate(canvas.width / 2, canvas.height / 2);
      context.rotate((angle * Math.PI) / 180);
      context.filter = editedFilter;
      context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error("Could not export the image."));
        }, "image/png");
      });

      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `memento-edited-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const rangeControl = (
    label: string,
    value: number,
    setter: (value: number) => void,
  ) => (
    <div className="mb-6">
      <div className="flex justify-between text-sm mb-3">
        <span className="text-gray-300">{label}</span>
        <span className="text-cyan-300">{value}%</span>
      </div>
      <input
        type="range"
        min="0"
        max="200"
        value={value}
        onChange={(event) => setter(Number(event.target.value))}
        className="w-full accent-cyan-400 cursor-pointer"
      />
    </div>
  );

  if (photos.length === 0) {
    return (
      <div className="bg-[#111720] border border-white/10 rounded-3xl p-12 text-center">
        <SlidersHorizontal size={40} className="text-cyan-400 mx-auto mb-4" />
        <h2 className="text-xl font-bold">No photos to edit</h2>
        <p className="text-gray-500 text-sm mt-2">Import photos into your library to start editing.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <p className="text-cyan-400 text-xs tracking-widest mb-2">CREATIVE WORKSPACE</p>
        <h1 className="text-3xl md:text-4xl font-bold">Photo <span className="text-cyan-400">Editor.</span></h1>
        <p className="text-gray-400 text-sm mt-3">Enhance your memories. Original photos always remain untouched.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6">
        <div className="bg-[#111720] border border-white/10 rounded-3xl p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="min-w-0">
              <p className="text-xs text-gray-500">CURRENT PHOTO</p>
              <p className="text-sm text-gray-200 truncate mt-1">{selectedPhoto?.filename ?? "Choose a photo"}</p>
            </div>
            <button onClick={() => setShowOriginal((value) => !value)} className="border border-white/10 rounded-xl px-4 py-2 text-xs text-cyan-300 hover:bg-white/5">
              {showOriginal ? "Show Edited" : "Show Original"}
            </button>
          </div>

          <div className="min-h-[300px] md:min-h-[480px] rounded-2xl bg-[#080b10] flex items-center justify-center overflow-hidden p-4">
            {imageUrl ? (
              <img
                ref={imageRef}
                src={imageUrl}
                alt="Photo editor preview"
                className="max-w-full max-h-[65vh] object-contain transition-all duration-200"
                style={{ filter: previewFilter, transform: showOriginal ? "none" : `rotate(${rotation}deg)` }}
              />
            ) : (
              <div className="text-center">
                <Images size={35} className="text-gray-500 mx-auto mb-3" />
                <p className="text-gray-500 text-sm">{imageError || "Loading photo..."}</p>
              </div>
            )}
          </div>

          {imageError && <p className="text-red-400 text-sm mt-4">{imageError}</p>}

          <div className="flex flex-wrap gap-3 mt-5">
            <button onClick={() => setRotation((value) => (value - 90 + 360) % 360)} className="flex-1 border border-white/10 rounded-xl py-3 text-sm hover:bg-white/5">↶ Rotate Left</button>
            <button onClick={() => setRotation((value) => (value + 90) % 360)} className="flex-1 border border-white/10 rounded-xl py-3 text-sm hover:bg-white/5">↷ Rotate Right</button>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-[#111720] border border-white/10 rounded-3xl p-5">
            <h2 className="font-semibold mb-4">Select Photo</h2>
            <select
              value={selectedPhotoId}
              onChange={(event) => { setSelectedPhotoId(event.target.value); resetEditor(); }}
              className="w-full bg-[#090b10] border border-white/10 rounded-xl p-3 text-sm text-white outline-none"
            >
              {photos.map((photo) => <option key={photo.id} value={photo.id}>{photo.filename}</option>)}
            </select>
          </div>

          <div className="bg-[#111720] border border-white/10 rounded-3xl p-5">
            <h2 className="font-semibold mb-5">Adjustments</h2>
            {rangeControl("Brightness", brightness, setBrightness)}
            {rangeControl("Contrast", contrast, setContrast)}
            {rangeControl("Saturation", saturation, setSaturation)}
          </div>

          <div className="bg-[#111720] border border-white/10 rounded-3xl p-5">
            <h2 className="font-semibold mb-4">Creative Filters</h2>
            <div className="grid grid-cols-2 gap-2">
              {[["original", "Original"], ["vintage", "Vintage"], ["mono", "B&W"], ["warm", "Warm"], ["cool", "Cool"]].map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => { setPreset(value); setShowOriginal(false); }}
                  className={`rounded-xl border p-3 text-sm transition ${preset === value ? "border-cyan-400 bg-cyan-400/10 text-cyan-300" : "border-white/10 text-gray-400 hover:bg-white/5"}`}
                >{label}</button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <button onClick={resetEditor} className="w-full border border-white/10 rounded-xl py-3 text-sm text-gray-300 hover:bg-white/5">Reset All Adjustments</button>
            <button onClick={exportPhoto} disabled={!imageUrl || isExporting} className="w-full bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-black font-bold rounded-xl py-4 flex items-center justify-center gap-2 transition">
              <Download size={18} />{isExporting ? "Exporting..." : "Download Edited Photo"}
            </button>
          </div>

          <p className="text-xs text-gray-600 leading-relaxed">Editing and export happen in your browser. The original photo in Memento AI is not modified.</p>
        </div>
      </div>
    </div>
  );
}


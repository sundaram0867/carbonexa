
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Mountain,
  Activity,
  FileText,
  RefreshCw,
  Layers,
  Download,
  TrendingUp,
  Leaf,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  MapPinned,
  ZoomIn,
  ZoomOut,
  BriefcaseBusiness,
  Wallet,
  SlidersHorizontal,
  GripVertical,
  ArrowUp,
  ArrowDown,
  EyeOff,
  Maximize2,
  Minimize2,
} from "lucide-react";
import "./Dashboard.css";
import operationsImage from "../assets/section-operations.jpg";
import geologyImage from "../assets/section-records.jpg";
import reportingImage from "../assets/section-reporting-field.jpg";
import OpenStreetMapMineMap from "../components/OpenStreetMapMineMap";
import { getMiningDataset, miningDatasets } from "../data/miningIntelligenceData";
import {
  dashboardWidgets,
  defaultDashboardLayout,
  loadDashboardLayout,
  saveDashboardLayout,
} from "../services/dashboardLayoutService";
import { showToast } from "../services/toastService";
import { getReportsWorkspacePath, getRoleWorkspacePath } from "../services/rbac";
import { serializeCsvRows } from "../utils/csvExport.js";

const dashboardSlides = [
  {
    image: operationsImage,
    eyebrow: "MINING OPERATIONS OVERVIEW",
    title: "Mining Intelligence Dashboard",
    description: "Monitor mining production, environmental performance, and reports.",
    action: "Explore intelligence",
    path: "/intelligence",
    badge: "Mining intelligence",
    position: "center 54%",
  },
  {
    image: geologyImage,
    eyebrow: "GEOLOGICAL DATA INTELLIGENCE",
    title: "Geological Data Intelligence",
    description: "Transform geological records, borehole data, and spatial information into actionable insights.",
    action: "Explore geological data",
    path: "/analysis",
    badge: "Geology & GIS",
    position: "center 52%",
  },
  {
    image: reportingImage,
    eyebrow: "AI-POWERED REPORTING INTELLIGENCE",
    title: "AI-Powered Reporting Intelligence",
    description: "Generate evidence-linked geological and mining reports with AI-powered analysis and expert verification.",
    action: "Explore reporting",
    path: "/reports",
    badge: "Reporting intelligence",
    position: "center 54%",
  },
];

const AUTOPLAY_DELAY = 4000;
const SLIDE_TRANSITION_DURATION = 700;

const productionData = [
  { month: "Jan", actual: 4.2, target: 4.5 },
  { month: "Feb", actual: 5.1, target: 4.8 },
  { month: "Mar", actual: 6.3, target: 6.0 },
  { month: "Apr", actual: 6.8, target: 6.7 },
  { month: "May", actual: 7.1, target: 7.0 },
  { month: "Jun", actual: 8.1, target: 7.5 },
  { month: "Jul", actual: 7.6, target: 7.8 },
  { month: "Aug", actual: 8.4, target: 8.0 },
  { month: "Sep", actual: 8.0, target: 8.2 },
  { month: "Oct", actual: 8.8, target: 8.5 },
  { month: "Nov", actual: 9.1, target: 8.8 },
  { month: "Dec", actual: 9.4, target: 9.0 },
];

const environmentalData = [
  { month: "Jan", air: 72, water: 80 },
  { month: "Feb", air: 75, water: 78 },
  { month: "Mar", air: 69, water: 83 },
  { month: "Apr", air: 78, water: 85 },
  { month: "May", air: 82, water: 81 },
  { month: "Jun", air: 86, water: 88 },
  { month: "Jul", air: 84, water: 86 },
  { month: "Aug", air: 88, water: 90 },
  { month: "Sep", air: 85, water: 89 },
  { month: "Oct", air: 90, water: 91 },
  { month: "Nov", air: 92, water: 90 },
  { month: "Dec", air: 94, water: 93 },
];

const activityData = [
  { name: "Mine Design", value: 30, color: "#554fb4" },
  { name: "Coal Mining", value: 40, color: "#146c6c" },
  { name: "Environment", value: 25, color: "#168a78" },
  { name: "Geology", value: 20, color: "#4f9d98" },
  { name: "Safety", value: 15, color: "#8bbdb3" },
];

const reportData = [
  { month: "Jan", engineering: 18, geological: 28, mining: 22, environment: 12, safety: 8 },
  { month: "Feb", engineering: 21, geological: 32, mining: 26, environment: 14, safety: 9 },
  { month: "Mar", engineering: 19, geological: 35, mining: 28, environment: 18, safety: 11 },
  { month: "Apr", engineering: 23, geological: 40, mining: 30, environment: 20, safety: 12 },
  { month: "May", engineering: 25, geological: 38, mining: 27, environment: 16, safety: 10 },
  { month: "Jun", engineering: 22, geological: 42, mining: 31, environment: 19, safety: 14 },
  { month: "Jul", engineering: 27, geological: 39, mining: 29, environment: 21, safety: 13 },
  { month: "Aug", engineering: 28, geological: 44, mining: 33, environment: 23, safety: 15 },
  { month: "Sep", engineering: 26, geological: 41, mining: 32, environment: 20, safety: 14 },
  { month: "Oct", engineering: 31, geological: 46, mining: 35, environment: 24, safety: 17 },
  { month: "Nov", engineering: 33, geological: 48, mining: 37, environment: 25, safety: 18 },
  { month: "Dec", engineering: 35, geological: 51, mining: 39, environment: 27, safety: 20 },
];

const recentReports = [
  {
    id: 6,
    name: "Mine Design Review",
    project: "Jharia Block",
    type: "Engineering",
    date: "Sep 30, 2026",
    status: "In Review",
  },
  {
    id: 1,
    name: "Geological Survey Report",
    project: "Jharia Block",
    type: "Geological",
    date: "Jun 28, 2026",
    status: "Approved",
  },
  {
    id: 2,
    name: "Monthly Production Report",
    project: "Bokaro Project",
    type: "Mining",
    date: "Jun 27, 2026",
    status: "In Review",
  },
  {
    id: 3,
    name: "Environmental Impact Assessment",
    project: "North Karanpura",
    type: "Environmental",
    date: "Jun 26, 2026",
    status: "Approved",
  },
  {
    id: 4,
    name: "Safety Compliance Report",
    project: "Talcher Coalfield",
    type: "Safety",
    date: "Jun 25, 2026",
    status: "Draft",
  },
  {
    id: 5,
    name: "Hydrogeological Analysis",
    project: "Ib Valley",
    type: "Geological",
    date: "Jun 24, 2026",
    status: "In Review",
  },
];

const dashboardRoleReportContent = {
  mining_engineer: {
    title: "Engineering Reports",
    categories: ["Engineering"],
    activityCategories: ["Mine Design"],
    series: [{ key: "engineering", label: "Engineering", color: "#554fb4" }],
    showProduction: true,
    showEnvironmental: false,
    showActivityDistribution: false,
  },
  geologist: {
    title: "Geology Reports",
    categories: ["Geological"],
    activityCategories: ["Geology"],
    series: [{ key: "geological", label: "Geological", color: "#146c6c" }],
    showProduction: false,
    showEnvironmental: false,
    showActivityDistribution: false,
  },
  operational_manager: {
    title: "Operations Reports",
    categories: ["Mining"],
    activityCategories: ["Coal Mining"],
    series: [{ key: "mining", label: "Mining", color: "#168a78" }],
    showProduction: true,
    showEnvironmental: true,
    showActivityDistribution: false,
  },
  compliance_reporting: {
    title: "Compliance Reports",
    categories: ["Environmental", "Safety"],
    activityCategories: ["Environment", "Safety"],
    series: [
      { key: "environment", label: "Environment", color: "#4f9d98" },
      { key: "safety", label: "Safety", color: "#8bbdb3" },
    ],
    showProduction: false,
    showEnvironmental: true,
    showActivityDistribution: true,
  },
};

const initialReportSeriesForRole = (role) => {
  const seriesKeys = ["engineering", "geological", "mining", "environment", "safety"];
  const visibleKeys = (dashboardRoleReportContent[role] || dashboardRoleReportContent.operational_manager)
    .series.map((series) => series.key);
  return Object.fromEntries(seriesKeys.map((key) => [key, visibleKeys.includes(key)]));
};

const tooltipStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #dce4ed",
  borderRadius: "8px",
  color: "#243247",
  fontSize: "12px",
};

function DashboardWidget({
  id,
  label,
  order,
  isCustomizing,
  onMove,
  onHide,
  onDragStart,
  onDrop,
  children,
}) {
  const index = order;

  return (
    <div
      data-dashboard-widget={id}
      className={`dashboard-widget-wrapper dashboard-reveal${isCustomizing ? " is-customizing" : ""}`}
      style={{ order }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }}
      onDrop={(event) => onDrop(event, id)}
    >
      {isCustomizing && (
        <div className="dashboard-widget-manage-row">
          <button
            type="button"
            className="dashboard-widget-drag-handle"
            draggable
            aria-label={`Drag to reorder ${label}`}
            onDragStart={(event) => onDragStart(event, id)}
          >
            <GripVertical size={15} aria-hidden="true" />
            <span>{label}</span>
          </button>
          <div className="dashboard-widget-order-controls">
            <button
              type="button"
              aria-label={`Move ${label} up`}
              disabled={index === 0}
              onClick={() => onMove(id, -1)}
            >
              <ArrowUp size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Move ${label} down`}
              disabled={index === dashboardWidgets.length - 1}
              onClick={() => onMove(id, 1)}
            >
              <ArrowDown size={14} aria-hidden="true" />
            </button>
            <button type="button" className="dashboard-widget-hide" onClick={() => onHide(id)}>
              <EyeOff size={14} aria-hidden="true" /> Hide
            </button>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

function AnimatedMetric({ value, prefersReducedMotion }) {
  const [displayValue, setDisplayValue] = useState(() => (
    prefersReducedMotion ? value : 0
  ));

  useEffect(() => {
    if (prefersReducedMotion || value === 0) {
      const frameId = window.requestAnimationFrame(() => setDisplayValue(value));
      return () => window.cancelAnimationFrame(frameId);
    }

    let frameId;
    const startTime = window.performance.now();
    const duration = 750;
    const animate = (currentTime) => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const easedProgress = 1 - ((1 - progress) ** 3);
      const decimalPlaces = Math.min(String(value).split(".")[1]?.length || 0, 3);
      const precision = 10 ** decimalPlaces;
      setDisplayValue(Math.round(value * precision * easedProgress) / precision);
      if (progress < 1) frameId = window.requestAnimationFrame(animate);
    };

    frameId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frameId);
  }, [prefersReducedMotion, value]);

  return <span aria-hidden="true">{new Intl.NumberFormat().format(displayValue)}</span>;
}

function Dashboard({
  activeProject,
  projects = [],
  role = "operational_manager",
  intelligencePreferences,
  datasetId,
  onDatasetChange = () => {},
  selectedSectorId,
  onSelectSector = () => {},
}) {
  const navigate = useNavigate();
  const dashboardRootRef = useRef(null);
  const [initialDashboardLayout] = useState(loadDashboardLayout);
  const [dashboardLayout, setDashboardLayout] = useState(initialDashboardLayout.layout);
  const [dashboardLayoutError, setDashboardLayoutError] = useState(initialDashboardLayout.error);
  const [isCustomizingDashboard, setIsCustomizingDashboard] = useState(false);
  const [mapZoom, setMapZoom] = useState(1);
  const [fullscreenChartId, setFullscreenChartId] = useState(null);
  const [fullscreenError, setFullscreenError] = useState("");
  const [period, setPeriod] = useState("6");
  const [showTarget, setShowTarget] = useState(true);
  const [showWater, setShowWater] = useState(true);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [selectedProductionMonth, setSelectedProductionMonth] = useState(null);
  const [selectedEnvironmentMonth, setSelectedEnvironmentMonth] = useState(null);
  const [selectedReportMonth, setSelectedReportMonth] = useState(null);
  const [visibleReportSeries, setVisibleReportSeries] = useState(() => initialReportSeriesForRole(role));
  const [selectedReport, setSelectedReport] = useState(null);
  const [trackIndex, setTrackIndex] = useState(1);
  const [trackTransitionEnabled, setTrackTransitionEnabled] = useState(true);
  const [autoplayResetKey, setAutoplayResetKey] = useState(0);
  const [isAutoplayPaused, setIsAutoplayPaused] = useState(false);
  const [isCarouselHovered, setIsCarouselHovered] = useState(false);
  const [isCarouselFocused, setIsCarouselFocused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const touchStartX = useRef(null);
  const dashboardWidgetOrder = dashboardLayout.order;
  const activeSlide = (trackIndex - 1 + dashboardSlides.length) % dashboardSlides.length;
  const isCarouselPaused = isAutoplayPaused || isCarouselHovered || isCarouselFocused;
  const slideTrack = [dashboardSlides[dashboardSlides.length - 1], ...dashboardSlides, dashboardSlides[0]];
  const dataset = getMiningDataset(datasetId);
  const roleReportContent = dashboardRoleReportContent[role] || dashboardRoleReportContent.operational_manager;
  const roleActivityData = activityData.filter((activity) => roleReportContent.activityCategories.includes(activity.name));
  const roleRecentReports = recentReports.filter((report) => roleReportContent.categories.includes(report.type));
  const selectedSector = dataset.geojson.features.find((item) => item.id === selectedSectorId)
    || dataset.geojson.features[0];
  const primaryWorkspaceLabel = role === "mining_engineer"
    ? "Mining Engineering Workspace"
    : role === "geologist" ? "Geology & GIS Workspace"
    : role === "compliance_reporting" ? "Compliance Workspace" : "Operations Control Center";
  const primaryWorkspacePath = getRoleWorkspacePath(role);
  const slide = dashboardSlides[activeSlide];
  const goToSlide = (index) => {
    setAutoplayResetKey((currentKey) => currentKey + 1);
    setTrackTransitionEnabled(true);
    setTrackIndex(index + 1);
  };
  const showNextSlide = () => {
    setAutoplayResetKey((currentKey) => currentKey + 1);
    setTrackTransitionEnabled(true);
    setTrackIndex(activeSlide === dashboardSlides.length - 1 ? dashboardSlides.length + 1 : activeSlide + 2);
  };
  const showPreviousSlide = () => {
    setAutoplayResetKey((currentKey) => currentKey + 1);
    setTrackTransitionEnabled(true);
    setTrackIndex(activeSlide === 0 ? 0 : activeSlide);
  };
  const toggleAutoplay = () => {
    const shouldPause = !isAutoplayPaused;
    setIsAutoplayPaused(shouldPause);
    if (!shouldPause) setIsCarouselFocused(false);
  };
  const handleCarouselKeyDown = (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (
      event.altKey
      || event.ctrlKey
      || event.metaKey
      || target?.closest("input, textarea, select, [contenteditable='true']")
    ) return;

    if (event.key === "ArrowRight") {
      event.preventDefault();
      showNextSlide();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      showPreviousSlide();
    }
  };
  const handleSlideTransitionEnd = (event) => {
    if (event.target !== event.currentTarget || event.propertyName !== "transform") return;
    if (trackIndex !== 0 && trackIndex !== dashboardSlides.length + 1) return;

    setTrackTransitionEnabled(false);
    setTrackIndex(trackIndex === 0 ? dashboardSlides.length : 1);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setTrackTransitionEnabled(true));
    });
  };
  const handleTouchStart = (event) => {
    setIsCarouselHovered(true);
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (event) => {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    setIsCarouselHovered(false);
    if (startX === null || endX === undefined || Math.abs(endX - startX) < 45) return;
    if (endX < startX) showNextSlide();
    else showPreviousSlide();
  };
  const liveProjects = projects.filter((project) => !project.archived);
  const activeProjectCount = liveProjects.filter((project) => ['Operating', 'Monitoring', 'Maintenance', 'On Hold'].includes(project.status)).length;
  const developmentProjectCount = liveProjects.filter((project) => ['Planning', 'Under Development'].includes(project.status)).length;
  const completedProjectCount = liveProjects.filter((project) => ['Completed', 'Closed'].includes(project.status)).length;
  const delayedProjectCount = liveProjects.filter((project) => project.status === 'Delayed').length;
  const combinedProductionTarget = liveProjects.reduce((total, project) => total + (Number(project.productionTarget) || 0), 0);
  const combinedProjectCost = liveProjects.reduce((total, project) => total + (Number(project.estimatedCost) || 0), 0);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionPreference = (event) => setPrefersReducedMotion(event.matches);
    if (motionPreference.addEventListener) {
      motionPreference.addEventListener("change", updateMotionPreference);
      return () => motionPreference.removeEventListener("change", updateMotionPreference);
    }
    motionPreference.addListener(updateMotionPreference);
    return () => motionPreference.removeListener(updateMotionPreference);
  }, []);

  useEffect(() => {
    const root = dashboardRootRef.current;
    const scrollContainer = root?.closest(".page-container");
    if (!root || !scrollContainer) return undefined;

    if (prefersReducedMotion) {
      root.style.removeProperty("--dashboard-parallax-offset");
      return undefined;
    }

    const updateParallax = () => {
      const offset = Math.min(scrollContainer.scrollTop, 160) * 0.035;
      root.style.setProperty("--dashboard-parallax-offset", `${offset}px`);
    };
    scrollContainer.addEventListener("scroll", updateParallax, { passive: true });
    updateParallax();
    return () => {
      scrollContainer.removeEventListener("scroll", updateParallax);
      root.style.removeProperty("--dashboard-parallax-offset");
    };
  }, [prefersReducedMotion]);

  useEffect(() => {
    const root = dashboardRootRef.current;
    if (!root) return undefined;
    const elements = [...root.querySelectorAll(".dashboard-reveal")];

    if (
      prefersReducedMotion
      || typeof window.IntersectionObserver !== "function"
    ) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }

    const scrollContainer = root.closest(".page-container");
    const observer = new window.IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { root: scrollContainer, threshold: 0.08, rootMargin: "0px 0px -24px 0px" });

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [dashboardLayout.visible, prefersReducedMotion]);

  useEffect(() => {
    const syncFullscreenChart = () => {
      setFullscreenChartId(document.fullscreenElement?.dataset.fullscreenChart || null);
    };
    document.addEventListener("fullscreenchange", syncFullscreenChart);
    return () => document.removeEventListener("fullscreenchange", syncFullscreenChart);
  }, []);

  useEffect(() => {
    if (isCarouselPaused) return undefined;
    const slideTimer = window.setTimeout(() => {
      setTrackIndex(activeSlide === dashboardSlides.length - 1 ? dashboardSlides.length + 1 : activeSlide + 2);
    }, AUTOPLAY_DELAY);
    return () => window.clearTimeout(slideTimer);
  }, [activeSlide, autoplayResetKey, isCarouselPaused]);

  useEffect(() => {
    const adjacentIndexes = [
      (activeSlide + 1) % dashboardSlides.length,
      (activeSlide - 1 + dashboardSlides.length) % dashboardSlides.length,
    ];
    adjacentIndexes.forEach((index) => {
      const image = new window.Image();
      image.decoding = "async";
      image.src = dashboardSlides[index].image;
    });
  }, [activeSlide]);

  const visibleProduction = useMemo(
    () => productionData.slice(-Number(period)),
    [period]
  );

  const visibleEnvironment = useMemo(
    () => environmentalData.slice(-Number(period)),
    [period]
  );

  const visibleReports = useMemo(
    () => reportData.slice(-Number(period)),
    [period]
  );

  const selectedProduction = visibleProduction.find(
    (item) => item.month === selectedProductionMonth
  );
  const selectedEnvironment = visibleEnvironment.find(
    (item) => item.month === selectedEnvironmentMonth
  );
  const selectedReportActivity = visibleReports.find(
    (item) => item.month === selectedReportMonth
  );

  const resetDashboard = () => {
    setPeriod("6");
    setShowTarget(true);
    setShowWater(true);
    setSelectedActivity(null);
    setSelectedProductionMonth(null);
    setSelectedEnvironmentMonth(null);
    setSelectedReportMonth(null);
    setVisibleReportSeries(initialReportSeriesForRole(role));
    setSelectedReport(null);
    const defaultLayout = defaultDashboardLayout();
    setDashboardLayout(defaultLayout);
    try {
      saveDashboardLayout(defaultLayout);
      setDashboardLayoutError("");
      showToast("Dashboard widgets reset to the default layout.");
    } catch {
      setDashboardLayoutError("The dashboard layout could not be saved in this browser.");
    }
  };

  const persistDashboardLayout = (nextLayout) => {
    setDashboardLayout(nextLayout);
    try {
      saveDashboardLayout(nextLayout);
      setDashboardLayoutError("");
      showToast("Dashboard layout saved.");
    } catch {
      setDashboardLayoutError("The dashboard layout could not be saved in this browser.");
    }
  };

  const moveDashboardWidget = (id, offset) => {
    const currentIndex = dashboardWidgetOrder.indexOf(id);
    const nextIndex = currentIndex + offset;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= dashboardWidgetOrder.length) return;
    const nextOrder = [...dashboardWidgetOrder];
    [nextOrder[currentIndex], nextOrder[nextIndex]] = [nextOrder[nextIndex], nextOrder[currentIndex]];
    persistDashboardLayout({ ...dashboardLayout, order: nextOrder });
  };

  const reorderDashboardWidget = (sourceId, targetId) => {
    if (!sourceId || sourceId === targetId) return;
    const nextOrder = dashboardWidgetOrder.filter((id) => id !== sourceId);
    const targetIndex = nextOrder.indexOf(targetId);
    if (targetIndex < 0) return;
    nextOrder.splice(targetIndex, 0, sourceId);
    persistDashboardLayout({ ...dashboardLayout, order: nextOrder });
  };

  const startDashboardWidgetDrag = (event, id) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
  };

  const dropDashboardWidget = (event, targetId) => {
    event.preventDefault();
    reorderDashboardWidget(event.dataTransfer.getData("text/plain"), targetId);
  };

  const toggleDashboardWidget = (id, visible) => {
    const visibleIds = dashboardLayout.visible.filter((widgetId) => widgetId !== id);
    if (visible) visibleIds.push(id);
    persistDashboardLayout({ ...dashboardLayout, visible: visibleIds });
  };

  const toggleChartFullscreen = async (chartId) => {
    const chart = document.getElementById(chartId);
    try {
      if (!chart) throw new Error("The selected chart is unavailable.");
      if (document.fullscreenElement === chart) {
        await document.exitFullscreen();
      } else if (typeof chart.requestFullscreen === "function") {
        await chart.requestFullscreen();
      } else {
        throw new Error("Full-screen mode is not supported by this browser.");
      }
      setFullscreenError("");
    } catch (error) {
      setFullscreenError(error.message || "The chart could not be opened full screen.");
    }
  };

  const selectReportRow = (reportId) => {
    setSelectedReport((current) => current === reportId ? null : reportId);
  };

  const exportReports = () => {
    const headers = ["Report", "Project", "Type", "Updated On", "Status"];
    const rows = roleRecentReports.map((report) => [
      report.name,
      report.project,
      report.type,
      report.date,
      report.status,
    ]);

    const csv = serializeCsvRows([headers, ...rows]);

    const file = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");

    link.href = url;
    link.download = "carbonexa-sample-reports.csv";
    link.click();

    URL.revokeObjectURL(url);
    showToast("Sample report CSV downloaded.");
  };

  return (
    <div className="carbon-dashboard" ref={dashboardRootRef}>
      <header
        className="dashboard-heading"
        aria-label="Dashboard highlights"
        aria-roledescription="carousel"
        aria-keyshortcuts="ArrowLeft ArrowRight"
        onMouseEnter={() => setIsCarouselHovered(true)}
        onMouseLeave={() => setIsCarouselHovered(false)}
        onKeyDown={handleCarouselKeyDown}
        onPointerDownCapture={() => setIsCarouselFocused(false)}
        onFocusCapture={(event) => setIsCarouselFocused(event.target.matches(":focus-visible"))}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsCarouselFocused(false);
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="dashboard-carousel-viewport">
          <div
            id="dashboard-carousel-track"
            className="dashboard-carousel-track"
            style={{
              transform: `translate3d(-${trackIndex * 100}%, 0, 0)`,
              transition: trackTransitionEnabled && !prefersReducedMotion
                ? `transform ${SLIDE_TRANSITION_DURATION}ms cubic-bezier(0.22, 0.75, 0.18, 1)`
                : "none",
            }}
            onTransitionEnd={handleSlideTransitionEnd}
          >
            {slideTrack.map((trackSlide, trackPosition) => {
              const isCurrentSlide = trackPosition === trackIndex;
              const actualIndex = (trackPosition - 1 + dashboardSlides.length) % dashboardSlides.length;
              const destination = trackSlide.path === "/intelligence"
                ? (role === "operational_manager" || role === "geologist" ? "/intelligence" : primaryWorkspacePath)
                : trackSlide.path === "/analysis"
                  ? (role === "operational_manager" ? "/analysis" : primaryWorkspacePath)
                  : trackSlide.path === "/reports"
                    ? getReportsWorkspacePath(role)
                    : trackSlide.path;
              const actionLabel = trackSlide.path === "/intelligence"
                && role !== "operational_manager" && role !== "geologist"
                ? `Open ${primaryWorkspaceLabel}`
                : trackSlide.path === "/analysis" && role !== "operational_manager"
                  ? `Open ${primaryWorkspaceLabel}`
                  : trackSlide.action;
              return (
                <section
                  className={`dashboard-carousel-slide${isCurrentSlide ? " is-active" : ""}`}
                  key={`${trackSlide.eyebrow}-${trackPosition}`}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${actualIndex + 1} of ${dashboardSlides.length}`}
                  aria-hidden={!isCurrentSlide}
                  inert={!isCurrentSlide}
                >
                  <div className="dashboard-project-visual" aria-hidden="true">
                    <img
                      src={trackSlide.image}
                      alt=""
                      loading={isCurrentSlide ? "eager" : "lazy"}
                      fetchPriority={isCurrentSlide ? "high" : "auto"}
                      decoding="async"
                      style={{ objectPosition: trackSlide.position }}
                    />
                  </div>
                  <div className="dashboard-title-block">
                    <span className="dashboard-eyebrow">
                      <Mountain size={14} /> {trackSlide.eyebrow}
                    </span>
                    <h1>{trackSlide.title}</h1>
                    <p className="dashboard-description">{trackSlide.description}</p>
                    <Link
                      className="dashboard-slide-link"
                      to={destination}
                      tabIndex={isCurrentSlide ? 0 : -1}
                    >
                      {actionLabel}<ChevronRight size={16} />
                    </Link>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
        <button
          type="button"
          className="dashboard-carousel-arrow previous"
          aria-label="Show previous dashboard highlight"
          aria-controls="dashboard-carousel-track"
          onClick={showPreviousSlide}
        >
          <ChevronLeft size={20} />
        </button>
        <div className="dashboard-heading-actions">
          <span className="dashboard-prototype-badge">
            <span /> {slide.badge}
          </span>
          <button
            type="button"
            className="chart-toggle dashboard-autoplay-toggle"
            aria-label={isAutoplayPaused ? "Resume carousel auto-play" : "Pause carousel auto-play"}
            aria-pressed={isAutoplayPaused}
            aria-controls="dashboard-carousel-track"
            onClick={toggleAutoplay}
          >
            {isAutoplayPaused ? <Play size={14} /> : <Pause size={14} />}
            {isAutoplayPaused ? "Play" : "Pause"}
          </button>
          <button type="button" className="chart-toggle dashboard-reset-button" onClick={resetDashboard}>
            <RefreshCw size={14} /> Reset
          </button>
        </div>
        <button
          type="button"
          className="dashboard-carousel-arrow next"
          aria-label="Show next dashboard highlight"
          aria-controls="dashboard-carousel-track"
          onClick={showNextSlide}
        >
          <ChevronRight size={20} />
        </button>
        <div className="dashboard-carousel-pagination">
          <span className="dashboard-carousel-count" aria-hidden="true">
            <strong>{String(activeSlide + 1).padStart(2, "0")}</strong>
            <span>/</span>
            <span>{String(dashboardSlides.length).padStart(2, "0")}</span>
          </span>
          <div className="dashboard-carousel-dots" role="group" aria-label="Choose dashboard highlight">
            {dashboardSlides.map((dashboardSlide, index) => (
              <button
                key={dashboardSlide.eyebrow}
                type="button"
                aria-label={`Show highlight ${index + 1}: ${dashboardSlide.eyebrow.toLowerCase()}`}
                aria-pressed={activeSlide === index}
                className={activeSlide === index ? "active" : ""}
                onClick={() => goToSlide(index)}
              />
            ))}
          </div>
        </div>
        <div
          className={`dashboard-carousel-progress${isCarouselPaused ? " is-paused" : ""}`}
          aria-hidden="true"
        >
          <div
            key={`${activeSlide}-${autoplayResetKey}-${isCarouselPaused}`}
            className="dashboard-carousel-progress-fill"
            style={{ animationDuration: `${AUTOPLAY_DELAY}ms` }}
          />
        </div>
      </header>

      <div className="dashboard-layout-toolbar">
        <div className="dashboard-layout-toolbar-heading">
          <div>
            <strong>Dashboard workspace</strong>
            <span>Arrange the panels that matter to your role.</span>
          </div>
          <button
            type="button"
            className="chart-toggle"
            aria-expanded={isCustomizingDashboard}
            aria-controls={isCustomizingDashboard ? "dashboard-layout-settings" : undefined}
            onClick={() => setIsCustomizingDashboard((current) => !current)}
          >
            <SlidersHorizontal size={14} />
            {isCustomizingDashboard ? "Done customizing" : "Customize dashboard"}
          </button>
        </div>
        {isCustomizingDashboard && (
          <div id="dashboard-layout-settings" className="dashboard-layout-settings">
            <p>Choose visible panels. Use the arrow buttons or drag handles to reorder them.</p>
            <div className="dashboard-widget-visibility-list">
              {dashboardWidgets.map((widget) => (
                <label key={widget.id}>
                  <input
                    type="checkbox"
                    checked={dashboardLayout.visible.includes(widget.id)}
                    onChange={(event) => toggleDashboardWidget(widget.id, event.target.checked)}
                  />
                  {widget.label}
                </label>
              ))}
            </div>
          </div>
        )}
        {dashboardLayoutError && <p className="dashboard-layout-error" role="status">{dashboardLayoutError}</p>}
        {fullscreenError && <p className="dashboard-layout-error" role="status">{fullscreenError}</p>}
      </div>

      <div className="dashboard-widgets-list">
      {dashboardLayout.visible.includes("context") && (
      <DashboardWidget
        id="context"
        label="Active project"
        order={dashboardWidgetOrder.indexOf("context")}
        isCustomizing={isCustomizingDashboard}
        onMove={moveDashboardWidget}
        onHide={(id) => toggleDashboardWidget(id, false)}
        onDragStart={startDashboardWidgetDrag}
        onDrop={dropDashboardWidget}
      >
      <section className="dashboard-context" aria-labelledby="dashboard-context-title">
        <div className="dashboard-context-project">
          <span className="dashboard-context-icon"><BriefcaseBusiness size={19} /></span>
          <div className="dashboard-context-details">
            <span className="dashboard-context-eyebrow">ACTIVE WORKSPACE PROJECT</span>
            <h2 id="dashboard-context-title">{activeProject?.name || "No project selected"}</h2>
            <p>
              {activeProject
                ? [activeProject.site, activeProject.region, activeProject.commodity].filter(Boolean).join(" · ") || "Add site and commodity details in Projects"
                : "Create a project profile to identify the project you are working on."}
            </p>
          </div>
          {activeProject && <span className="dashboard-context-status">{activeProject.status}</span>}
          <Link className="dashboard-context-link" to="/projects">
            {activeProject ? "Manage project" : "Create project"} <ChevronRight size={15} />
          </Link>
        </div>
        <p className="dashboard-data-disclaimer" role="note">
          <strong>Important:</strong> Portfolio indicators use saved, non-archived project profiles. Production targets and cost estimates are summaries, not live readings or actual expenditure.
        </p>
      </section>
      </DashboardWidget>
      )}

      {dashboardLayout.visible.includes("kpis") && (
      <DashboardWidget
        id="kpis"
        label="Portfolio indicators"
        order={dashboardWidgetOrder.indexOf("kpis")}
        isCustomizing={isCustomizingDashboard}
        onMove={moveDashboardWidget}
        onHide={(id) => toggleDashboardWidget(id, false)}
        onDragStart={startDashboardWidgetDrag}
        onDrop={dropDashboardWidget}
      >
      <section className="dashboard-kpis" aria-label="Key performance indicators">
        <button
          type="button"
          className="dashboard-kpi kpi-projects"
          aria-label="Open project directory"
          onClick={() => navigate("/projects")}
        >
          <span className="kpi-icon kpi-blue">
            <Layers size={21} />
          </span>
          <span className="kpi-label">Projects in portfolio</span>
          <strong aria-label={`${liveProjects.length} projects in portfolio`}><AnimatedMetric value={liveProjects.length} prefersReducedMotion={prefersReducedMotion} /></strong>
          <small>{activeProjectCount} active · {developmentProjectCount} in development · {completedProjectCount} completed · {delayedProjectCount} delayed</small>
          <span className="kpi-action-hint">Manage projects <ChevronRight size={13} /></span>
        </button>

        <button
          type="button"
          className="dashboard-kpi kpi-production"
          aria-label="Open project directory to review production targets"
          onClick={() => navigate("/projects")}
        >
          <span className="kpi-icon kpi-green">
            <Activity size={21} />
          </span>
          <span className="kpi-label">Combined annual production target</span>
          <strong aria-label={combinedProductionTarget ? `${new Intl.NumberFormat().format(combinedProductionTarget)} MT annual production target` : "No annual production target recorded"}>{combinedProductionTarget ? <AnimatedMetric value={combinedProductionTarget} prefersReducedMotion={prefersReducedMotion} /> : "—"} <em>MT</em></strong>
          <small>Across {liveProjects.length} non-archived project profiles · target, not actual output</small>
          <span className="kpi-action-hint">Review project targets <ChevronRight size={13} /></span>
        </button>

        <button
          type="button"
          className="dashboard-kpi kpi-reports"
          aria-label="Open project directory to review estimated costs"
          onClick={() => navigate("/projects")}
        >
          <span className="kpi-icon kpi-purple">
            <Wallet size={21} />
          </span>
          <span className="kpi-label">Estimated project cost</span>
          <strong aria-label={combinedProjectCost ? `${new Intl.NumberFormat().format(combinedProjectCost)} crore estimated project cost` : "No estimated project cost recorded"}>{combinedProjectCost ? <AnimatedMetric value={combinedProjectCost} prefersReducedMotion={prefersReducedMotion} /> : "—"} <em>₹ crore</em></strong>
          <small>Combined estimate · not actual expenditure</small>
          <span className="kpi-action-hint">Review project estimates <ChevronRight size={13} /></span>
        </button>

      </section>
      </DashboardWidget>
      )}

      {dashboardLayout.visible.includes("map") && (
      <DashboardWidget
        id="map"
        label="Mining map overview"
        order={dashboardWidgetOrder.indexOf("map")}
        isCustomizing={isCustomizingDashboard}
        onMove={moveDashboardWidget}
        onHide={(id) => toggleDashboardWidget(id, false)}
        onDragStart={startDashboardWidgetDrag}
        onDrop={dropDashboardWidget}
      >
        <section className="dashboard-map-overview dashboard-panel" aria-labelledby="dashboard-map-overview-title">
          <div className="panel-heading dashboard-map-heading">
            <div>
              <h2 id="dashboard-map-overview-title"><MapPinned size={17} /> Mining map overview</h2>
              <p>Click a sector or borehole to inspect its location. Use Geology &amp; GIS for full exploration tools.</p>
            </div>
            <label className="dashboard-map-block-filter">
              Active sample block
              <select aria-label="Dashboard map sample block" value={dataset.id} onChange={(event) => onDatasetChange(event.target.value)}>
                {miningDatasets.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </label>
            <div className="dashboard-map-zoom-controls" role="group" aria-label="Dashboard map zoom">
              <button type="button" aria-label="Zoom in on dashboard map" onClick={() => setMapZoom((zoom) => Math.min(1.75, zoom + 0.25))}><ZoomIn size={15} /></button>
              <button type="button" aria-label="Zoom out on dashboard map" onClick={() => setMapZoom((zoom) => Math.max(0.75, zoom - 0.25))}><ZoomOut size={15} /></button>
            </div>
          </div>
          <div className="dashboard-map-view">
            <OpenStreetMapMineMap
              features={dataset.geojson.features}
              showSectorBoundaries={intelligencePreferences?.showGeologySectors ?? true}
              boreholes={intelligencePreferences?.showBoreholeMarkers === false ? [] : dataset.boreholes}
              selectedSectorId={selectedSector?.id}
              onSelectSector={onSelectSector}
              zoom={mapZoom}
              showLabels={false}
            />
          </div>
          <div className="dashboard-map-selection" aria-live="polite">
            <span><strong>{selectedSector?.properties.name}</strong> · Grade {selectedSector?.properties.grade}% · Water risk {selectedSector?.properties.waterRisk}%</span>
            <Link to={primaryWorkspacePath}>
              Open {primaryWorkspaceLabel} <ChevronRight size={14} />
            </Link>
          </div>
        </section>
      </DashboardWidget>
      )}

      {roleReportContent.showEnvironmental && dashboardLayout.visible.includes("production-environment") && (
      <DashboardWidget
        id="production-environment"
        label="Production and environmental trends"
        order={dashboardWidgetOrder.indexOf("production-environment")}
        isCustomizing={isCustomizingDashboard}
        onMove={moveDashboardWidget}
        onHide={(id) => toggleDashboardWidget(id, false)}
        onDragStart={startDashboardWidgetDrag}
        onDrop={dropDashboardWidget}
      >
      <section className="dashboard-chart-grid">
        {roleReportContent.showProduction && <article id="dashboard-production-chart" data-fullscreen-chart="dashboard-production-chart" className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h2>
                <TrendingUp size={16} /> Monthly Production
              </h2>
              <p>Click a month to inspect actual output and target · million tonnes</p>
            </div>

            <select
              aria-label="Production chart time range"
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            >
              <option value="3">Last 3 months</option>
              <option value="6">Last 6 months</option>
              <option value="12">Last 12 months</option>
            </select>
            <button type="button" className="chart-toggle dashboard-fullscreen-button" aria-label={`${fullscreenChartId === "dashboard-production-chart" ? "Exit" : "Open"} production chart full screen`} onClick={() => toggleChartFullscreen("dashboard-production-chart")}>
              {fullscreenChartId === "dashboard-production-chart" ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>

          <button
            type="button"
            className="chart-toggle"
            aria-pressed={showTarget}
            onClick={() => setShowTarget((current) => !current)}
          >
            {showTarget ? "Hide target line" : "Show target line"}
          </button>

          <div className="dashboard-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={visibleProduction}
                margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
                onClick={(chartState) => {
                  if (chartState?.activeLabel) {
                    setSelectedProductionMonth((current) => (
                      current === chartState.activeLabel ? null : chartState.activeLabel
                    ));
                  }
                }}
              >
                <CartesianGrid stroke="#e7edf4" strokeDasharray="3 3" />
                <XAxis dataKey="month" tickLine={false} />
                <YAxis tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Actual Production"
                  stroke="#146c6c"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  activeDot={{ r: 7, cursor: "pointer" }}
                />
                {showTarget && (
                  <Line
                    type="monotone"
                    dataKey="target"
                    name="Target Production"
                    stroke="#8bbdb3"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={{ r: 3 }}
                    activeDot={{ r: 6, cursor: "pointer" }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
          {selectedProduction && (
            <p className="dashboard-chart-selection" role="status">
              <strong>{selectedProduction.month} production:</strong> {selectedProduction.actual} Mt actual
              {showTarget && ` · ${selectedProduction.target} Mt target`}
              <button type="button" onClick={() => setSelectedProductionMonth(null)}>Clear</button>
            </p>
          )}
        </article>}

        {roleReportContent.showEnvironmental && <article id="dashboard-environment-chart" data-fullscreen-chart="dashboard-environment-chart" className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h2>
                <Leaf size={16} /> Environmental Trends
              </h2>
              <p>Click a month to inspect environmental indices</p>
            </div>
            <button type="button" className="chart-toggle dashboard-fullscreen-button" aria-label={`${fullscreenChartId === "dashboard-environment-chart" ? "Exit" : "Open"} environmental chart full screen`} onClick={() => toggleChartFullscreen("dashboard-environment-chart")}>
              {fullscreenChartId === "dashboard-environment-chart" ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>

          <button
            type="button"
            className="chart-toggle"
            aria-pressed={showWater}
            onClick={() => setShowWater((current) => !current)}
          >
            {showWater ? "Hide water series" : "Show water series"}
          </button>

          <div className="dashboard-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={visibleEnvironment}
                margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
                onClick={(chartState) => {
                  if (chartState?.activeLabel) {
                    setSelectedEnvironmentMonth((current) => (
                      current === chartState.activeLabel ? null : chartState.activeLabel
                    ));
                  }
                }}
              >
                <CartesianGrid stroke="#e7edf4" strokeDasharray="3 3" />
                <XAxis dataKey="month" tickLine={false} />
                <YAxis domain={[0, 100]} tickLine={false} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value, name) => [`${value}/100`, name]}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="air"
                  name="Air Quality Index"
                  stroke="#146c6c"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                  activeDot={{ r: 6, cursor: "pointer" }}
                />
                {showWater && (
                  <Line
                    type="monotone"
                    dataKey="water"
                    name="Water Quality Index"
                    stroke="#8bbdb3"
                    strokeWidth={3}
                    dot={{ r: 3 }}
                    activeDot={{ r: 6, cursor: "pointer" }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
          {selectedEnvironment && (
            <p className="dashboard-chart-selection" role="status">
              <strong>{selectedEnvironment.month} indices:</strong> Air {selectedEnvironment.air}/100
              {showWater && ` · Water ${selectedEnvironment.water}/100`}
              <button type="button" onClick={() => setSelectedEnvironmentMonth(null)}>Clear</button>
            </p>
          )}
        </article>}
      </section>
      </DashboardWidget>
      )}

      {dashboardLayout.visible.includes("activity-reports") && (
      <DashboardWidget
        id="activity-reports"
        label={`${roleReportContent.title} activity charts`}
        order={dashboardWidgetOrder.indexOf("activity-reports")}
        isCustomizing={isCustomizingDashboard}
        onMove={moveDashboardWidget}
        onHide={(id) => toggleDashboardWidget(id, false)}
        onDragStart={startDashboardWidgetDrag}
        onDrop={dropDashboardWidget}
      >
      <section className="dashboard-chart-grid" style={{ gridTemplateColumns: roleReportContent.showActivityDistribution ? undefined : "1fr" }}>
        {roleReportContent.showActivityDistribution && <article id="dashboard-activity-chart" data-fullscreen-chart="dashboard-activity-chart" className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h2>
                <Mountain size={16} /> {role === "mining_engineer" ? "Engineering Activity" : role === "geologist" ? "Geology Activity" : role === "compliance_reporting" ? "Environment & Safety Activity" : "Operations Activity"}
              </h2>
              <p>Click a chart segment or category to highlight it.</p>
            </div>
            <button type="button" className="chart-toggle dashboard-fullscreen-button" aria-label={`${fullscreenChartId === "dashboard-activity-chart" ? "Exit" : "Open"} activity chart full screen`} onClick={() => toggleChartFullscreen("dashboard-activity-chart")}>
              {fullscreenChartId === "dashboard-activity-chart" ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>

          <div className="dashboard-pie-layout">
            <div className="dashboard-pie">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roleActivityData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="48%"
                    outerRadius="78%"
                    paddingAngle={3}
                    stroke="#ffffff"
                    strokeWidth={2}
                    isAnimationActive
                    onClick={(entry) =>
                      setSelectedActivity((current) =>
                        current === entry.name ? null : entry.name
                      )
                    }
                    style={{ cursor: "pointer" }}
                  >
                    {roleActivityData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        opacity={
                          !selectedActivity || selectedActivity === entry.name
                            ? 1
                            : 0.3
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [`${value}%`, "Distribution"]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="dashboard-legend">
              {roleActivityData.map((activity) => (
                <button
                  key={activity.name}
                  className={`dashboard-legend-row ${
                    selectedActivity === activity.name ? "chosen" : ""
                  }`}
                  type="button"
                  aria-pressed={selectedActivity === activity.name}
                  onClick={() =>
                    setSelectedActivity((current) =>
                      current === activity.name ? null : activity.name
                    )
                  }
                >
                  <span
                    className="legend-dot"
                    style={{ background: activity.color }}
                  />
                  <span>{activity.name}</span>
                  <strong>{activity.value}%</strong>
                </button>
              ))}

              <p className="selected-category">
                {selectedActivity
                  ? `Selected: ${selectedActivity}`
                  : "Select a category to highlight it"}
              </p>
            </div>
          </div>
        </article>}

        <article id="dashboard-monthly-reports-chart" data-fullscreen-chart="dashboard-monthly-reports-chart" className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h2>
                <FileText size={16} /> {roleReportContent.title} Activity
              </h2>
              <p>Monthly activity for this role’s report categories</p>
            </div>

            <select
              aria-label="Report chart time range"
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            >
              <option value="3">3 months</option>
              <option value="6">6 months</option>
              <option value="12">12 months</option>
            </select>
            <button type="button" className="chart-toggle dashboard-fullscreen-button" aria-label={`${fullscreenChartId === "dashboard-monthly-reports-chart" ? "Exit" : "Open"} report activity chart full screen`} onClick={() => toggleChartFullscreen("dashboard-monthly-reports-chart")}>
              {fullscreenChartId === "dashboard-monthly-reports-chart" ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>

          <div className="dashboard-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={visibleReports}
                margin={{ top: 10, right: 4, left: -18, bottom: 0 }}
                onClick={(chartState) => {
                  if (chartState?.activeLabel) {
                    setSelectedReportMonth((current) => (
                      current === chartState.activeLabel ? null : chartState.activeLabel
                    ));
                  }
                }}
              >
                <CartesianGrid stroke="#e7edf4" strokeDasharray="3 3" />
                <XAxis dataKey="month" tickLine={false} />
                <YAxis tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend />
                {visibleReportSeries.geological && (
                  <Bar dataKey="geological" name="Geological" fill="#146c6c" radius={[3, 3, 0, 0]} />
                )}
                {visibleReportSeries.mining && (
                  <Bar dataKey="mining" name="Mining" fill="#168a78" radius={[3, 3, 0, 0]} />
                )}
                {visibleReportSeries.environment && (
                  <Bar dataKey="environment" name="Environment" fill="#4f9d98" radius={[3, 3, 0, 0]} />
                )}
                {visibleReportSeries.safety && (
                  <Bar dataKey="safety" name="Safety" fill="#8bbdb3" radius={[3, 3, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="dashboard-series-controls" role="group" aria-label={`Toggle ${roleReportContent.title.toLowerCase()} chart categories`}>
            {roleReportContent.series.map(({ key: series, label, color }) => (
              <button
                key={series}
                type="button"
                aria-pressed={visibleReportSeries[series]}
                className={visibleReportSeries[series] ? "active" : ""}
                onClick={() => setVisibleReportSeries((current) => ({
                  ...current,
                  [series]: !current[series],
                }))}
              >
                <span style={{ backgroundColor: color }} />
                {label}
              </button>
            ))}
          </div>
          {selectedReportActivity && (
            <div className="dashboard-chart-selection" role="status">
              <strong>{selectedReportActivity.month} report activity:</strong>
              <span>
              {roleReportContent.series
                  .filter(({ key }) => visibleReportSeries[key])
                  .map(({ key, label }) => `${label} ${selectedReportActivity[key]}`)
                  .join(" · ") || "No categories selected"}
              </span>
              <button type="button" onClick={() => setSelectedReportMonth(null)}>Clear</button>
            </div>
          )}
        </article>
      </section>
      </DashboardWidget>
      )}

      {dashboardLayout.visible.includes("recent-reports") && (
      <DashboardWidget
        id="recent-reports"
        label={roleReportContent.title}
        order={dashboardWidgetOrder.indexOf("recent-reports")}
        isCustomizing={isCustomizingDashboard}
        onMove={moveDashboardWidget}
        onHide={(id) => toggleDashboardWidget(id, false)}
        onDragStart={startDashboardWidgetDrag}
        onDrop={dropDashboardWidget}
      >
      <section id="dashboard-recent-reports" className="dashboard-panel dashboard-reports">
        <div className="panel-heading">
          <div>
            <h2>
              <CalendarDays size={16} /> {roleReportContent.title}
            </h2>
            <p>Select a report row to view its summary.</p>
          </div>
          <button type="button" className="chart-toggle" onClick={exportReports}>
            <Download size={14} /> Export CSV
          </button>
        </div>

        <div className="dashboard-table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Report Name</th>
                <th>Project / Site</th>
                <th>Type</th>
                <th>Updated On</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {roleRecentReports.map((report) => (
                <tr
                  key={report.id}
                  className={selectedReport === report.id ? "report-selected" : ""}
                  tabIndex={0}
                  role="button"
                  aria-label={`${report.name}, ${report.project}, ${report.status}. Activate to view summary.`}
                  aria-pressed={selectedReport === report.id}
                  onClick={() => selectReportRow(report.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      selectReportRow(report.id);
                    }
                  }}
                >
                  <td>{report.id}</td>
                  <td>{report.name}</td>
                  <td>{report.project}</td>
                  <td>{report.type}</td>
                  <td>{report.date}</td>
                  <td>
                    <span
                      className={`report-status ${
                        report.status === "Approved"
                          ? "status-done"
                          : "status-review"
                      }`}
                    >
                      {report.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedReport && (
          <div className="dashboard-demo-note">
            <strong>
              {roleRecentReports.find((report) => report.id === selectedReport)?.name}
            </strong>
            <p>
              Project:{" "}
              {roleRecentReports.find((report) => report.id === selectedReport)?.project}
              {" · "}
              Status:{" "}
              {roleRecentReports.find((report) => report.id === selectedReport)?.status}
            </p>
            <p>
              This is sample report metadata. Detailed report content will be
              available after document storage and backend integration.
            </p>
          </div>
        )}
      </section>
      </DashboardWidget>
      )}
      </div>
    </div>
  );
}

export default Dashboard;

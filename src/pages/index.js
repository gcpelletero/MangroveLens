import { useEffect, useState } from "react";

import ControlPanel from "@components/ControlPanel";
import Layout from "@components/Layout";
import Map from "@components/Map";
import TimeDimensionController from "@components/TimeDimensionController";
// import axios from 'axios';
import municipalitiesData from "./locdata/table_municipality.json";
import provincesData from "./locdata/table_province.json";
import regionsData from "./locdata/table_region.json";
import styles from "@styles/Home.module.scss";
import dynamic from "next/dynamic";
import { NDVI_CLASSES } from "../config/ndviConfig";
import AnnualNdviGraph from "@components/AnnualNdviGraph/AnnualNdviGraph";
import { ANNUAL_NDVI_MEANS } from "../lib/annualNdviMeans";

// The first view is a real map of the Philippines, with no Earth Engine tiles yet.
const DEFAULT_CENTER = [12.0, 122.5];
const DEFAULT_ZOOM = 6;

// Once a mangrove layer is loaded, focus on the Palawan pilot area.
const PALAWAN_CENTER = [11.02, 119.48];
const PALAWAN_ZOOM = 11;
const MAX_BOUNDS = [
  [21.063944194047764, 134.95605468750003],
  [2.9349970669152285, 105.38085937500001],
];
const DECLINE_IMAGE_BOUNDS = [
  [10.88, 119.38], // south-west
  [11.08, 119.58], // north-east
];

const GeoTiffOverlay = dynamic(
  () => import("@components/GeoTiffOverlay/GeoTiffOverlay"),
  { ssr: false },
);

function MetricHelp({ label, title, description }) {
  return (
    <details>
      <summary
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          cursor: "pointer",
          listStyle: "none",
        }}
      >
        <span>{label}</span>

        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "14px",
            height: "14px",
            minWidth: "14px",
            border: "1px solid #54736B",
            borderRadius: "50%",
            color: "#54736B",
            fontSize: "10px",
            fontWeight: 600,
          }}
          aria-hidden="true"
        >
          i
        </span>
      </summary>

      <div
        style={{
          marginTop: "8px",
          marginBottom: "8px",
          padding: "10px",
          background: "#E5EFE9",
          borderRadius: "8px",
          color: "#173D35",
          fontSize: "11px",
          lineHeight: "1.6",
        }}
      >
        <strong>{title}</strong>

        <div style={{ marginTop: "4px" }}>{description}</div>
      </div>
    </details>
  );
}

export default function Home() {
  const [mapUrl, setMapUrl] = useState("");

  const [gmwChangeUrl, setGmwChangeUrl] = useState("");

  // Full GMW change map (green, red, blue)
  const [gmwFullMapUrl, setGmwFullMapUrl] = useState("");

  // Available views: 'mvi', 'gmw', 'both'
  const [changeMapView, setChangeMapView] = useState("mvi");

  // GMW overlay is hidden by default
  const [showGmwChangeOverlay, setShowGmwChangeOverlay] = useState(false);

  // Default GMW opacity: 65%
  const [gmwOverlayOpacity, setGmwOverlayOpacity] = useState(0.65);

  const [persistentOverlayUrl, setPersistentOverlayUrl] = useState("");

  // Store dynamic persistent NDVI statistics from GEE.
  const [persistentNdviStats, setPersistentNdviStats] = useState(null);

  const [showPersistentOverlay, setShowPersistentOverlay] = useState(true);

  /*
   * Optional mangrove-reference overlay.
   */
  const [showReferenceOutline, setShowReferenceOutline] = useState(false);

  const [referenceSource, setReferenceSource] = useState("gmw");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [bounds, setBounds] = useState(null);
  const [mapInstance, setMapInstance] = useState(null);

  // Date range for analysis
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [appliedStartDate, setAppliedStartDate] = useState("");
  const [appliedEndDate, setAppliedEndDate] = useState("");
  const [hasAppliedStudyPeriod, setHasAppliedStudyPeriod] = useState(false);

  const [isUpdating, setIsUpdating] = useState(false);
  const [isRasterLoading, setIsRasterLoading] = useState(false);
  const [selectedLayer, setSelectedLayer] = useState("mvi");

  // Control panel visibility
  const [isPanelVisible, setIsPanelVisible] = useState(true);
  // Sidebar starts collapsed (icons only)
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);

  // Legend panel visibility
  const [isLegendVisible, setIsLegendVisible] = useState(false);

  // NDVI Graph panel visibility
  const [isGraphVisible, setIsGraphVisible] = useState(false);

  // Time dimension controller visibility
  const [isTimeControllerVisible, setIsTimeControllerVisible] = useState(false);

  // Time series data
  const [timeSeriesData, setTimeSeriesData] = useState([]);
  const [timeSeriesMaps, setTimeSeriesMaps] = useState([]);
  const [calendarDayAverages, setCalendarDayAverages] = useState([]);
  const [timeSeriesMetadata, setTimeSeriesMetadata] = useState(null);

  // Current selected date for time series
  const [selectedDate, setSelectedDate] = useState(null);
  const [currentTimeSeriesUrl, setCurrentTimeSeriesUrl] = useState("");

  // Location selection state
  const [selectedRegion, setSelectedRegion] = useState("PH17");
  const [selectedProvince, setSelectedProvince] = useState("PH17053");
  const [selectedMunicipality, setSelectedMunicipality] = useState(null);
  const [regions] = useState(regionsData);
  const [provinces, setProvinces] = useState([]);
  const [municipalities, setMunicipalities] = useState([]);

  // Animation state
  const [isAnimationPlaying, setIsAnimationPlaying] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [showProjectInfo, setShowProjectInfo] = useState(false);

  /*
   * Load GMW mapped-change overlay
   * for the same selected years as MVI.
   */
  useEffect(() => {
    // GMW overlay is only available
    // in the candidate change feature.
    if (
      selectedLayer !== "decline" ||
      !showGmwChangeOverlay ||
      !hasAppliedStudyPeriod ||
      !mapUrl ||
      isUpdating
    ) {
      setGmwChangeUrl("");
      return;
    }

    const historicalYear = Number(String(appliedStartDate).slice(0, 4));

    const currentYear = Number(String(appliedEndDate).slice(0, 4));

    if (
      !Number.isInteger(historicalYear) ||
      !Number.isInteger(currentYear) ||
      historicalYear >= currentYear
    ) {
      setGmwChangeUrl("");
      return;
    }

    const controller = new AbortController();

    const loadGmwChange = async () => {
      setGmwChangeUrl("");

      try {
        const response = await fetch(
          `/api/gmw-change?historicalYear=${historicalYear}&currentYear=${currentYear}&municipality=${encodeURIComponent(timeSeriesMetadata?.focusArea?.municipalityCode || "")}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to load GMW overlay.");
        }

        if (!controller.signal.aborted) {
          setGmwChangeUrl(result.mapUrl);
          console.log("GMW overlay loaded:", result.metadata);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("GMW overlay error:", error);
          setGmwChangeUrl("");
        }
      }
    };

    loadGmwChange();

    return () => controller.abort();
  }, [
    selectedLayer,
    showGmwChangeOverlay,
    hasAppliedStudyPeriod,
    appliedStartDate,
    appliedEndDate,
    mapUrl,
    timeSeriesMetadata,
    isUpdating,
  ]);

  /*
   * Load the full GMW change map
   * when GMW Only is selected.
   */
  useEffect(() => {
    if (
      selectedLayer !== "decline" ||
      changeMapView !== "gmw" ||
      !hasAppliedStudyPeriod ||
      !mapUrl ||
      isUpdating
    ) {
      setGmwFullMapUrl("");
      return;
    }

    const historicalYear = Number(String(appliedStartDate).slice(0, 4));

    const currentYear = Number(String(appliedEndDate).slice(0, 4));

    if (
      !Number.isInteger(historicalYear) ||
      !Number.isInteger(currentYear) ||
      historicalYear < 2019 ||
      currentYear > 2025 ||
      historicalYear >= currentYear
    ) {
      setGmwFullMapUrl("");
      return;
    }

    const controller = new AbortController();

    const loadFullGmwMap = async () => {
      setGmwFullMapUrl("");

      try {
        const response = await fetch(
          `/api/gmw-change?historicalYear=${historicalYear}&currentYear=${currentYear}&view=full&municipality=${encodeURIComponent(timeSeriesMetadata?.focusArea?.municipalityCode || "")}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to load full GMW map.");
        }

        if (!controller.signal.aborted) {
          setGmwFullMapUrl(result.mapUrl);
          console.log("Full GMW change map loaded:", result);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Full GMW map error:", error);
          setGmwFullMapUrl("");
        }
      }
    };

    loadFullGmwMap();

    return () => controller.abort();
  }, [
    selectedLayer,
    changeMapView,
    hasAppliedStudyPeriod,
    appliedStartDate,
    appliedEndDate,
    mapUrl,
    timeSeriesMetadata,
    isUpdating,
  ]);

  // Load persistent NDVI statistics separately from the map.
  useEffect(() => {
    if (
      selectedLayer !== "ndvi" ||
      !hasAppliedStudyPeriod ||
      !mapUrl ||
      isUpdating
    ) {
      setPersistentNdviStats(null);
      return;
    }

    const startYear = Number(appliedStartDate.slice(0, 4));
    const endYear = Number(appliedEndDate.slice(0, 4));

    const controller = new AbortController();

    setPersistentNdviStats(null);

    const loadStats = async () => {
      try {
        const response = await fetch(
          `/api/persistent-ndvi-stats?startYear=${startYear}&endYear=${endYear}&municipality=${encodeURIComponent(
            timeSeriesMetadata?.focusArea?.municipalityCode || "",
          )}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.error || "Unable to load persistent NDVI statistics.",
          );
        }

        if (!controller.signal.aborted) {
          setPersistentNdviStats(result);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Persistent NDVI statistics error:", error);
        }
      }
    };

    loadStats();

    return () => controller.abort();
  }, [
    selectedLayer,
    hasAppliedStudyPeriod,
    appliedStartDate,
    appliedEndDate,
    mapUrl,
    isUpdating,
    timeSeriesMetadata,
  ]);

  useEffect(() => {
    if (selectedRegion) {
      // Let MapController handle the zoom via flyToBounds
      // Don't override with setCenter/setZoom here
      setBounds(null);
    }
  }, [selectedRegion]);

  useEffect(() => {
    if (!mapInstance) return;

    const resizeTimer = setTimeout(() => {
      mapInstance.invalidateSize();
    }, 350);

    return () => clearTimeout(resizeTimer);
  }, [isPanelVisible, mapInstance]);

  useEffect(() => {
    if (selectedRegion) {
      console.log(selectedRegion);
      const filteredProvinces = provincesData.filter(
        (prov) => prov.ADM1_PCODE === selectedRegion,
      );
      setProvinces(filteredProvinces);
    } else {
      setProvinces([]);
    }
    setSelectedMunicipality(null);
  }, [selectedRegion]);

  useEffect(() => {
    if (selectedProvince) {
      const filteredMunicipalities = municipalitiesData.filter(
        (munc) => munc.ADM2_PCODE === selectedProvince,
      );
      setMunicipalities(filteredMunicipalities);
    } else {
      setMunicipalities([]);
    }
    setSelectedMunicipality(null);
  }, [selectedProvince]);

  // Show panels based on selected layer
  useEffect(() => {
    if (selectedLayer === "ndvi") {
      setIsLegendVisible(false);
      setIsGraphVisible(false);
      setIsTimeControllerVisible(false);
      setShowModal(false);
    } else if (selectedLayer === "decline") {
      setIsLegendVisible(false);
      setIsGraphVisible(false);
      setIsTimeControllerVisible(false);
      setShowModal(false);
      setTimeSeriesData([]);
      setTimeSeriesMaps([]);
      setCalendarDayAverages([]);
      setSelectedDate(null);
    } else {
      setIsLegendVisible(false);
      setIsGraphVisible(false);
      setIsTimeControllerVisible(false);
      setTimeSeriesData([]);
      setTimeSeriesMaps([]);
      setCalendarDayAverages([]);
      setSelectedDate(null);
    }
  }, [selectedLayer]);

  // Function to update map view when bounds/center/zoom changes
  useEffect(() => {
    if (mapInstance && bounds) {
      try {
        const leafletBounds = [
          [bounds.south, bounds.west],
          [bounds.north, bounds.east],
        ];
        mapInstance.fitBounds(leafletBounds, {
          padding: [20, 20],
          maxZoom: 15,
        });
      } catch (e) {
        console.warn("Error fitting bounds, using center/zoom fallback:", e);
        mapInstance.setView([center[0], center[1]], zoom);
      }
    } else if (mapInstance && center && zoom) {
      console.log("Updating map view with center/zoom:", center, zoom);
      mapInstance.setView([center[0], center[1]], zoom);
    }
  }, [mapInstance, bounds, center, zoom]);

  // Update map URL when time series date changes
  useEffect(() => {
    if (selectedDate && timeSeriesMaps.length > 0) {
      const selectedMap = timeSeriesMaps.find(
        (map) => map.date === selectedDate,
      );
      if (selectedMap) {
        setCurrentTimeSeriesUrl(selectedMap.url);
      }
    } else {
      setCurrentTimeSeriesUrl("");
    }
  }, [selectedDate, timeSeriesMaps]);

  const fetchMapData = async (
    start = startDate,
    end = endDate,
    layerType = selectedLayer,
  ) => {
    if (!layerType) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setIsUpdating(true);
      setError(null);

      /*
       * Keep the currently loaded Earth Engine layer
       * visible while a replacement is being prepared.
       */
      setCurrentTimeSeriesUrl("");

      if (layerType === "ndvi") {
        setMapUrl("");
        setTimeSeriesMetadata(null);
        setPersistentOverlayUrl("");
        setPersistentNdviStats(null);

        const selectedYear = getYear(end);

        if (!selectedYear) {
          throw new Error("Please select a current year.");
        }

        if (selectedRegion !== "PH17" || selectedProvince !== "PH17053") {
          throw new Error(
            "The Earth Engine NDVI prototype is currently available for Palawan only.",
          );
        }

        const response = await fetch(
          `/api/ndvi?year=${encodeURIComponent(
            selectedYear,
          )}&municipality=${encodeURIComponent(selectedMunicipality || "")}`,
          {
            cache: "no-store",
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.error || "Earth Engine could not generate the NDVI map.",
          );
        }

        console.log("Earth Engine NDVI result:", result);

        setMapUrl(result.mapUrl);

        // Load the persistent mangrove candidate outline.
        try {
          const overlayResponse = await fetch(
            `/api/persistent-mvi-overlay?startYear=${encodeURIComponent(getYear(start))}&endYear=${encodeURIComponent(selectedYear)}&municipality=${encodeURIComponent(selectedMunicipality || "")}`,
            { cache: "no-store" },
          );

          const overlayResult = await overlayResponse.json();

          if (overlayResponse.ok && overlayResult.success) {
            setPersistentOverlayUrl(overlayResult.mapUrl);
          } else {
            setPersistentOverlayUrl("");
            console.error("Persistent overlay could not be loaded.");
          }
        } catch (overlayError) {
          console.error("Persistent overlay error:", overlayError);
          setPersistentOverlayUrl("");
        }

        setIsLegendVisible(true);

        setTimeSeriesMetadata(result.metadata || null);

        const focusBounds = result.metadata?.focusArea?.bounds;

        if (focusBounds) {
          setBounds(focusBounds);
        } else {
          setCenter(PALAWAN_CENTER);
          setZoom(PALAWAN_ZOOM);
          setBounds(null);
        }
      }

      if (layerType === "decline") {
        const historicalYear = getYear(start);
        const currentYear = getYear(end);

        if (!historicalYear || !currentYear) {
          throw new Error(
            "Please select both a historical year and a current year.",
          );
        }

        if (historicalYear >= currentYear) {
          throw new Error("Historical year must be earlier than current year.");
        }

        if (selectedRegion !== "PH17" || selectedProvince !== "PH17053") {
          throw new Error(
            "The mangrove change prototype is currently available for Palawan only.",
          );
        }

        /*
         * Remove the previously displayed map while
         * Earth Engine prepares the new change layer.
         */
        setMapUrl("");
        setTimeSeriesMetadata(null);
        setGmwChangeUrl("");
        setGmwFullMapUrl("");

        const response = await fetch(
          `/api/mangrove-change?historicalYear=${encodeURIComponent(
            historicalYear,
          )}&currentYear=${encodeURIComponent(
            currentYear,
          )}&municipality=${encodeURIComponent(selectedMunicipality || "")}`,
          {
            cache: "no-store",
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.error ||
              "Earth Engine could not generate the mangrove candidate change map.",
          );
        }

        console.log("Earth Engine mangrove candidate change result:", result);

        setMapUrl(result.mapUrl);

        setTimeSeriesMetadata(result.metadata || null);

        /*
         * We will use this to show the
         * green-red-blue change legend.
         */
        setIsLegendVisible(true);

        const focusBounds = result.metadata?.focusArea?.bounds;

        if (focusBounds) {
          setBounds(focusBounds);
        } else {
          setCenter(PALAWAN_CENTER);
          setZoom(PALAWAN_ZOOM);
          setBounds(null);
        }
      }

      if (layerType === "mvi") {
        /*
         * The selected current/end year controls
         * which annual MVI candidate map is displayed.
         */
        const selectedYear = getYear(end);

        if (!selectedYear) {
          throw new Error(
            "Please select a current year for the MVI candidate map.",
          );
        }

        if (selectedRegion !== "PH17" || selectedProvince !== "PH17053") {
          throw new Error(
            "The MVI candidate prototype is currently available for Palawan only.",
          );
        }

        const referenceParameter = showReferenceOutline
          ? referenceSource
          : "none";

        const response = await fetch(
          `/api/mangrove-year?year=${encodeURIComponent(
            selectedYear,
          )}&reference=${encodeURIComponent(
            referenceParameter,
          )}&municipality=${encodeURIComponent(selectedMunicipality || "")}`,
          {
            cache: "no-store",
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.error ||
              "Earth Engine could not generate the annual mangrove candidate map.",
          );
        }

        console.log("Earth Engine annual mangrove result:", result);

        setMapUrl(result.mapUrl);

        setTimeSeriesMetadata(result.metadata || null);

        /*
         * No separate legend panel yet.
         * The temporary candidate colors are described
         * in the map information box.
         */

        setIsLegendVisible(false);

        // Get the selected municipality's geographic bounds.
        const focusBounds = result.metadata?.focusArea?.bounds;

        if (focusBounds) {
          // Zoom to the selected municipality.
          setBounds(focusBounds);
        } else {
          // Restore the default Palawan view.
          setCenter(PALAWAN_CENTER);
          setZoom(PALAWAN_ZOOM);
          setBounds(null);
        }
      }
    } catch (error) {
      console.error("Map update error:", error);

      /*
       * Keep the last successful map visible
       * when the new request fails.
       */
      setIsLegendVisible(false);

      setError(error.message || "Something went wrong while updating the map.");
    } finally {
      /*
       * Always stop the loading indicators,
       * whether the request succeeds or fails.
       */
      setLoading(false);
      setIsUpdating(false);
    }
  };

  const handleLayerChange = (layerType) => {
    setSelectedLayer(layerType);
    setMapUrl("");
    setCurrentTimeSeriesUrl("");
    setError(null);

    setCenter(DEFAULT_CENTER);
    setZoom(DEFAULT_ZOOM);
    setBounds(null);

    setTimeSeriesData([]);
    setTimeSeriesMaps([]);
    setCalendarDayAverages([]);
    setSelectedDate(null);

    setHasAppliedStudyPeriod(false);
    setAppliedStartDate("");
    setAppliedEndDate("");

    /*
     * MVI represents one annual mangrove extent,
     * so it only needs one selected year.
     *
     * Require the user to choose the observation year.
     */
    if (layerType === "mvi") {
      setStartDate("");
      setEndDate("");
    }

    if (layerType) {
      setShowModal(false);
    }
  };

  const handleRegionChange = (regionId) => {
    setSelectedRegion(regionId || null);
    setSelectedProvince(null);
    setSelectedMunicipality(null);

    setHasAppliedStudyPeriod(false);
    setAppliedStartDate("");
    setAppliedEndDate("");
  };

  const handleProvinceChange = (provinceId) => {
    setSelectedProvince(provinceId || null);
    setSelectedMunicipality(null);

    setHasAppliedStudyPeriod(false);
    setAppliedStartDate("");
    setAppliedEndDate("");
  };

  const handleMunicipalityChange = (municipalityId) => {
    setSelectedMunicipality(municipalityId || null);
  };

  const handleDateChange = ({
    startDate: newStartDate,
    endDate: newEndDate,
  }) => {
    setMapUrl("");
    setTimeSeriesMetadata(null);
    setStartDate(newStartDate);
    setEndDate(newEndDate);

    // Hide the current raster until the user clicks Apply Changes again
    setHasAppliedStudyPeriod(false);
    setAppliedStartDate("");
    setAppliedEndDate("");
  };

  const handleUpdateMap = (start, end) => {
    /*
     * MVI mode uses only one annual map year.
     */
    if (selectedLayer === "mvi") {
      const selectedMviYear = getYear(end);

      if (!selectedMviYear) {
        setError("Please select an MVI year.");
        return;
      }

      setAppliedStartDate("");
      setAppliedEndDate(String(selectedMviYear));

      setHasAppliedStudyPeriod(true);
      setIsLegendVisible(false);
      setError(null);

      fetchMapData("", String(selectedMviYear), "mvi");

      return;
    }

    /*
     * NDVI comparison and decline/change mode
     * continue using historical and current years.
     */
    const startYear = getYear(start);
    const endYear = getYear(end);

    if (!startYear || !endYear) {
      setError("Please select a historical year and a current year.");
      return;
    }

    if (startYear > endYear) {
      setError(
        "Historical year must be earlier than or equal to current year.",
      );
      return;
    }

    setAppliedStartDate(start);
    setAppliedEndDate(end);
    setHasAppliedStudyPeriod(true);
    setError(null);

    if (selectedLayer === "ndvi") {
      setIsLegendVisible(true);
    } else {
      setIsLegendVisible(false);
    }

    fetchMapData(start, end, selectedLayer);
  };

  const togglePanel = () => {
    setIsPanelVisible(!isPanelVisible);
  };

  const toggleLegend = () => {
    setIsLegendVisible(!isLegendVisible);
  };

  const toggleGraph = () => {
    setIsGraphVisible(!isGraphVisible);
  };

  const toggleTimeController = () => {
    setIsTimeControllerVisible(!isTimeControllerVisible);
  };

  const handleTimeSeriesDateChange = (date) => {
    setSelectedDate(date);
  };

  const handleAnimationPlayStateChange = (isPlaying) => {
    setIsAnimationPlaying(isPlaying);
  };

  const getYear = (dateValue) => {
    if (!dateValue) return null;
    return Number(String(dateValue).slice(0, 4));
  };

  const declineColorFn = (values) => {
    const value = values?.[0];

    if (value === null || value === undefined || isNaN(value)) return null;

    // Your decline raster is 1 = decline, 0 = no decline
    if (value >= 1) return "rgba(255, 0, 0, 0.85)";

    // Hide non-decline areas
    return null;
  };

  const renderMapLayers = ({
    TileLayer,
    ImageOverlay,
    Marker,
    Popup,
    GeoJSON,
    map,
  }) => {
    // Store map instance for programmatic control
    if (map && !mapInstance) {
      setMapInstance(map);
    }

    const activeTileUrl =
      selectedLayer === "decline" && changeMapView === "gmw"
        ? gmwFullMapUrl
        : currentTimeSeriesUrl || mapUrl;

    const appliedStartYear = getYear(appliedStartDate);
    const appliedEndYear = getYear(appliedEndDate);

    const shouldShowDecline =
      selectedLayer === "decline" &&
      selectedRegion === "PH17" &&
      selectedProvince === "PH17053" &&
      hasAppliedStudyPeriod &&
      appliedStartYear === 2019 &&
      appliedEndYear === 2024;

    const shouldShowNdvi =
      selectedLayer === "ndvi" &&
      selectedRegion === "PH17" &&
      selectedProvince === "PH17053" &&
      hasAppliedStudyPeriod &&
      appliedEndYear >= 2019 &&
      appliedEndYear <= 2025;

    // console.log('selectedLayer:', selectedLayer);
    // console.log('selectedRegion:', selectedRegion);
    // console.log('selectedProvince:', selectedProvince);
    // console.log('startDate:', startDate);
    // console.log('endDate:', endDate);
    // console.log('appliedStartYear:', appliedStartYear);
    // console.log('appliedEndYear:', appliedEndYear);
    // console.log('hasAppliedStudyPeriod:', hasAppliedStudyPeriod);
    // console.log('shouldShowNdvi:', shouldShowNdvi);

    // console.log('shouldShowDecline:', shouldShowDecline);
    // console.log('appliedStartYear:', appliedStartYear);
    // console.log('appliedEndYear:', appliedEndYear);
    // console.log('hasAppliedStudyPeriod:', hasAppliedStudyPeriod);

    return (
      <>
        {/* Base Map Layer */}
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors"
        />

        {/* Selected municipality boundary */}
        {(selectedLayer === "mvi" ||
          selectedLayer === "ndvi" ||
          selectedLayer === "decline") &&
          mapUrl &&
          timeSeriesMetadata?.focusArea?.municipalityCode &&
          timeSeriesMetadata?.focusArea?.boundaryGeoJson && (
            <GeoJSON
              key={timeSeriesMetadata.focusArea.municipalityCode}
              data={timeSeriesMetadata.focusArea.boundaryGeoJson}
              style={{
                color: "#123B35",
                weight: 2,
                opacity: 1,
                fill: false,
                fillOpacity: 0,
              }}
              interactive={false}
            />
          )}

        {/* Data Layer */}
        {activeTileUrl && (
          <TileLayer
            key={activeTileUrl}
            url={activeTileUrl}
            attribution="Google Earth Engine"
            opacity={1}
            /*
             * Wait for the user's pan or zoom movement
             * to finish before requesting the new tile set.
             */
            updateWhenIdle={true}
            updateWhenZooming={false}
            /*
             * Retain nearby tiles without requesting
             * an excessive four-tile buffer.
             */
            keepBuffer={1}
            /*
             * Prevent extra high-density tile requests.
             */
            detectRetina={false}
            /*
             * The stored asset has a 20-meter native grid.
             * Above zoom 13, enlarge the prepared tiles.
             */
            maxNativeZoom={13}
            maxZoom={18}
          />
        )}

        {/* GMW mapped-change overlay */}
        {selectedLayer === "decline" &&
          showGmwChangeOverlay &&
          gmwChangeUrl &&
          mapUrl && (
            <TileLayer
              key={gmwChangeUrl}
              url={gmwChangeUrl}
              attribution="Global Mangrove Watch v4.1.12"
              opacity={gmwOverlayOpacity}
              zIndex={500}
              updateWhenIdle={true}
              updateWhenZooming={false}
              keepBuffer={1}
              detectRetina={false}
              maxNativeZoom={13}
              maxZoom={18}
            />
          )}

        {/* Persistent mangrove candidate outline (2019–2025) */}

        {selectedLayer === "ndvi" &&
          appliedStartYear < appliedEndYear &&
          showPersistentOverlay &&
          persistentOverlayUrl && (
            <TileLayer
              key={persistentOverlayUrl}
              url={persistentOverlayUrl}
              attribution="Google Earth Engine"
              opacity={1}
              maxNativeZoom={13}
              maxZoom={18}
            />
          )}

        {/* {shouldShowNdvi && (
          <GeoTiffOverlay
            url="/data/palawan_mangrove_ndvi_2024_single.tif"
            opacity={1}
            pixelValuesToColorFn={ndviColorFn}
            onLoadingChange={setIsRasterLoading}
          />
        )} */}

        {/* {shouldShowDecline && (
          <GeoTiffOverlay
            url="/data/palawan_mangrove_decline_2019_2024_web.tif"
            opacity={1}
            pixelValuesToColorFn={declineColorFn}
            onLoadingChange={setIsRasterLoading}
          />
        )} */}

        {/* Decline Image Overlay */}
        {/* {selectedLayer === 'decline' && (
          <GeoTiffOverlay
            url="/data/palawan_mangrove_decline_2019_2024.tif"
            opacity={0.65}
            pixelValuesToColorFn={(values) => {
              const val = values?.[0];
              if (val === 1) return 'rgba(255, 0, 0, 0.7)';
              return null;
            }}
          />
        )} */}

        {/* Real GEE Output Preview */}
        {/* {selectedLayer === 'decline' && (
          <div
            style={{
              position: 'absolute',
              bottom: '20px',
              right: '20px',
              zIndex: 1000,
              background: 'rgba(255, 255, 255, 0.95)',
              padding: '12px',
              borderRadius: '10px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
              width: '260px'
            }}
          >
            <div style={{ fontSize: '14px', fontWeight: '700', marginBottom: '8px', color: '#1f2937' }}>
              Decline Layer Preview
            </div>

            <img
              src="/assets/decline-map.png"
              alt="Vegetation Decline Map"
              style={{
                width: '100%',
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                marginBottom: '8px'
              }}
            />

            <div style={{ fontSize: '12px', color: '#4b5563', lineHeight: '1.5' }}>
              Screenshot exported from the Google Earth Engine decline analysis for the selected pilot area.
            </div>
          </div>
        )} */}

        {/* Decline Map Overlay */}
        {/* {selectedLayer === 'decline' && (
          <img
            src="/assets/decline-map.png"
            alt="Decline Map Overlay"
            style={{
              position: 'absolute',
              top: '180px',
              left: '420px',
              width: '220px',
              height: '220px',
              objectFit: 'cover',
              opacity: 0.65,
              zIndex: 900,
              border: '2px solid rgba(255,255,255,0.7)',
              borderRadius: '4px',
              pointerEvents: 'none'
            }}
          />
        )} */}

        {/* Welcome Modal */}
        {!selectedLayer && !loading && showModal && (
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              background: "rgba(255, 255, 255, 0.95)",
              padding: "24px 32px",
              borderRadius: "12px",
              zIndex: 1000,
              boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
              textAlign: "center",
              maxWidth: "300px",
            }}
          >
            <button
              onClick={() => {
                setShowModal(false);
              }}
              style={{
                position: "absolute",
                top: "10px",
                right: "10px",
                background: "transparent",
                border: "none",
                fontSize: "24px",
                cursor: "pointer",
                color: "#6c757d",
                lineHeight: "1",
                padding: "0",
              }}
            >
              &times;
            </button>
            <div
              style={{
                fontSize: "48px",
                marginBottom: "16px",
              }}
            >
              🛰️
            </div>
            <h3
              style={{
                margin: "0 0 8px 0",
                fontSize: "18px",
                fontWeight: "600",
                color: "#343a40",
              }}
            >
              Welcome to MangroveLens
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: "14px",
                color: "#6c757d",
                lineHeight: "1.4",
              }}
            >
              Select a mangrove layer to explore NDVI comparison and possible
              vegetation decline in your study area.
            </p>
          </div>
        )}

        {/* Flood View Selector */}
        {/*
        {selectedLayer === 'flood' && floodMaps.flooded && (
          <div style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'rgba(255, 255, 255, 0.95)',
            padding: '12px',
            borderRadius: '8px',
            zIndex: 1000,
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            minWidth: '200px'
          }}>
            <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '10px', color: '#343a40' }}>
              Flood Analysis Views
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <button
                onClick={() => setSelectedFloodView('flooded')}
                style={{
                  padding: '6px 12px',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px',
                  background: selectedFloodView === 'flooded' ? '#0066cc' : 'white',
                  color: selectedFloodView === 'flooded' ? 'white' : '#495057',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: selectedFloodView === 'flooded' ? '600' : '400'
                }}
              >
                🌊 Flooded Areas
              </button>
              <button
                onClick={() => setSelectedFloodView('before')}
                style={{
                  padding: '6px 12px',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px',
                  background: selectedFloodView === 'before' ? '#0066cc' : 'white',
                  color: selectedFloodView === 'before' ? 'white' : '#495057',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: selectedFloodView === 'before' ? '600' : '400'
                }}
              >
                📡 Before Flood
              </button>
              <button
                onClick={() => setSelectedFloodView('after')}
                style={{
                  padding: '6px 12px',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px',
                  background: selectedFloodView === 'after' ? '#0066cc' : 'white',
                  color: selectedFloodView === 'after' ? 'white' : '#495057',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: selectedFloodView === 'after' ? '600' : '400'
                }}
              >
                📡 After Flood
              </button>
              <button
                onClick={() => setSelectedFloodView('difference')}
                style={{
                  padding: '6px 12px',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px',
                  background: selectedFloodView === 'difference' ? '#0066cc' : 'white',
                  color: selectedFloodView === 'difference' ? 'white' : '#495057',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: selectedFloodView === 'difference' ? '600' : '400'
                }}
              >
                🔄 Difference
              </button>
            </div>
            {floodStatistics && (
              <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #dee2e6' }}>
                <div style={{ fontSize: '13px', color: '#6c757d', marginBottom: '4px' }}>Flood Extent:</div>
                <div style={{ fontSize: '16px', fontWeight: '600', color: '#dc3545' }}>
                  {floodStatistics.floodedAreaHa} ha
                </div>
                <div style={{ fontSize: '12px', color: '#6c757d' }}>
                  ({floodStatistics.floodedAreaKm2} km²)
                </div>
              </div>
            )}
          </div>
        )}
        */}

        {/* Time Controller for NDVI */}
        {selectedLayer === "ndvi" &&
          timeSeriesMaps.length > 0 &&
          !isTimeControllerVisible && (
            <button
              onClick={toggleTimeController}
              style={{
                position: "absolute",
                bottom: "20px",
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 1001,
                background: "rgba(255, 255, 255, 0.95)",
                border: "1px solid #dee2e6",
                borderRadius: "6px",
                padding: "10px 16px",
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                fontSize: "14px",
                transition: "all 0.3s ease",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontWeight: "500",
                color: "#495057",
              }}
              title="Show Time Controls"
              onMouseEnter={(e) => {
                e.target.style.background = "rgba(255, 255, 255, 1)";
                e.target.style.transform = "translateX(-50%) scale(1.05)";
              }}
              onMouseLeave={(e) => {
                e.target.style.background = "rgba(255, 255, 255, 0.95)";
                e.target.style.transform = "translateX(-50%) scale(1)";
              }}
            >
              <span>⏯️</span>
              Time Controls ({timeSeriesMaps.length} maps)
            </button>
          )}

        {/* Show persistent NDVI trend only for multi-year periods */}
        {shouldShowNdvi && appliedStartYear < appliedEndYear && (
          <AnnualNdviGraph
            startYear={appliedStartYear}
            endYear={appliedEndYear}
            ndviMeans={persistentNdviStats?.ndviMeans ?? []}
            persistentAreaHa={persistentNdviStats?.persistentAreaHa ?? null}
            focusAreaName={
              timeSeriesMetadata?.focusArea?.municipalityCode
                ? `${timeSeriesMetadata.focusArea.name}, Palawan`
                : "Palawan"
            }
          />
        )}

        {/* NDVI Graph Panel */}
        {/* {selectedLayer === 'ndvi' && (
          <NDVIGraphPanel
            calendarDayAverages={calendarDayAverages}
            isVisible={isGraphVisible}
            onToggle={toggleGraph}
            selectedDate={selectedDate}
            metadata={timeSeriesMetadata}
          />
        )} */}
      </>
    );
  };

  const selectedYearLabel = getYear(endDate) || "—";

  // Annual mean NDVI for the selected observation years.
  // Each value uses that year's own MVI mangrove candidate extent.
  const historicalNdviYear = getYear(appliedStartDate);
  const currentNdviYear = getYear(appliedEndDate);

  const isMunicipalityNdvi = Boolean(
    timeSeriesMetadata?.focusArea?.municipalityCode,
  );

  const historicalAnnualNdvi = isMunicipalityNdvi
    ? persistentNdviStats?.annualNdviMeans?.startYear
    : ANNUAL_NDVI_MEANS.find((item) => item.year === historicalNdviYear);

  const currentAnnualNdvi = isMunicipalityNdvi
    ? persistentNdviStats?.annualNdviMeans?.endYear
    : ANNUAL_NDVI_MEANS.find((item) => item.year === currentNdviYear);

  const activeView =
    selectedLayer === "ndvi"
      ? "trends"
      : selectedLayer === "decline"
        ? "decline"
        : showReferenceOutline
          ? "comparison"
          : "extent";
  const hasLiveMap = Boolean(mapUrl);
  const selectView = (view) => {
    if (view === "extent" || view === "comparison") {
      const outline = view === "comparison";
      setShowReferenceOutline(outline);
      setReferenceSource("gmw");
      if (selectedLayer !== "mvi") {
        handleLayerChange("mvi");
      } else {
        setMapUrl("");
        setTimeSeriesMetadata(null);
      }
    } else if (view === "trends" && selectedLayer !== "ndvi") {
      handleLayerChange("ndvi");
    } else if (view === "decline" && selectedLayer !== "decline") {
      handleLayerChange("decline");
    }
  };

  return (
    <Layout selectedLayer={selectedLayer} isSidebarExpanded={isSidebarExpanded}>
      <div className={styles.pageShell}>
        <nav
          className={`${styles.rail} ${
            isSidebarExpanded ? styles.railExpanded : styles.railCollapsed
          }`}
          aria-label="Primary navigation"
        >
          <div className={styles.brandRow}>
            {/* MangroveLens Logo */}
            <div className={styles.mark} title="MangroveLens">
              <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <path
                  d="M16 27V12m0 9-9 5m9-7 8 6M16 13c-8 0-11-5-10-10 7 0 10 3 10 10Zm0-1c0-7 5-10 11-10 0 6-4 10-11 10Z"
                  stroke="#c7f6e0"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* MangroveLens Branding */}
            <div className={styles.brandText}>
              <span className={styles.brandName}>MangroveLens</span>
              <span className={styles.brandSubtitle}>Monitoring Dashboard</span>
            </div>

            {/* Expand / Collapse Button */}
            <button
              type="button"
              className={styles.sidebarToggle}
              title={isSidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
              aria-label={
                isSidebarExpanded ? "Collapse sidebar" : "Expand sidebar"
              }
              aria-expanded={isSidebarExpanded}
              onClick={() => setIsSidebarExpanded(!isSidebarExpanded)}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path
                  d={isSidebarExpanded ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"}
                />
              </svg>
            </button>
          </div>

          {/* Sidebar Section Heading */}
          {isSidebarExpanded && (
            <div
              style={{
                borderTop: "1px solid rgba(166, 197, 187, 0.25)",
                paddingTop: "18px",
                marginTop: "4px",
                color: "#a6c5bb",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              MONITORING TOOLS
            </div>
          )}

          <button
            title="Map Explorer"
            aria-label="Map Explorer"
            type="button"
            className={
              activeView === "extent" || activeView === "comparison"
                ? styles.navActive
                : styles.navButton
            }
            onClick={() => selectView("extent")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15" />
            </svg>

            <span>Map Explorer</span>
          </button>
          <button
            title="NDVI Trends"
            aria-label="NDVI Trends"
            type="button"
            aria-pressed={activeView === "trends"}
            className={
              activeView === "trends" ? styles.navActive : styles.navButton
            }
            onClick={() => selectView("trends")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 19V6m0 13h16M7 15l4-4 3 2 5-7" />
            </svg>

            <span>NDVI Analysis</span>
          </button>
          <button
            title="Candidate Change"
            aria-label="Candidate Change"
            type="button"
            aria-pressed={activeView === "decline"}
            className={
              activeView === "decline" ? styles.navActive : styles.navButton
            }
            onClick={() => selectView("decline")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 5v14h16M7 8l5 5 3-3 5 5m-4 0h4v-4" />
            </svg>

            <span>Candidate Change</span>
          </button>
          <div className={styles.navBottom}>
            <button
              title="About Project"
              aria-label="About Project"
              type="button"
              className={styles.navButton}
              onClick={() => setShowProjectInfo(!showProjectInfo)}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v5" />
                <circle
                  cx="12"
                  cy="7.5"
                  r="0.8"
                  fill="currentColor"
                  stroke="none"
                />
              </svg>

              <span>About Project</span>
            </button>
          </div>
        </nav>
        {showProjectInfo && (
          <div
            style={{
              position: "fixed",
              left: isSidebarExpanded ? 12 : 86,
              transform: "none",
              bottom: 116,
              zIndex: 1200,
              width: isSidebarExpanded ? 250 : 235,
              maxWidth: "calc(100vw - 100px)",
              boxSizing: "border-box",
              padding: 18,
              fontSize: 13,
              lineHeight: 1.6,
              background: "white",
              border: "1px solid #e4ebe6",
              borderRadius: 12,
              fontSize: 12,
              boxShadow: "0 12px 32px #153a3030",
            }}
          >
            MangroveLens is a research prototype for monitoring provisional
            mangrove candidate extent.
            <button
              type="button"
              style={{ display: "block", marginTop: 10 }}
              onClick={() => setShowProjectInfo(false)}
            >
              Close
            </button>
          </div>
        )}
        <div className={styles.content}>
          <div className={styles.headingRow}>
            <div>
              <h1>
                {selectedLayer === "ndvi"
                  ? "NDVI Analysis"
                  : selectedLayer === "decline"
                    ? "Mangrove Candidate Change"
                    : "Potential Mangrove Areas (MVI)"}
              </h1>

              <p>
                {selectedLayer === "ndvi"
                  ? "Explore vegetation greenness in mangrove candidate areas across selected years."
                  : selectedLayer === "decline"
                    ? "Compare selected years to identify potential changes in mangrove candidate extent."
                    : "Explore areas identified as potential mangroves using Sentinel-2 imagery."}
              </p>
            </div>
          </div>
          <div className={styles.workspace}>
            <section className={styles.controlsCard}>
              <ControlPanel
                startDate={startDate}
                endDate={endDate}
                selectedLayer={selectedLayer}
                selectedMunicipality={selectedMunicipality}
                municipalities={municipalities}
                onMunicipalityChange={handleMunicipalityChange}
                onDateChange={handleDateChange}
                onUpdateMap={handleUpdateMap}
                isUpdating={isUpdating}
                error={error}
                showReferenceOutline={showReferenceOutline}
                onShowReferenceOutlineChange={(value) => {
                  setShowReferenceOutline(value);
                  setMapUrl("");
                  setTimeSeriesMetadata(null);
                }}
                referenceSource={referenceSource}
                onReferenceSourceChange={setReferenceSource}
                showPersistentOverlay={showPersistentOverlay}
                onShowPersistentOverlayChange={setShowPersistentOverlay}
              />
            </section>
            <section
              className={styles.mapCard}
              aria-label="Interactive Philippines map"
            >
              <Map
                center={center}
                zoom={zoom}
                selectedRegion={null}
                selectedProvince={selectedProvince}
                selectedLayer={selectedLayer}
                onMapReady={setMapInstance}
              >
                {renderMapLayers}
              </Map>

              <div className={styles.mapTop}>
                <div className={styles.mapLabel}>
                  <div className={styles.mapPin}>⌖</div>
                  <div>
                    <strong>
                      {hasLiveMap
                        ? selectedLayer === "decline"
                          ? `${
                              timeSeriesMetadata?.focusArea?.municipalityCode
                                ? `${timeSeriesMetadata.focusArea.name}, Palawan`
                                : "Palawan"
                            } · ${getYear(appliedStartDate)}–${getYear(appliedEndDate)} · ${
                              changeMapView === "gmw"
                                ? "GMW mapped change"
                                : changeMapView === "both"
                                  ? "MVI + GMW comparison"
                                  : "MVI candidate change"
                            }`
                          : `${
                              (selectedLayer === "mvi" ||
                                selectedLayer === "ndvi") &&
                              timeSeriesMetadata?.focusArea?.municipalityCode
                                ? `${timeSeriesMetadata.focusArea.name}, Palawan`
                                : "Palawan"
                            } · ${timeSeriesMetadata?.year || selectedYearLabel} ${
                              activeView === "comparison"
                                ? "MVI + GMW outline"
                                : selectedLayer === "mvi"
                                  ? "MVI candidate extent"
                                  : selectedLayer === "ndvi"
                                    ? "NDVI"
                                    : "candidate change"
                            }`
                        : "Philippines · Map overview"}
                    </strong>

                    <small>
                      {hasLiveMap
                        ? selectedLayer === "decline"
                          ? changeMapView === "gmw"
                            ? "Global Mangrove Watch v4.1.12 · Google Earth Engine"
                            : changeMapView === "both"
                              ? "Sentinel-2 MVI + GMW v4.1.12 · Google Earth Engine"
                              : "Sentinel-2 MVI · Google Earth Engine"
                          : "Sentinel-2 · Google Earth Engine layer"
                        : "OpenStreetMap basemap · Choose a year and update the map"}
                    </small>
                  </div>
                </div>
              </div>

              {(loading || isUpdating || isRasterLoading) && (
                <div className={styles.mapUpdatingNotice} role="status">
                  <span className={styles.mapUpdatingSpinner} />
                  Loading map from Earth Engine…
                </div>
              )}
            </section>

            <aside
              className={`${styles.infoCard} ${
                selectedLayer === "ndvi" ? styles.ndviSummaryCard : ""
              }`}
              aria-label="Analysis summary"
            >
              <h2>Analysis summary</h2>

              {/* MVI and GMW map selection */}
              {selectedLayer === "decline" &&
                hasAppliedStudyPeriod &&
                mapUrl && (
                  <div
                    style={{
                      marginTop: "12px",
                      marginBottom: "14px",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        marginBottom: "8px",
                      }}
                    >
                      Change Map Display
                    </p>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "7px",
                      }}
                    >
                      {[
                        ["mvi", "MVI Only"],
                        ["gmw", "GMW Only"],
                        ["both", "MVI + GMW"],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => {
                            setChangeMapView(value);
                            setShowGmwChangeOverlay(value === "both");
                          }}
                          style={{
                            padding: "10px",
                            borderRadius: "8px",
                            border:
                              changeMapView === value
                                ? "2px solid #1F7664"
                                : "1px solid #dce5df",
                            background:
                              changeMapView === value ? "#e6f4ed" : "#ffffff",
                            color: "#173d35",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: changeMapView === value ? 700 : 400,
                            textAlign: "left",
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {/* GMW change comparison controls */}
              {selectedLayer === "decline" &&
                changeMapView === "both" &&
                hasAppliedStudyPeriod &&
                mapUrl && (
                  <div
                    style={{
                      padding: "14px",
                      marginTop: "12px",
                      marginBottom: "16px",
                      background: "#f5f7f6",
                      border: "1px solid #e2e8e5",
                      borderRadius: "12px",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "9px",
                        cursor: "pointer",
                        fontSize: "13px",
                        fontWeight: 600,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={showGmwChangeOverlay}
                        onChange={(e) =>
                          setShowGmwChangeOverlay(e.target.checked)
                        }
                      />
                      Show GMW Change Overlay
                    </label>

                    {showGmwChangeOverlay && (
                      <div style={{ marginTop: "14px" }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "12px",
                            marginBottom: "7px",
                          }}
                        >
                          <span>GMW Opacity</span>
                          <strong>
                            {Math.round(gmwOverlayOpacity * 100)}%
                          </strong>
                        </div>

                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={gmwOverlayOpacity}
                          onChange={(e) =>
                            setGmwOverlayOpacity(Number(e.target.value))
                          }
                          style={{
                            width: "100%",
                            accentColor: "#A855F7",
                          }}
                        />

                        <p
                          style={{
                            fontSize: "11px",
                            color: "#64748b",
                            marginTop: "8px",
                          }}
                        >
                          {!gmwChangeUrl
                            ? "Loading GMW overlay..."
                            : "GMW overlay loaded."}
                        </p>

                        <div
                          style={{
                            fontSize: "11px",
                            lineHeight: "1.8",
                            marginTop: "10px",
                          }}
                        >
                          <div>
                            <span style={{ color: "#A855F7" }}>●</span> GMW
                            newly mapped
                          </div>

                          <div>
                            <span style={{ color: "#FFB000" }}>●</span> GMW no
                            longer mapped
                          </div>
                        </div>

                        <p
                          style={{
                            fontSize: "10px",
                            color: "#64748b",
                            marginTop: "10px",
                          }}
                        >
                          Global Mangrove Watch v4.1.12. Independent reference,
                          not ground truth.
                        </p>
                      </div>
                    )}
                  </div>
                )}

              <div className={styles.status}>
                <span className={styles.statusDot} />
                {hasLiveMap
                  ? "Map layer loaded"
                  : "Results will appear when connected"}
              </div>

              {selectedLayer === "ndvi" ? (
                <>
                  {historicalNdviYear < currentNdviYear ? (
                    <>
                      {/* MULTI-YEAR: Persistent NDVI values */}
                      <p className={styles.metricHead}>
                        Persistent NDVI Summary
                      </p>

                      {persistentNdviStats?.ndviMeans?.length > 0 ? (
                        persistentNdviStats.ndviMeans.map((item) => (
                          <div className={styles.metric} key={item.year}>
                            <div className={styles.metricLabel}>
                              Year ({item.year})
                            </div>

                            <p className={styles.metricValue}>
                              {Number.isFinite(item.meanNdvi)
                                ? item.meanNdvi.toFixed(4)
                                : "—"}
                            </p>

                            <div className={styles.metricSub}>
                              Persistent mean NDVI
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className={styles.smallNote}>
                          {hasAppliedStudyPeriod && mapUrl
                            ? "Persistent NDVI values are loading or unavailable."
                            : "Select a multi-year period and update the map."}
                        </p>
                      )}

                      <p className={styles.smallNote}>
                        These values represent mean NDVI within the same
                        MVI-derived mangrove candidate areas across all selected
                        years, using pixels with valid NDVI throughout the
                        period. They describe vegetation greenness, not
                        confirmed mangrove degradation or recovery.
                      </p>
                    </>
                  ) : (
                    <>
                      {/* SINGLE-YEAR: Annual NDVI value */}
                      <p className={styles.metricHead}>Annual NDVI Summary</p>

                      <div className={styles.metric}>
                        <div className={styles.metricLabel}>
                          Year ({currentNdviYear || "—"})
                        </div>

                        <p className={styles.metricValue}>
                          {hasAppliedStudyPeriod &&
                          mapUrl &&
                          !isUpdating &&
                          Number.isFinite(currentAnnualNdvi?.meanNdvi)
                            ? currentAnnualNdvi.meanNdvi.toFixed(4)
                            : "—"}
                        </p>

                        <div className={styles.metricSub}>Annual mean NDVI</div>
                      </div>

                      <p className={styles.smallNote}>
                        This value represents mean NDVI within the selected
                        year's MVI-derived mangrove candidate extent. It
                        describes vegetation greenness, not confirmed mangrove
                        health or degradation.
                      </p>
                    </>
                  )}
                </>
              ) : selectedLayer === "decline" ? (
                <>
                  <p className={styles.metricHead}>
                    MVI Candidate Change Summary
                  </p>

                  {hasAppliedStudyPeriod && mapUrl && !isUpdating && (
                    <p className={styles.smallNote}>
                      {timeSeriesMetadata?.focusArea?.name || "All of Palawan"}
                      {" · "}
                      {getYear(appliedStartDate)}–{getYear(appliedEndDate)}
                    </p>
                  )}

                  {[
                    {
                      label: "Persistent candidate",
                      key: "persistentAreaHa",
                      color: "#00C853",
                      description: "Candidate in both selected years",
                    },
                    {
                      label: "Candidate gain",
                      key: "gainAreaHa",
                      color: "#2979FF",
                      description: "Candidate in the end year only",
                    },
                    {
                      label: "Candidate loss",
                      key: "lossAreaHa",
                      color: "#FF1744",
                      description: "Candidate in the start year only",
                    },
                    {
                      label: "Net candidate change",
                      key: "netChangeHa",
                      color: "#173D35",
                      description: "Candidate gain minus candidate loss",
                    },
                  ].map((item) => {
                    const value =
                      timeSeriesMetadata?.areaStatistics?.[item.key];

                    const hasValue =
                      hasAppliedStudyPeriod &&
                      mapUrl &&
                      !isUpdating &&
                      timeSeriesMetadata?.areaStatistics?.hasValidComparison &&
                      Number.isFinite(value);

                    return (
                      <div className={styles.metric} key={item.key}>
                        <div
                          className={styles.metricLabel}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "7px",
                          }}
                        >
                          <span
                            style={{
                              width: "10px",
                              height: "10px",
                              minWidth: "10px",
                              borderRadius: "3px",
                              background: item.color,
                            }}
                          />
                          {item.label}
                        </div>

                        <p className={styles.metricValue}>
                          {hasValue
                            ? `${item.key === "netChangeHa" && value > 0 ? "+" : ""}${value.toLocaleString(
                                "en-US",
                                {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                },
                              )}`
                            : "—"}{" "}
                          <span className={styles.metricUnit}>ha</span>
                        </p>

                        <div className={styles.metricSub}>
                          {item.description}
                        </div>
                      </div>
                    );
                  })}

                  {hasAppliedStudyPeriod &&
                    mapUrl &&
                    !isUpdating &&
                    timeSeriesMetadata?.areaStatistics?.hasValidComparison ===
                      false && (
                      <p className={styles.smallNote}>
                        No valid MVI comparison data is available for the
                        selected area and years.
                      </p>
                    )}

                  <p className={styles.smallNote}>
                    Only pixels with valid MVI observations in both selected
                    years are included. These statistics represent provisional
                    candidate changes, not confirmed mangrove loss or
                    restoration.
                  </p>

                  {changeMapView === "gmw" && (
                    <p className={styles.smallNote}>
                      The statistics above describe MVI-derived candidate
                      changes, not GMW mapped changes.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className={styles.metricHead}>Selected observation</p>

                  <div className={styles.metric}>
                    <div className={styles.metricLabel}>
                      {selectedLayer === "mvi" ? (
                        <MetricHelp
                          label="MVI candidate extent"
                          title="Mangrove Vegetation Index (MVI)"
                          description="MVI uses satellite imagery to identify areas that may contain mangroves based on their vegetation and moisture characteristics. Candidate extent refers to the total area identified as potential mangroves, measured in hectares (ha). These areas have not been confirmed through field validation."
                        />
                      ) : (
                        "Candidate change"
                      )}
                    </div>

                    <p className={styles.metricValue}>
                      {selectedLayer === "mvi" &&
                      mapUrl &&
                      Number.isFinite(timeSeriesMetadata?.candidateAreaHa)
                        ? timeSeriesMetadata.candidateAreaHa.toLocaleString(
                            "en-US",
                            {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            },
                          )
                        : "—"}{" "}
                      <span className={styles.metricUnit}>ha</span>
                    </p>

                    <div className={styles.metricSub}>
                      {selectedLayer === "mvi" &&
                      mapUrl &&
                      Number.isFinite(timeSeriesMetadata?.candidateAreaHa)
                        ? "Total potential mangrove area"
                        : "No computed area statistic loaded"}
                    </div>

                    {selectedLayer === "mvi" &&
                      mapUrl &&
                      Number.isFinite(timeSeriesMetadata?.candidateAreaHa) && (
                        <div
                          style={{
                            marginTop: "10px",
                            paddingTop: "10px",
                            borderTop: "1px solid #dce8df",
                            fontSize: "11px",
                            color: "#54736B",
                            lineHeight: "1.8",
                          }}
                        >
                          <div>
                            Focus area: {timeSeriesMetadata.focusArea?.name}
                          </div>
                          <div>Observation year: {timeSeriesMetadata.year}</div>
                        </div>
                      )}
                  </div>
                </>
              )}

              {selectedLayer !== "ndvi" && (
                <>
                  <div className={styles.rule} />
                  <p className={styles.legendTitle}>Map interpretation</p>
                </>
              )}
              {selectedLayer === "mvi" && (
                <div className={styles.legend} style={{ marginBottom: 16 }}>
                  {mapUrl &&
                    timeSeriesMetadata?.focusArea?.municipalityCode &&
                    timeSeriesMetadata?.focusArea?.boundaryGeoJson && (
                      <div className={styles.legendRow}>
                        <span
                          style={{
                            display: "inline-block",
                            width: "14px",
                            minWidth: "14px",
                            height: "2px",
                            background: "#123B35",
                          }}
                        />
                        Selected municipality boundary
                      </div>
                    )}

                  <div className={styles.legendRow}>
                    <span
                      className={styles.swatch}
                      style={{ background: "#00E676" }}
                    />
                    Current MVI candidate layer
                  </div>

                  {showReferenceOutline && (
                    <div className={styles.legendRow}>
                      <span
                        className={styles.swatch}
                        style={{ background: "#FF00FF" }}
                      />
                      GMW outline (currently available reference)
                    </div>
                  )}
                </div>
              )}
            </aside>

            {selectedLayer === "ndvi" ? (
              <aside
                className={styles.ndviLegendCard}
                aria-label="Mangrove NDVI legend"
              >
                <p className={styles.legendTitle}>Mangrove NDVI Legend</p>

                <p className={styles.smallNote}>
                  NDVI indicates vegetation greenness within each year's
                  MVI-derived mangrove candidate areas.
                </p>

                <div className={styles.legend}>
                  {NDVI_CLASSES.map((item) => (
                    <div className={styles.legendRow} key={item.name}>
                      <span
                        className={styles.swatch}
                        style={{ background: item.color }}
                      />
                      <span>
                        {item.name}
                        <span
                          style={{
                            display: "block",
                            fontSize: "11px",
                            color: "#6b7280",
                          }}
                        >
                          NDVI {item.range}
                        </span>
                      </span>
                    </div>
                  ))}

                  {historicalNdviYear < currentNdviYear &&
                    showPersistentOverlay &&
                    persistentOverlayUrl && (
                      <div className={styles.legendRow}>
                        <span
                          className={styles.swatch}
                          style={{ background: "#FFFF00" }}
                        />
                        <span>
                          Persistent mangrove candidate outline (
                          {historicalNdviYear}–{currentNdviYear})
                        </span>
                      </div>
                    )}
                </div>

                <p className={styles.source}>
                  NDVI: Sentinel-2 SR Harmonized. Mask: Same-year MVI-derived
                  mangrove candidate extent. Transparent areas are outside the
                  candidate mask or contain no NDVI data. Persistent outlines
                  indicate locations consistently classified as candidates
                  throughout 2019–2025, not confirmed mangrove health.
                </p>
              </aside>
            ) : null}
          </div>
        </div>
      </div>
    </Layout>
  );
}

const { ee, initEE } = require("../../lib/earthEngine");

/* =========================================
 * 1. ANNUAL MVI ASSETS
 * ========================================= */

const YEAR_CONFIG = {
  2019: {
    assetId: "projects/meta-origin-451614-s3/assets/mvi_candidate_2019",
    threshold: 3.75,
    imageCount: 532,
  },
  2020: {
    assetId: "projects/meta-origin-451614-s3/assets/mvi_candidate_2020",
    threshold: 3.75,
    imageCount: 503,
  },
  2021: {
    assetId: "projects/meta-origin-451614-s3/assets/mvi_candidate_2021",
    threshold: 3.75,
    imageCount: 234,
  },
  2022: {
    assetId: "projects/meta-origin-451614-s3/assets/mvi_candidate_2022",
    threshold: 3.75,
    imageCount: 179,
  },
  2023: {
    assetId: "projects/meta-origin-451614-s3/assets/mvi_candidate_2023",
    threshold: 3.75,
    imageCount: null,
  },
  2024: {
    assetId: "projects/meta-origin-451614-s3/assets/mvi_candidate_2024",
    threshold: 3.75,
    imageCount: 415,
  },
  2025: {
    assetId: "projects/meta-origin-451614-s3/assets/mvi_candidate_2025",
    threshold: 3.75,
    imageCount: 223,
  },
};

/* =========================================
 * 2. GMW REFERENCE ASSETS
 * ========================================= */

const REFERENCE_CONFIG = {
  gmw: {
    2019: {
      assetId:
        "projects/meta-origin-451614-s3/assets/gmw_reference_2019_outline",
      year: 2019,
      name: "GMW",
      fullName: "Global Mangrove Watch v4.1.12",
    },
    2020: {
      assetId:
        "projects/meta-origin-451614-s3/assets/gmw_reference_2020_outline",
      year: 2020,
      name: "GMW",
      fullName: "Global Mangrove Watch v4.1.12",
    },
    2021: {
      assetId:
        "projects/meta-origin-451614-s3/assets/gmw_reference_2021_outline",
      year: 2021,
      name: "GMW",
      fullName: "Global Mangrove Watch v4.1.12",
    },
    2022: {
      assetId:
        "projects/meta-origin-451614-s3/assets/gmw_reference_2022_outline",
      year: 2022,
      name: "GMW",
      fullName: "Global Mangrove Watch v4.1.12",
    },
    2023: {
      assetId:
        "projects/meta-origin-451614-s3/assets/gmw_reference_2023_outline",
      year: 2023,
      name: "GMW",
      fullName: "Global Mangrove Watch v4.1.12",
    },
    2024: {
      assetId:
        "projects/meta-origin-451614-s3/assets/gmw_reference_2024_outline",
      year: 2024,
      name: "GMW",
      fullName: "Global Mangrove Watch v4.1.12",
    },
    2025: {
      assetId:
        "projects/meta-origin-451614-s3/assets/gmw_reference_2025_outline",
      year: 2025,
      name: "GMW",
      fullName: "Global Mangrove Watch v4.1.12",
    },
  },
};

/* =========================================
 * 3. MAP CACHE
 * ========================================= */

const CACHE_TTL_MS = 2 * 60 * 60 * 1000;

const mapCache = globalThis.__mangroveLensCombinedMapCache ?? new Map();

globalThis.__mangroveLensCombinedMapCache = mapCache;

const pendingRequests = globalThis.__mangroveLensCombinedPending ?? new Map();

globalThis.__mangroveLensCombinedPending = pendingRequests;

/* =========================================
 * 4. EARTH ENGINE HELPERS
 * ========================================= */

const getMapAsync = (image, visParams = {}) =>
  new Promise((resolve, reject) => {
    image.getMap(visParams, (map, error) => {
      if (error) {
        reject(new Error(String(error)));
        return;
      }

      if (!map?.urlFormat) {
        reject(new Error("Earth Engine did not return a map URL."));
        return;
      }

      resolve(map);
    });
  });

const evaluateEE = (object) =>
  new Promise((resolve, reject) => {
    object.evaluate((value, error) => {
      if (error) {
        reject(new Error(String(error)));
      } else {
        resolve(value);
      }
    });
  });

/* =========================================
 * 5. RESOLVE SELECTED FOCUS AREA
 *
 * Empty municipality = All of Palawan
 * Selected municipality = ADM3 boundary
 * ========================================= */

const resolveFocusArea = async (municipalityCode) => {
  // Preserve the existing province-wide map.
  if (!municipalityCode) {
    return {
      geometry: null,
      metadata: {
        municipalityCode: null,
        name: "All of Palawan",
        bounds: null,
      },
    };
  }

  // Existing SARAI municipality boundaries.
  const features = ee
    .FeatureCollection("projects/decoded-academy-219803/assets/ph_admin3")
    .filter(ee.Filter.eq("ADM1_PCODE", "PH17"))
    .filter(ee.Filter.eq("ADM2_PCODE", "PH17053"))
    .filter(ee.Filter.eq("ADM3_PCODE", municipalityCode));

  // Check that the municipality exists.
  const info = await evaluateEE(
    ee.Dictionary({
      count: features.size(),
      names: features.aggregate_array("ADM3_EN"),
    }),
  );

  if (!info.count) {
    const error = new Error(
      "No matching municipality boundary found in Palawan.",
    );

    error.statusCode = 404;

    throw error;
  }

  // Retrieve municipality geometry.
  const geometry = features.geometry(1);

  // Retrieve the municipality boundary for display.
  const boundaryGeoJson = await evaluateEE(geometry);

  // Calculate geographic bounds for Leaflet.
  const box = await evaluateEE(geometry.bounds(1, ee.Projection("EPSG:4326")));

  const ring = box?.coordinates?.[0];

  if (!Array.isArray(ring) || ring.length < 4) {
    throw new Error("Unable to calculate municipality bounds.");
  }

  const lons = ring.map((point) => point[0]);

  const lats = ring.map((point) => point[1]);

  const bounds = {
    south: Math.min(...lats),
    west: Math.min(...lons),
    north: Math.max(...lats),
    east: Math.max(...lons),
  };

  if (
    !Object.values(bounds).every(Number.isFinite) ||
    bounds.south >= bounds.north ||
    bounds.west >= bounds.east
  ) {
    throw new Error("Invalid municipality bounds returned by Earth Engine.");
  }

  return {
    geometry,

    metadata: {
      municipalityCode,

      name: info.names?.[0] || municipalityCode,

      bounds,

      boundaryGeoJson,
    },
  };
};

/* =========================================
 * 6. GENERATE MVI AND GMW MAP
 * ========================================= */

const createMapResult = async (
  year,
  yearConfig,
  referenceSource,
  municipalityCode,
) => {
  // Resolve the selected geographic area.
  const focusArea = await resolveFocusArea(municipalityCode);

  /* ---------------------------------------
   * 6.1. Load prepared MVI candidate asset
   * --------------------------------------- */

  const mviMask = ee.Image(yearConfig.assetId).eq(1).selfMask();

  /* ---------------------------------------
   * Calculate MVI candidate extent in hectares
   * --------------------------------------- */

  const areaGeometry = focusArea.geometry || mviMask.geometry();

  let candidateAreaHa = null;

  try {
    const areaImage = ee.Image.pixelArea()
      .multiply(mviMask.unmask(0))
      .rename("candidate_area_m2");

    const areaResult = await evaluateEE(
      areaImage.reduceRegion({
        reducer: ee.Reducer.sum(),
        geometry: areaGeometry,
        crs: mviMask.projection(),
        scale: 20,
        maxPixels: 1e9,
        tileScale: 4,
        bestEffort: false,
      }),
    );

    const areaM2 = areaResult?.candidate_area_m2;

    if (Number.isFinite(areaM2)) {
      candidateAreaHa = areaM2 / 10000;
    }
  } catch (error) {
    console.error("MVI candidate area calculation failed:", error);
  }

  /* ---------------------------------------
   * 6.2. Green MVI visualization
   * --------------------------------------- */

  const mviVisual = mviMask.visualize({
    min: 1,
    max: 1,
    palette: ["00E676"],
    opacity: 0.78,
  });

  let finalVisual = mviVisual;

  let referenceMetadata = null;

  /* ---------------------------------------
   * 6.3. Optional GMW reference outline
   * --------------------------------------- */

  if (referenceSource && referenceSource !== "none") {
    const referenceConfig = REFERENCE_CONFIG[referenceSource]?.[year];

    if (!referenceConfig) {
      throw new Error(`Unsupported reference source: ${referenceSource}`);
    }

    const referenceMask = ee.Image(referenceConfig.assetId).eq(1).selfMask();

    const referenceVisual = referenceMask.visualize({
      min: 1,
      max: 1,
      palette: ["FF00FF"],
      opacity: 1,
    });

    // Green MVI at the bottom.
    // Magenta GMW outline on top.
    finalVisual = mviVisual.blend(referenceVisual);

    referenceMetadata = {
      included: true,

      source: referenceConfig.name,

      fullName: referenceConfig.fullName,

      year: referenceConfig.year,

      assetId: referenceConfig.assetId,

      role: "Visual comparison only",

      usedAsClassificationMask: false,

      isFieldGroundTruth: false,

      color: "#FF00FF",
    };
  }

  /* ---------------------------------------
   * 6.4. Clip to selected municipality
   *
   * Only clips the final visualization.
   * Does not change the original assets.
   * --------------------------------------- */

  if (focusArea.geometry) {
    finalVisual = finalVisual.clip(focusArea.geometry);
  }

  /* ---------------------------------------
   * 6.5. Generate Earth Engine map URL
   * --------------------------------------- */

  const map = await getMapAsync(finalVisual, {});

  /* ---------------------------------------
   * 6.6. Return map and metadata
   * --------------------------------------- */

  return {
    success: true,

    mapUrl: map.urlFormat,

    metadata: {
      product: "Annual MVI-derived mangrove candidate extent",

      classificationStatus:
        "Precomputed provisional annual MVI-derived mangrove candidate extent",

      year,

      focusArea: focusArea.metadata,

      candidateAreaHa: candidateAreaHa,

      threshold: yearConfig.threshold,

      effectiveMviRange: {
        minimum: yearConfig.threshold,
        maximum: 20,
      },

      formula: "|B8 - B3| / |B11 - B3|",

      candidateRule: `MVI ${yearConfig.threshold}–20, connected patch >= 5 pixels, and distance to mapped water <= 1000 meters`,

      dataset: "COPERNICUS/S2_SR_HARMONIZED",

      imageCount: yearConfig.imageCount,

      composite: "Annual median reflectance",

      analysisGrid: {
        crs: "EPSG:32650",
        scaleMeters: 20,
      },

      assetId: yearConfig.assetId,

      processingMode: "Precomputed Earth Engine image assets",

      dynamicSentinelProcessing: false,

      reference: referenceMetadata,

      displayMode: referenceMetadata
        ? "MVI + reference combined into one Earth Engine tile layer"
        : "MVI only",

      colors: {
        candidateExtent: "#00E676",
        referenceOutline: "#FF00FF",
      },

      fieldValidated: false,
    },
  };
};

/* =========================================
 * 7. API HANDLER
 * ========================================= */

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);

    return res.status(405).json({
      success: false,
      error: "Only GET requests are allowed.",
    });
  }

  try {
    /* -------------------------------------
     * 7.1. Read request parameters
     * ------------------------------------- */

    const year = Number(req.query.year);

    const referenceSource = String(req.query.reference || "none").toLowerCase();

    const municipalityCode = req.query.municipality ?? "";

    /* -------------------------------------
     * 7.2. Validate municipality
     * ------------------------------------- */

    if (
      typeof municipalityCode !== "string" ||
      (municipalityCode !== "" && !/^PH17053\d{2}$/.test(municipalityCode))
    ) {
      return res.status(400).json({
        success: false,

        error: "A valid Palawan municipality code is required.",
      });
    }

    /* -------------------------------------
     * 7.3. Validate year
     * ------------------------------------- */

    if (!Number.isInteger(year)) {
      return res.status(400).json({
        success: false,
        error: "A valid year is required.",
      });
    }

    const yearConfig = YEAR_CONFIG[year];

    if (!yearConfig) {
      return res.status(404).json({
        success: false,

        error: `No precomputed MVI asset is available for ${year}.`,
      });
    }

    /* -------------------------------------
     * 7.4. Validate reference source
     * ------------------------------------- */

    if (
      referenceSource !== "none" &&
      !REFERENCE_CONFIG[referenceSource]?.[year]
    ) {
      return res.status(404).json({
        success: false,

        error: `No ${referenceSource.toUpperCase()} reference is available for ${year}.`,
      });
    }

    /* -------------------------------------
     * 7.5. Municipality-aware cache
     *
     * Different years, references, and
     * municipalities use separate entries.
     * ------------------------------------- */

    const cacheKey = `mvi:${year}:reference:${referenceSource}:municipality:${municipalityCode || "all"}:v4`;
    const now = Date.now();

    const cached = mapCache.get(cacheKey);

    if (cached && cached.expiresAt > now) {
      console.log(`Combined map cache HIT: ${cacheKey}`);

      res.setHeader("X-MangroveLens-Cache", "HIT");

      return res.status(200).json(cached.result);
    }

    console.log(`Combined map cache MISS: ${cacheKey}`);

    /* -------------------------------------
     * 7.6. Initialize Earth Engine
     * ------------------------------------- */

    await initEE();

    /* -------------------------------------
     * 7.7. Prevent duplicate map requests
     * ------------------------------------- */

    let requestPromise = pendingRequests.get(cacheKey);

    if (!requestPromise) {
      requestPromise = createMapResult(
        year,
        yearConfig,
        referenceSource,
        municipalityCode,
      );

      pendingRequests.set(cacheKey, requestPromise);
    }

    let result;

    try {
      result = await requestPromise;
    } finally {
      pendingRequests.delete(cacheKey);
    }

    /* -------------------------------------
     * 7.8. Save map in cache
     * ------------------------------------- */

    mapCache.set(cacheKey, {
      result,

      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    res.setHeader("X-MangroveLens-Cache", "MISS");

    return res.status(200).json(result);
  } catch (error) {
    console.error("Combined MVI map API error:", error);

    return res.status(error.statusCode === 404 ? 404 : 500).json({
      success: false,

      error: error.message || "Unable to load the annual mangrove map.",
    });
  }
}

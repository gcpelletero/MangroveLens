const { ee, initEE } = require("../../lib/earthEngine");
const {
  getPrecomputedChangeStats,
} = require("../../lib/precomputedChangeStats");
const ASSET_ROOT = "projects/meta-origin-451614-s3/assets";

const ANALYSIS_CRS = "EPSG:32650";
const ANALYSIS_SCALE_METERS = 20;

// Load the annual MVI candidate asset already
// prepared using the documented 3.75 threshold.

const loadAnnualCandidate = (year, geometry) => {
  return ee
    .Image(`${ASSET_ROOT}/mvi_candidate_${year}`)
    .eq(1)
    .unmask(0)
    .clip(geometry);
};

const getMapAsync = (image) =>
  new Promise((resolve, reject) => {
    image.getMap({}, (map, error) => {
      if (error) {
        reject(new Error(String(error)));
        return;
      }

      if (!map?.urlFormat) {
        reject(new Error("No map URL returned."));
        return;
      }

      resolve(map.urlFormat);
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

const resolveFocusArea = async (municipalityCode) => {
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

  const features = ee
    .FeatureCollection("projects/decoded-academy-219803/assets/ph_admin3")
    .filter(ee.Filter.eq("ADM1_PCODE", "PH17"))
    .filter(ee.Filter.eq("ADM2_PCODE", "PH17053"))
    .filter(ee.Filter.eq("ADM3_PCODE", municipalityCode));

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

  const geometry = features.geometry(1);

  const boundaryGeoJson = await evaluateEE(geometry);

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

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Only GET requests are allowed.",
    });
  }

  const historicalYear = Number(req.query.historicalYear);

  const currentYear = Number(req.query.currentYear);

  const municipalityCode = req.query.municipality ?? "";

  if (
    typeof municipalityCode !== "string" ||
    (municipalityCode !== "" && !/^PH17053\d{2}$/.test(municipalityCode))
  ) {
    return res.status(400).json({
      success: false,
      error: "A valid Palawan municipality code is required.",
    });
  }

  if (
    !Number.isInteger(historicalYear) ||
    !Number.isInteger(currentYear) ||
    historicalYear < 2019 ||
    currentYear > 2025 ||
    currentYear <= historicalYear
  ) {
    return res.status(400).json({
      success: false,
      error:
        "Select two different years from 2019–2025, in chronological order.",
    });
  }

  try {
    await initEE();

    const palawan = ee
      .FeatureCollection("FAO/GAUL/2015/level2")
      .filter(ee.Filter.eq("ADM0_NAME", "Philippines"))
      .filter(ee.Filter.eq("ADM2_NAME", "Palawan"));

    const geometry = palawan.geometry();

    const focusArea = await resolveFocusArea(municipalityCode);

    // Load candidate maps for the selected years.
    const historical = loadAnnualCandidate(historicalYear, geometry);

    const current = loadAnnualCandidate(currentYear, geometry);

    // Load MVI validity masks for the selected years.
    const historicalValid = ee
      .Image(`${ASSET_ROOT}/mvi_valid_${historicalYear}`)
      .select("valid_mvi")
      .eq(1)
      .unmask(0)
      .clip(geometry);

    const currentValid = ee
      .Image(`${ASSET_ROOT}/mvi_valid_${currentYear}`)
      .select("valid_mvi")
      .eq(1)
      .unmask(0)
      .clip(geometry);

    // Only compare pixels with usable MVI
    // in BOTH selected years.
    const bothYearsValid = historicalValid.and(currentValid);

    // Candidate in both years.
    const persistent = historical
      .and(current)
      .updateMask(bothYearsValid)
      .selfMask();

    // Candidate in historical year only.
    const loss = historical
      .and(current.not())
      .updateMask(bothYearsValid)
      .selfMask();

    // Candidate in current year only.
    const gain = historical
      .not()
      .and(current)
      .updateMask(bothYearsValid)
      .selfMask();

    let changeMap = persistent
      .visualize({ palette: ["00C853"] })
      .blend(loss.visualize({ palette: ["FF1744"] }))
      .blend(gain.visualize({ palette: ["2979FF"] }))
      .clip(geometry);

    // Restrict the change map to the selected municipality.
    if (focusArea.geometry) {
      changeMap = changeMap.clip(focusArea.geometry);
    }

    const mapStartTime = Date.now();

    const mapUrl = await getMapAsync(changeMap);

    console.log(
      "Change map generation time:",
      (Date.now() - mapStartTime) / 1000,
      "seconds",
    );

    // Retrieve precomputed statistics for All of Palawan.
    const precomputedStats = !municipalityCode
      ? getPrecomputedChangeStats(historicalYear, currentYear)
      : null;

    let areaStatistics = precomputedStats;

    const statisticsSource = precomputedStats ? "precomputed" : "dynamic";

    // Use stored statistics when available.
    if (precomputedStats) {
      console.log(
        "Using precomputed change statistics:",
        `${historicalYear}-${currentYear}`,
      );
    }

    // Calculate statistics dynamically for municipalities
    // or when precomputed statistics are unavailable.
    if (!areaStatistics) {
      const statsStartTime = Date.now();

      const analysisGeometry = focusArea.geometry || geometry;

      const pixelAreaHa = ee.Image.pixelArea().divide(10000);

      const areaImage = pixelAreaHa
        .multiply(persistent.unmask(0))
        .rename("persistentAreaHa")
        .addBands(pixelAreaHa.multiply(gain.unmask(0)).rename("gainAreaHa"))
        .addBands(pixelAreaHa.multiply(loss.unmask(0)).rename("lossAreaHa"))
        .addBands(pixelAreaHa.rename("validComparisonAreaHa"))
        .updateMask(bothYearsValid);

      const areaResults = await evaluateEE(
        areaImage.reduceRegion({
          reducer: ee.Reducer.sum(),
          geometry: analysisGeometry,
          crs: ANALYSIS_CRS,
          scale: ANALYSIS_SCALE_METERS,
          maxPixels: 1e13,
          tileScale: 4,
          bestEffort: false,
        }),
      );

      const hasValidComparison =
        Number.isFinite(areaResults?.validComparisonAreaHa) &&
        areaResults.validComparisonAreaHa > 0;

      const persistentAreaHa = hasValidComparison
        ? (areaResults.persistentAreaHa ?? null)
        : null;

      const gainAreaHa = hasValidComparison
        ? (areaResults.gainAreaHa ?? null)
        : null;

      const lossAreaHa = hasValidComparison
        ? (areaResults.lossAreaHa ?? null)
        : null;

      const netChangeHa =
        Number.isFinite(gainAreaHa) && Number.isFinite(lossAreaHa)
          ? gainAreaHa - lossAreaHa
          : null;

      areaStatistics = {
        persistentAreaHa,
        gainAreaHa,
        lossAreaHa,
        netChangeHa,
        validComparisonAreaHa: areaResults?.validComparisonAreaHa ?? null,
        hasValidComparison,
      };

      console.log(
        "Dynamic change statistics computation time:",
        (Date.now() - statsStartTime) / 1000,
        "seconds",
      );
    }

    return res.status(200).json({
      success: true,
      mapUrl,
      metadata: {
        product: "MVI-derived candidate extent change",
        historicalYear,
        currentYear,
        focusArea: focusArea.metadata,
        comparisonPeriod: `${historicalYear}-${currentYear}`,
        processingMode: "Precomputed annual MVI assets",
        formula: "|B8 - B3| / |B11 - B3|",
        documentedThreshold: 3.75,
        analysisGrid: {
          crs: ANALYSIS_CRS,
          scaleMeters: ANALYSIS_SCALE_METERS,
        },
        changeClasses: {
          persistent: "Candidate in both years",
          loss: "Candidate in historical year only",
          gain: "Candidate in current year only",
        },
        colors: {
          persistentCandidate: "#00C853",
          candidateLoss: "#FF1744",
          candidateGain: "#2979FF",
        },
        areaStatisticsIncluded: true,
        statisticsSource,
        areaStatistics,
        fieldValidated: false,
        limitation:
          "Changes are provisional and may include classification variability or missing observations.",
      },
    });
  } catch (error) {
    console.error("Mangrove change API error:", error);

    return res.status(error.statusCode === 404 ? 404 : 500).json({
      success: false,
      error: error.message || "Unable to generate the change map.",
    });
  }
}

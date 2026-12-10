const { ee, initEE } = require("../../lib/earthEngine");

const ASSET_ID =
  "projects/meta-origin-451614-s3/assets/" + "gmw_v4112_palawan_1985_2025_v2";

// GMW v4.1.12:
// b35 = 2019, ... b41 = 2025.
const loadGmwYear = (year) => {
  const bandNumber = year - 1984;

  return ee
    .Image(ASSET_ID)
    .select("b" + bandNumber)
    .eq(1)
    .unmask(0, false);
};

const getMapAsync = (image) =>
  new Promise((resolve, reject) => {
    image.getMap({}, (map, error) => {
      if (error) {
        reject(new Error(String(error)));
        return;
      }

      if (!map?.urlFormat) {
        reject(new Error("No GMW map URL returned."));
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
    historicalYear > 2025 ||
    currentYear < 2019 ||
    currentYear > 2025 ||
    historicalYear >= currentYear
  ) {
    return res.status(400).json({
      success: false,
      error: "Select years from 2019–2025 in chronological order.",
    });
  }

  try {
    await initEE();

    const palawan = ee
      .FeatureCollection("FAO/GAUL/2015/level2")
      .filter(ee.Filter.eq("ADM0_NAME", "Philippines"))
      .filter(ee.Filter.eq("ADM2_NAME", "Palawan"));

    const geometry = palawan.geometry();

    let focusGeometry = null;

    let focusArea = {
      municipalityCode: null,
      name: "All of Palawan",
    };

    if (municipalityCode) {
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
        return res.status(404).json({
          success: false,
          error: "No matching municipality boundary found.",
        });
      }

      focusGeometry = features.geometry(1);

      focusArea = {
        municipalityCode,
        name: info.names?.[0] || municipalityCode,
      };
    }

    const historical = loadGmwYear(historicalYear);

    const current = loadGmwYear(currentYear);

    // GMW newly mapped in current year
    const gain = historical.not().and(current).selfMask().clip(geometry);

    // GMW no longer mapped in current year
    const loss = historical.and(current.not()).selfMask().clip(geometry);

    // Different colors from the MVI map.
    // Masked background remains transparent.
    const gainVisual = gain.visualize({
      palette: ["A855F7"],
    });

    const lossVisual = loss.visualize({
      palette: ["FFB000"],
    });

    const changeOverlay = lossVisual.blend(gainVisual);

    // Full GMW change map: same colors as the GEE script
    const persistent = historical.and(current).selfMask().clip(geometry);

    const fullGmwMap = persistent
      .visualize({ palette: ["00C853"] })
      .blend(loss.visualize({ palette: ["FF1744"] }))
      .blend(gain.visualize({ palette: ["2979FF"] }));

    // Keep the existing overlay as the default.
    // Use ?view=full for the complete GMW map.
    const fullView = req.query.view === "full";

    let selectedMap = fullView ? fullGmwMap : changeOverlay;

    // Restrict the selected GMW map to the municipality.
    if (focusGeometry) {
      selectedMap = selectedMap.clip(focusGeometry);
    }

    const mapUrl = await getMapAsync(selectedMap);

    return res.status(200).json({
      success: true,
      mapUrl,
      metadata: {
        product: "GMW mapped change overlay",
        source: "Global Mangrove Watch v4.1.12",
        historicalYear,
        currentYear,
        focusArea,
        comparisonPeriod: `${historicalYear}-${currentYear}`,
        colors: {
          newlyMapped: "#A855F7",
          noLongerMapped: "#FFB000",
        },
        role: "Independent reference comparison",
        fieldValidated: false,
        limitation:
          "Masked GMW background is treated as not mapped. Changes do not establish actual ecological gain or loss.",
      },
    });
  } catch (error) {
    console.error("GMW change API error:", error);

    return res.status(500).json({
      success: false,
      error: error.message || "Unable to generate GMW change overlay.",
    });
  }
}

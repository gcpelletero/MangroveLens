const { ee, initEE } = require("../../lib/earthEngine");

const ASSET_ROOT = "projects/meta-origin-451614-s3/assets";

const getMapAsync = (image) =>
  new Promise((resolve, reject) => {
    image.getMap(
      {
        min: 0,
        max: 1,
        palette: ["#FFD700"],
      },
      (map, error) => {
        if (error) {
          reject(new Error(String(error)));
          return;
        }

        if (!map || !map.urlFormat) {
          reject(new Error("Earth Engine did not return a map tile URL."));
          return;
        }

        resolve(map);
      },
    );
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
    res.setHeader("Allow", ["GET"]);

    return res.status(405).json({
      success: false,
      error: "Only GET requests are allowed.",
    });
  }

  // Get the observation period selected by the user.
  // Default to 2019–2025 for existing requests.
  const startYear = Number(req.query.startYear ?? 2019);
  const endYear = Number(req.query.endYear ?? 2025);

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
  // Validate the selected years.
  if (
    !Number.isInteger(startYear) ||
    !Number.isInteger(endYear) ||
    startYear < 2019 ||
    endYear > 2025 ||
    startYear > endYear
  ) {
    return res.status(400).json({
      success: false,
      error: "Please select a valid period from 2019 to 2025.",
    });
  }

  try {
    await initEE();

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

    // Load the candidate mask for the selected Start Year.
    let persistent = ee
      .Image(`${ASSET_ROOT}/mvi_candidate_${startYear}`)
      .select(0)
      .unmask(0)
      .gt(0);

    // Keep locations classified as candidates
    // in EVERY year of the selected period.
    for (let year = startYear + 1; year <= endYear; year++) {
      const annualCandidate = ee
        .Image(`${ASSET_ROOT}/mvi_candidate_${year}`)
        .select(0)
        .unmask(0)
        .gt(0);

      persistent = persistent.and(annualCandidate);
    }

    // Create a boundary around persistent locations.
    // This avoids covering the underlying NDVI colors.
    const interior = persistent.focal_min({
      radius: 1,
      units: "pixels",
    });

    let outline = persistent.and(interior.not()).selfMask();

    // Restrict the outline to the selected municipality.
    if (focusGeometry) {
      outline = outline.clip(focusGeometry);
    }

    // Generate the outline tile URL.
    const map = await getMapAsync(outline);

    return res.status(200).json({
      success: true,
      mapUrl: map.urlFormat,

      metadata: {
        layer: "Persistent MVI candidate outline",
        period: `${startYear}–${endYear}`,
        startYear,
        endYear,
        area: municipalityCode ? focusArea.name : "Palawan",

        focusArea,

        color: "#FFD700",
        interpretation: `Locations classified as mangrove candidates in every year from ${startYear} to ${endYear}. This does not independently confirm mangrove presence or ecological stability.`,
      },
    });
  } catch (error) {
    console.error("Persistent MVI overlay error:", error);

    return res.status(500).json({
      success: false,
      error: error.message || "Unable to load the persistent MVI overlay.",
    });
  }
}

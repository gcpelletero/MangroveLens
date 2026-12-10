
const { ee, initEE } = require('../../lib/earthEngine');

const NDVI_PALETTE = [
  '#FFFFFF',
  '#f7fcf5',
  '#e5f5e0',
  '#c7e9c0',
  '#a1d99b',
  '#74c476',
  '#41ab5d',
  '#238b45',
  '#006d2c',
  '#00441b'
];

const ASSET_ROOT =
  'projects/meta-origin-451614-s3/assets';

/* ========================================
 * EARTH ENGINE HELPERS
 * ======================================== */

const getMapAsync = (image, visParams) =>
  new Promise((resolve, reject) => {
    image.getMap(visParams, (map, error) => {
      if (error) {
        reject(new Error(String(error)));
        return;
      }

      if (!map || !map.urlFormat) {
        reject(
          new Error(
            'Earth Engine did not return a map tile URL.'
          )
        );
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

/* ========================================
 * RESOLVE SELECTED FOCUS AREA
 * ======================================== */

const resolveFocusArea = async (municipalityCode) => {
  if (!municipalityCode) {
    return {
      geometry: null,
      metadata: {
        municipalityCode: null,
        name: 'All of Palawan',
        bounds: null
      }
    };
  }

  const features = ee
    .FeatureCollection(
      'projects/decoded-academy-219803/assets/ph_admin3'
    )
    .filter(
      ee.Filter.eq('ADM1_PCODE', 'PH17')
    )
    .filter(
      ee.Filter.eq('ADM2_PCODE', 'PH17053')
    )
    .filter(
      ee.Filter.eq('ADM3_PCODE', municipalityCode)
    );

  const info = await evaluateEE(
    ee.Dictionary({
      count: features.size(),
      names: features.aggregate_array('ADM3_EN')
    })
  );

  if (!info.count) {
    const error = new Error(
      'No matching municipality boundary found in Palawan.'
    );

    error.statusCode = 404;
    throw error;
  }

  const geometry = features.geometry(1);

  const boundaryGeoJson = await evaluateEE(geometry);

  const box = await evaluateEE(
    geometry.bounds(
      1,
      ee.Projection('EPSG:4326')
    )
  );

  const ring = box?.coordinates?.[0];

  if (!Array.isArray(ring) || ring.length < 4) {
    throw new Error(
      'Unable to calculate municipality bounds.'
    );
  }

  const lons = ring.map(point => point[0]);
  const lats = ring.map(point => point[1]);

  const bounds = {
    south: Math.min(...lats),
    west: Math.min(...lons),
    north: Math.max(...lats),
    east: Math.max(...lons)
  };

  if (
    !Object.values(bounds).every(Number.isFinite) ||
    bounds.south >= bounds.north ||
    bounds.west >= bounds.east
  ) {
    throw new Error(
      'Invalid municipality bounds returned by Earth Engine.'
    );
  }

  return {
    geometry,
    metadata: {
      municipalityCode,
      name: info.names?.[0] || municipalityCode,
      bounds,
      boundaryGeoJson
    }
  };
};

/* ========================================
 * NDVI API HANDLER
 * ======================================== */

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);

    return res.status(405).json({
      success: false,
      error: 'Only GET requests are allowed.'
    });
  }

  const yearParam = req.query.year;

  const municipalityCode =
    req.query.municipality ?? '';

  /* Validate selected municipality */

  if (
    typeof municipalityCode !== 'string' ||
    (
      municipalityCode !== '' &&
      !/^PH17053\d{2}$/.test(municipalityCode)
    )
  ) {
    return res.status(400).json({
      success: false,
      error: 'A valid Palawan municipality code is required.'
    });
  }

  /* Validate selected year */

  if (
    typeof yearParam !== 'string' ||
    !/^\d{4}$/.test(yearParam)
  ) {
    return res.status(400).json({
      success: false,
      error: 'A valid year is required.'
    });
  }

  const year = Number(yearParam);

  if (year < 2019 || year > 2025) {
    return res.status(400).json({
      success: false,
      error: 'Year must be between 2019 and 2025.'
    });
  }

  try {
    await initEE();

    /*
     * Step 1: Resolve selected focus area.
     */

    const focusArea = await resolveFocusArea(
      municipalityCode
    );

    /*
     * Step 2: Load existing annual NDVI asset.
     */

    const assetId =
      `${ASSET_ROOT}/ndvi_mangrove_candidate_${year}`;

    let mangroveNdvi = ee.Image(assetId)
      .select('NDVI');

    /*
     * Step 3: Clip NDVI to selected municipality.
     *
     * If no municipality is selected,
     * preserve the original Palawan-wide layer.
     */

    if (focusArea.geometry) {
      mangroveNdvi = mangroveNdvi.clip(
        focusArea.geometry
      );
    }

    /*
     * Step 4: Apply existing visualization.
     */

    const visParams = {
      min: 0,
      max: 0.9,
      palette: NDVI_PALETTE
    };

    /*
     * Step 5: Generate map tile URL.
     */

    const map = await getMapAsync(
      mangroveNdvi,
      visParams
    );

    /*
     * Step 6: Return map and focus area metadata.
     */

    return res.status(200).json({
      success: true,
      mapUrl: map.urlFormat,
      metadata: {
        year,
        startDate: `${year}-01-01`,
        endDate: `${year + 1}-01-01`,
        area: municipalityCode
          ? focusArea.metadata.name
          : 'Palawan',

        focusArea: focusArea.metadata,

        dataset: 'COPERNICUS/S2_SR_HARMONIZED',
        composite: 'Annual median of per-image NDVI',
        mask: `mvi_candidate_${year}`,
        assetId,
        band: 'NDVI',
        resolutionMeters: 20,
        visualization: visParams,
        interpretation:
          'NDVI represents vegetation greenness within MVI-derived mangrove candidate areas. It does not independently establish mangrove health, degradation, loss, or recovery.'
      }
    });

  } catch (error) {
    console.error('NDVI API error:', error);

    return res.status(
      error.statusCode === 404 ? 404 : 500
    ).json({
      success: false,
      error:
        error.message ||
        'Unable to load the NDVI map.'
    });
  }
}

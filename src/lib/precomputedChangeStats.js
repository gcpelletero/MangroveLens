
// MangroveLens: Precomputed MVI candidate change statistics
// Focus area: All of Palawan
// Source: GEE batch CSV exports (2019–2025)
// Boundary: FAO/GAUL/2015/level2
// Analysis grid: EPSG:32650, 20 meters
// Both selected years must have valid MVI observations.
// These are provisional candidate changes, not field-validated
// ecological changes.
// Regenerate these values if the source assets, masks,
// boundary, or methodology change.

const PRECOMPUTED_CHANGE_STATS = {
  "2019-2020": {
    persistentAreaHa: 34202.57655736526,
    gainAreaHa: 2621.2170847337775,
    lossAreaHa: 3600.3813378034547,
    validComparisonAreaHa: 1448621.124108716
  },

  "2019-2021": {
    persistentAreaHa: 35287.67742805603,
    gainAreaHa: 9029.725705288398,
    lossAreaHa: 2489.586904262051,
    validComparisonAreaHa: 1442489.948966148
  },

  "2019-2022": {
    persistentAreaHa: 25884.512612841143,
    gainAreaHa: 8851.058087454476,
    lossAreaHa: 11385.509802423365,
    validComparisonAreaHa: 1389205.9390212346
  },

  "2019-2023": {
    persistentAreaHa: 31878.797564608944,
    gainAreaHa: 8222.820652274862,
    lossAreaHa: 5916.366791690259,
    validComparisonAreaHa: 1437112.951397751
  },

  "2019-2024": {
    persistentAreaHa: 30350.672688344715,
    gainAreaHa: 4717.696691790457,
    lossAreaHa: 7455.3714735860685,
    validComparisonAreaHa: 1447183.2516810922
  },

  "2019-2025": {
    persistentAreaHa: 32689.742659373263,
    gainAreaHa: 10396.909817120568,
    lossAreaHa: 4866.245041546954,
    validComparisonAreaHa: 1393412.2651730925
  },

  "2020-2021": {
    persistentAreaHa: 34630.54609325908,
    gainAreaHa: 9683.471011761489,
    lossAreaHa: 2162.386198724427,
    validComparisonAreaHa: 1442109.5562337178
  },

  "2020-2022": {
    persistentAreaHa: 25567.050710784766,
    gainAreaHa: 9167.577433029554,
    lossAreaHa: 10722.15610228938,
    validComparisonAreaHa: 1388977.0561736682
  },

  "2020-2023": {
    persistentAreaHa: 31369.59040781356,
    gainAreaHa: 8729.813552037582,
    lossAreaHa: 5442.842801761758,
    validComparisonAreaHa: 1436798.4514194878
  },

  "2020-2024": {
    persistentAreaHa: 30159.355093912774,
    gainAreaHa: 4909.170224736237,
    lossAreaHa: 6663.5859638502625,
    validComparisonAreaHa: 1446813.272886122
  },

  "2020-2025": {
    persistentAreaHa: 32025.277857410645,
    gainAreaHa: 11060.922835528017,
    lossAreaHa: 4538.598387620835,
    validComparisonAreaHa: 1393164.7393092823
  },

  "2021-2022": {
    persistentAreaHa: 29256.887406611182,
    gainAreaHa: 5440.210275335298,
    lossAreaHa: 14315.05523771226,
    validComparisonAreaHa: 1384245.1993297087
  },

  "2021-2023": {
    persistentAreaHa: 35139.55975681379,
    gainAreaHa: 4915.766749783237,
    lossAreaHa: 9159.654656070652,
    validComparisonAreaHa: 1431593.959533608
  },

  "2021-2024": {
    persistentAreaHa: 31982.930327032103,
    gainAreaHa: 3057.1545915612987,
    lossAreaHa: 12332.928543539303,
    validComparisonAreaHa: 1440947.218128255
  },

  "2021-2025": {
    persistentAreaHa: 36282.86087342601,
    gainAreaHa: 6754.7043910393195,
    lossAreaHa: 7721.551248061956,
    validComparisonAreaHa: 1389258.2005159934
  },

  "2022-2023": {
    persistentAreaHa: 30069.26720594965,
    gainAreaHa: 9481.119347566904,
    lossAreaHa: 4658.059361367556,
    validComparisonAreaHa: 1381646.9126754848
  },

  "2022-2024": {
    persistentAreaHa: 26370.76559478366,
    gainAreaHa: 8200.289780707632,
    lossAreaHa: 8365.748577283222,
    validComparisonAreaHa: 1388386.212106197
  },

  "2022-2025": {
    persistentAreaHa: 29451.95715346191,
    gainAreaHa: 12972.499358816205,
    lossAreaHa: 4967.357036664761,
    validComparisonAreaHa: 1345369.986287068
  },

  "2023-2024": {
    persistentAreaHa: 32625.05104642692,
    gainAreaHa: 2440.2719342508767,
    lossAreaHa: 7476.043859821226,
    validComparisonAreaHa: 1436150.951994119
  },

  "2023-2025": {
    persistentAreaHa: 36233.24216224233,
    gainAreaHa: 6843.923971654375,
    lossAreaHa: 3587.565656253664,
    validComparisonAreaHa: 1388984.2675197136
  },

  "2024-2025": {
    persistentAreaHa: 32671.63377558481,
    gainAreaHa: 10415.273744671273,
    lossAreaHa: 2163.2028898726808,
    validComparisonAreaHa: 1392847.4808839948
  }
};


// Retrieve precomputed statistics for the selected years.
function getPrecomputedChangeStats(
  historicalYear,
  currentYear
) {
  const key = `${historicalYear}-${currentYear}`;

  const stats = PRECOMPUTED_CHANGE_STATS[key];

  // Return null if the requested period is unavailable.
  if (!stats) return null;

  const hasValidComparison =
    Number.isFinite(stats.validComparisonAreaHa) &&
    stats.validComparisonAreaHa > 0;

  return {
    persistentAreaHa: hasValidComparison
      ? stats.persistentAreaHa
      : null,

    gainAreaHa: hasValidComparison
      ? stats.gainAreaHa
      : null,

    lossAreaHa: hasValidComparison
      ? stats.lossAreaHa
      : null,

    netChangeHa:
      hasValidComparison &&
      Number.isFinite(stats.gainAreaHa) &&
      Number.isFinite(stats.lossAreaHa)
        ? stats.gainAreaHa - stats.lossAreaHa
        : null,

    validComparisonAreaHa:
      stats.validComparisonAreaHa,

    hasValidComparison
  };
}

module.exports = {
  getPrecomputedChangeStats
};

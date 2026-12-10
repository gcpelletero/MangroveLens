const AnnualNdviGraph = ({
  startYear,
  endYear,
  ndviMeans = [],
  persistentAreaHa = null,
  focusAreaName = "Palawan",
}) => {
  // Use dynamic NDVI statistics returned by Google Earth Engine.
  const data = ndviMeans
    .filter(
      (item) =>
        item.year >= Number(startYear) &&
        item.year <= Number(endYear) &&
        typeof item.meanNdvi === "number" &&
        Number.isFinite(item.meanNdvi),
    )
    .sort((a, b) => a.year - b.year);

  // Wait until the API returns annual records.
  if (ndviMeans.length === 0) return null;

  // Display an explanation when no valid NDVI is available.
  if (data.length === 0) {
    return (
      <div
        style={{
          position: "absolute",

          top: "95px",

          right: "325px",
          width: "420px",
          maxWidth: "calc(100% - 40px)",
          background: "rgba(255, 255, 255, 0.97)",
          borderRadius: "12px",
          padding: "16px",
          boxShadow: "0 6px 24px rgba(0,0,0,0.15)",
          zIndex: 1000,
        }}
      >
        <h4
          style={{
            margin: "0 0 5px",
            color: "#1f2937",
            fontSize: "16px",
          }}
        >
          Persistent Mangrove Candidate NDVI
        </h4>

        <p
          style={{
            fontSize: "12px",
            color: "#6b7280",
          }}
        >
          {focusAreaName} • Persistent candidate areas ({startYear}–{endYear})
        </p>

        <div
          style={{
            background: "#F3F7F4",
            borderRadius: "8px",
            padding: "24px 16px",
            textAlign: "center",
            color: "#173D35",
          }}
        >
          <strong>No valid persistent NDVI data</strong>

          <p
            style={{
              fontSize: "12px",
              lineHeight: "1.6",
            }}
          >
            No valid persistent candidate NDVI observations are available for
            the selected area and period.
          </p>
        </div>

        <p
          style={{
            fontSize: "11px",
            color: "#6b7280",
            lineHeight: "1.5",
          }}
        >
          Unavailable NDVI data does not necessarily indicate the absence of
          mangroves.
        </p>
      </div>
    );
  }

  const left = 48;
  const right = 390;
  const top = 20;
  const bottom = 200;

  const ndviValues = data.map((item) => item.meanNdvi);

  const minValue = Math.min(...ndviValues);
  const maxValue = Math.max(...ndviValues);

  const minNdvi = Math.max(-1, Math.floor((minValue - 0.02) * 50) / 50);

  const maxNdvi = Math.min(1, Math.ceil((maxValue + 0.02) * 50) / 50);

  const getX = (index) =>
    data.length === 1
      ? (left + right) / 2
      : left + (index / (data.length - 1)) * (right - left);

  const getY = (value) =>
    bottom - ((value - minNdvi) / (maxNdvi - minNdvi)) * (bottom - top);

  const linePath = data
    .map(
      (item, index) =>
        `${index === 0 ? "M" : "L"} ${getX(index)} ${getY(item.meanNdvi)}`,
    )
    .join(" ");

  const yTicks = Array.from(
    { length: 5 },
    (_, index) => minNdvi + (index / 4) * (maxNdvi - minNdvi),
  );

  return (
    <div
      style={{
        position: "absolute",

        top: "95px",

        right: "325px",
        width: "420px",
        maxWidth: "calc(100% - 40px)",
        background: "rgba(255, 255, 255, 0.97)",
        borderRadius: "12px",
        padding: "16px",
        boxShadow: "0 6px 24px rgba(0,0,0,0.15)",
        zIndex: 1000,
      }}
    >
      <h4
        style={{
          margin: "0 0 5px",
          color: "#1f2937",
          fontSize: "16px",
        }}
      >
        Persistent Mangrove Candidate NDVI
      </h4>

      <p
        style={{
          margin: "0 0 10px",
          fontSize: "12px",
          color: "#6b7280",
        }}
      >
        {focusAreaName} • Persistent candidate areas ({startYear}–{endYear})
      </p>

      <svg
        viewBox="0 0 420 250"
        width="100%"
        role="img"
        aria-label="Persistent mangrove candidate mean NDVI line graph"
      >
        {yTicks.map((value) => (
          <g key={value}>
            <line
              x1={left}
              x2={right}
              y1={getY(value)}
              y2={getY(value)}
              stroke="#e5e7eb"
              strokeDasharray="4 4"
            />
            <text
              x={left - 8}
              y={getY(value) + 4}
              textAnchor="end"
              fontSize="11"
              fill="#6b7280"
            >
              {value.toFixed(2)}
            </text>
          </g>
        ))}

        <path
          d={linePath}
          fill="none"
          stroke="#16a34a"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {data.map((item, index) => (
          <g key={item.year}>
            <circle
              cx={getX(index)}
              cy={getY(item.meanNdvi)}
              r="5"
              fill="#16a34a"
              stroke="white"
              strokeWidth="2"
            >
              <title>{`${item.year}: ${item.meanNdvi.toFixed(4)}`}</title>
            </circle>

            <text
              x={getX(index)}
              y={bottom + 20}
              textAnchor="middle"
              fontSize="11"
              fill="#4b5563"
            >
              {item.year}
            </text>
          </g>
        ))}
      </svg>

      <p
        style={{
          margin: "0",
          color: "#6b7280",
          fontSize: "11px",
          lineHeight: "1.5",
        }}
      >
        {persistentAreaHa !== null
          ? `Mean NDVI within ${persistentAreaHa.toLocaleString("en-US", {
              maximumFractionDigits: 2,
            })} hectares of MVI-derived candidate areas persistent from ${startYear} to ${endYear}.`
          : `Mean NDVI within MVI-derived candidate areas persistent from ${startYear} to ${endYear}.`}{" "}
        These values describe vegetation greenness, not confirmed mangrove
        degradation or recovery.
      </p>
    </div>
  );
};

export default AnnualNdviGraph;

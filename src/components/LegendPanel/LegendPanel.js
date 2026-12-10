const LegendPanel = ({ selectedLayer, isVisible, onToggle }) => {
  if (selectedLayer !== "ndvi") {
    return null;
  }

  return (
    <>
      {/* Legend toggle button */}
      <button
        type="button"
        onClick={onToggle}
        title={isVisible ? "Hide NDVI legend" : "Show NDVI legend"}
        style={{
          position: "absolute",
          right: "20px",
          bottom: "20px",
          zIndex: 1200,
          display: "flex",
          alignItems: "center",
          gap: "7px",
          padding: "10px 13px",
          background: "rgba(255, 255, 255, 0.96)",
          border: "1px solid #d8dee4",
          borderRadius: "7px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
          color: "#495057",
          fontSize: "13px",
          fontWeight: "600",
          cursor: "pointer",
        }}
      >
        <span>🎨</span>
        {isVisible ? "Hide Legend" : "Show Legend"}
      </button>

      {/* Compact NDVI legend */}
      {isVisible && (
        <div
          style={{
            position: "absolute",
            right: "20px",
            bottom: "75px",
            zIndex: 1190,
            width: "480px",
            maxWidth: "calc(100% - 40px)",
            boxSizing: "border-box",
            padding: "10px 12px",
            background: "rgba(255, 255, 255, 0.97)",
            backdropFilter: "blur(8px)",
            border: "1px solid #d8dee4",
            borderRadius: "12px",
            boxShadow: "0 8px 24px rgba(0,0,0,0.16)",
          }}
        >
          {/* Header */}
          <h4
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              margin: "0 0 4px",
              color: "#24322a",
              fontSize: "14px",
              fontWeight: "700",
            }}
          >
            <span>🌱</span>
            Mangrove NDVI Legend
          </h4>

          <p
            style={{
              margin: "0 0 8px",
              color: "#606b64",
              fontSize: "10px",
              lineHeight: "1.3",
            }}
          >
            NDVI indicates vegetation greenness within each year's MVI-derived
            mangrove candidate areas.
          </p>

          {/* Continuous NDVI scale matching the GEE map palette */}
          <div style={{ marginBottom: "10px" }}>
            <div
              style={{
                width: "100%",
                height: "22px",
                borderRadius: "5px",
                border: "1px solid #d8dee4",
                background:
                  "linear-gradient(to right, #FFFFFF, #f7fcf5, #e5f5e0, #c7e9c0, #a1d99b, #74c476, #41ab5d, #238b45, #006d2c, #00441b)",
              }}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: "5px",
                fontSize: "10px",
                color: "#495057",
              }}
            >
              <span>0.0</span>
              <span>0.3</span>
              <span>0.6</span>
              <span>0.9</span>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: "5px",
                fontSize: "10px",
                color: "#606b64",
              }}
            >
              <span>Lower vegetation greenness</span>
              <span>Higher vegetation greenness</span>
            </div>

            <p
              style={{
                marginTop: "8px",
                fontSize: "10px",
                lineHeight: "1.4",
                color: "#606b64",
              }}
            >
              NDVI represents vegetation greenness, not confirmed mangrove
              health, degradation, or recovery.
            </p>
          </div>

          {/* Transparency explanation */}
          <p
            style={{
              margin: "0 0 7px",
              padding: "5px 7px",
              background: "#f6f8f6",
              borderRadius: "5px",
              color: "#657068",
              fontSize: "9px",
              lineHeight: "1.3",
            }}
          >
            Transparent areas are outside the annual mangrove candidate mask or
            contain no NDVI data.
          </p>

          {/* Data sources */}
          <div
            style={{
              paddingTop: "6px",
              borderTop: "1px solid #e4e9e5",
              color: "#6c757d",
              fontSize: "9px",
              lineHeight: "1.35",
              textAlign: "center",
            }}
          >
            <div>NDVI: Copernicus Sentinel-2 SR Harmonized</div>
            <div>Mask: Same-year MVI-derived mangrove candidate extent</div>
          </div>
        </div>
      )}
    </>
  );
};

export default LegendPanel;

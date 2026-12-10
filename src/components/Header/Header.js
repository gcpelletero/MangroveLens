import { useState } from "react";
import Link from "next/link";
import styles from "./Header.module.scss";

export default function Header({ selectedLayer = "mvi" }) {
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  return (
    <header className={styles.header}>
      <div>
        <div className={styles.eyebrow}>Environmental Intelligence</div>
        <Link href="/" className={styles.title}>
          MangroveLens<span>.</span>
        </Link>
        <div className={styles.subtitle}>
          Coastal change monitoring for Palawan, Philippines
        </div>
      </div>
      <div className={styles.actions}>
        <span className={styles.pilot}>Palawan pilot study</span>
        <button
          type="button"
          className={styles.aboutButton}
          onClick={() => setIsAboutOpen(!isAboutOpen)}
          aria-expanded={isAboutOpen}
        >
          About this view
        </button>
      </div>
      {isAboutOpen && (
        <div
          className={styles.aboutPopup}
          role="dialog"
          aria-label="About this map"
        >
          <button
            type="button"
            aria-label="Close"
            className={styles.close}
            onClick={() => setIsAboutOpen(false)}
          >
            ×
          </button>

          {selectedLayer === "ndvi" ? (
            <>
              <strong style={{ fontSize: "15px" }}>
                Understanding NDVI Trends
              </strong>

              <p>
                This view helps users explore changes in vegetation greenness
                within potential mangrove areas in Palawan from 2019 to 2025.
              </p>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>What is NDVI?</strong>
              <p>
                The Normalized Difference Vegetation Index (NDVI) measures
                vegetation greenness using satellite imagery. Higher values
                generally indicate greener vegetation.
              </p>

              <strong style={{ display: "block", marginTop: "18px" }}>
                What is Annual Mean NDVI?
              </strong>
              <p>
                It is the average NDVI within potential mangrove areas
                identified in a particular year and selected focus area.
              </p>

              <strong style={{ display: "block", marginTop: "18px" }}>
                What are Persistent Candidate Areas?
              </strong>
              <p>
                These are locations consistently identified as potential
                mangroves in every year of the selected observation period.
              </p>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>How to read the NDVI map</strong>

              <div
                style={{
                  marginTop: "12px",
                  marginBottom: "16px",
                  fontSize: "12px",
                }}
              >
                <div
                  style={{
                    height: "12px",
                    borderRadius: "4px",
                    background:
                      "linear-gradient(to right, #f7fcf5, #c7e9c0, #74c476, #238b45, #00441b)",
                  }}
                />

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginTop: "5px",
                    marginBottom: "15px",
                  }}
                >
                  <span>Lower greenness</span>
                  <span>Higher greenness</span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "10px",
                  }}
                >
                  <span
                    style={{
                      width: "12px",
                      minWidth: "12px",
                      height: "3px",
                      background: "#FFD700",
                    }}
                  />
                  Persistent candidate outline (when enabled)
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      width: "12px",
                      minWidth: "12px",
                      height: "2px",
                      background: "#123B35",
                    }}
                  />
                  Selected municipality boundary (when selected)
                </div>
              </div>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>How to read the graph</strong>
              <p>
                The graph shows annual mean NDVI within persistent candidate
                areas that have valid NDVI data in every year of the selected
                observation period. This allows users to compare vegetation
                greenness over the same locations through time.
              </p>

              <div
                style={{
                  background: "#E5EFE9",
                  padding: "12px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  lineHeight: "1.6",
                }}
              >
                <strong>Important to know</strong>
                <p style={{ marginBottom: 0 }}>
                  Changes in NDVI do not necessarily indicate mangrove
                  degradation or recovery. Unavailable NDVI data does not
                  necessarily indicate the absence of mangroves. These
                  satellite-derived observations have not been confirmed through
                  field validation.
                </p>
              </div>
            </>
          ) : selectedLayer === "decline" ? (
            <>
              <strong style={{ fontSize: "15px" }}>
                Understanding Mangrove Candidate Change
              </strong>

              <p>
                This view compares potential mangrove areas identified using
                Sentinel-2 imagery and the Mangrove Vegetation Index (MVI)
                between two selected years in Palawan.
              </p>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>What is MVI Candidate Change?</strong>
              <p>
                MVI identifies areas that may contain mangroves based on
                satellite reflectance. Comparing candidate maps from two years
                helps identify changes in the areas classified as potential
                mangroves.
              </p>

              <strong style={{ display: "block", marginTop: "18px" }}>
                How to read the change map
              </strong>

              <div
                style={{
                  marginTop: "12px",
                  marginBottom: "16px",
                  fontSize: "12px",
                }}
              >
                {[
                  {
                    color: "#00C853",
                    label: "Persistent candidate",
                    description: "Candidate in both selected years.",
                  },
                  {
                    color: "#2979FF",
                    label: "Candidate gain",
                    description: "Candidate in the end year only.",
                  },
                  {
                    color: "#FF1744",
                    label: "Candidate loss",
                    description: "Candidate in the start year only.",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "9px",
                      marginBottom: "13px",
                    }}
                  >
                    <span
                      style={{
                        width: "12px",
                        height: "12px",
                        minWidth: "12px",
                        borderRadius: "3px",
                        background: item.color,
                        marginTop: "3px",
                      }}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <div>{item.description}</div>
                    </span>
                  </div>
                ))}
              </div>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>Understanding the Change Summary</strong>
              <p>
                The summary displays candidate areas in hectares (ha). Net
                candidate change is calculated by subtracting candidate loss
                from candidate gain. Only locations with valid MVI observations
                in both years are included in the comparison.
              </p>

              <div
                style={{
                  background: "#E5EFE9",
                  padding: "12px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  lineHeight: "1.6",
                }}
              >
                <strong>Important to know</strong>
                <p style={{ marginBottom: 0 }}>
                  These are provisional changes in MVI-derived mangrove
                  candidate classification, not confirmed mangrove loss or
                  restoration. Differences may also result from satellite
                  conditions or classification uncertainty. The results have not
                  been confirmed through field validation.
                </p>
              </div>
            </>
          ) : (
            <>
              <strong style={{ fontSize: "15px" }}>
                Understanding the Mangrove Map
              </strong>

              <p>
                MangroveLens helps users explore potential mangrove areas and
                observe changes over time in Palawan using satellite imagery
                from 2019 to 2025.
              </p>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>What is MVI?</strong>
              <p>
                The Mangrove Vegetation Index (MVI) helps identify areas that
                may contain mangroves based on their vegetation and moisture
                characteristics.
              </p>

              <strong
                style={{
                  display: "block",
                  marginTop: "18px",
                }}
              >
                What is GMW?
              </strong>
              <p>
                Global Mangrove Watch (GMW) is an independent dataset that maps
                mangrove distribution. It is used to compare the results
                generated by MangroveLens.
              </p>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>How to read the mangrove extent map</strong>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  marginTop: "12px",
                  marginBottom: "16px",
                  fontSize: "12px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      width: "12px",
                      height: "12px",
                      minWidth: "12px",
                      background: "#00E676",
                      borderRadius: "3px",
                    }}
                  />
                  Potential mangrove areas (MVI)
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      width: "12px",
                      height: "12px",
                      minWidth: "12px",
                      background: "#FF00FF",
                      borderRadius: "3px",
                    }}
                  />
                  GMW reference outline (when enabled)
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      width: "12px",
                      minWidth: "12px",
                      height: "2px",
                      background: "#123B35",
                    }}
                  />
                  Selected municipality boundary (when selected)
                </div>
              </div>

              <div
                style={{
                  background: "#E5EFE9",
                  padding: "12px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  lineHeight: "1.6",
                }}
              >
                <strong>Important to know</strong>
                <p style={{ marginBottom: 0 }}>
                  The results are satellite-derived observations and have not
                  been confirmed through field validation. GMW is a comparison
                  reference, not ground truth. Differences between the datasets
                  do not necessarily indicate actual mangrove loss or
                  classification errors.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  );
}

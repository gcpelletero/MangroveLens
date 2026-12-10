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
                Understanding Mangrove Area Changes
              </strong>

              <p>
                This map compares potential mangrove areas between two selected
                years to identify changes in mapped extent.
              </p>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>How to read the map</strong>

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
                    label: "Mapped in both years",
                    description:
                      "Areas identified as potential mangroves in both selected years.",
                  },
                  {
                    color: "#2979FF",
                    label: "Potential gain",
                    description:
                      "Areas identified as potential mangroves in the end year only.",
                  },
                  {
                    color: "#FF1744",
                    label: "Potential loss",
                    description:
                      "Areas identified as potential mangroves in the start year only.",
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

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "9px",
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
                  Selected municipality boundary
                </div>
              </div>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>Understanding the area summary</strong>

              <p>
                Areas are measured in hectares (ha). Net area change is
                calculated by subtracting potential loss from potential gain.
              </p>

              <strong
                style={{
                  display: "block",
                  marginTop: "14px",
                }}
              >
                How can this information help?
              </strong>

              <p>
                Blue and red areas highlight potential changes that may warrant
                further investigation.
              </p>

              <div
                style={{
                  background: "#E5EFE9",
                  padding: "12px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  lineHeight: "1.6",
                  marginTop: "12px",
                }}
              >
                <strong>Important to know</strong>

                <p style={{ marginBottom: 0 }}>
                  Only areas with usable satellite data in both years are
                  compared. These estimates do not confirm actual mangrove gain
                  or loss and have not been verified through field surveys.
                </p>
              </div>
            </>
          ) : (
            <>
              <strong style={{ fontSize: "15px" }}>
                Understanding the Mangrove Map
              </strong>

              <p>
                This map shows areas identified as potential mangroves in
                Palawan for the selected year.
              </p>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>How are mangrove areas identified?</strong>

              <p>
                MangroveLens uses Sentinel-2 satellite imagery and the Mangrove
                Vegetation Index (MVI) to identify potential mangrove areas.
              </p>

              <hr style={{ border: 0, borderTop: "1px solid #dce8df" }} />

              <strong>How to read the map</strong>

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
                  Potential mangrove areas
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
                  Selected municipality boundary
                </div>
              </div>

              <p>
                The area summary shows the total mapped potential mangrove area
                in hectares (ha).
              </p>

              <div
                style={{
                  background: "#E5EFE9",
                  padding: "12px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  lineHeight: "1.6",
                  marginTop: "12px",
                }}
              >
                <strong>Important to know</strong>

                <p style={{ marginBottom: 0 }}>
                  These satellite-based estimates have not been confirmed
                  through field surveys. Areas without green markings may be
                  non-candidate areas or locations with unavailable data.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  );
}

const fs = require("fs");
const path = require("path");
const ee = require("@google/earthengine");

let initializationPromise = null;

const loadPrivateKey = () => {
  // Use the secure environment variable when deployed on Vercel.
  const keyFromEnvironment = process.env.GEE_SERVICE_ACCOUNT_JSON;

  if (keyFromEnvironment) {
    try {
      return JSON.parse(keyFromEnvironment);
    } catch (error) {
      throw new Error("GEE_SERVICE_ACCOUNT_JSON contains invalid JSON");
    }
  }

  // Use the local key file when developing on your computer.
  const keyPath = path.join(process.cwd(), "secrets", "gee-key.json");

  if (!fs.existsSync(keyPath)) {
    throw new Error("Earth Engine credentials were not found.");
  }

  const keyContents = fs.readFileSync(keyPath, "utf8");

  return JSON.parse(keyContents);
};

const initEE = () => {
  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = new Promise((resolve, reject) => {
    const projectId = process.env.GEE_PROJECT_ID;

    if (!projectId) {
      reject(new Error("GEE_PROJECT_ID is missing from .env.local"));
      return;
    }

    let privateKey;

    try {
      privateKey = loadPrivateKey();
    } catch (error) {
      reject(error);
      return;
    }

    const initialize = () => {
      ee.initialize(
        null,
        null,
        () => {
          console.log("Google Earth Engine initialized");
          resolve();
        },
        (error) => {
          reject(
            new Error(`Earth Engine initialization failed: ${String(error)}`),
          );
        },
        null,
        projectId,
      );
    };

    ee.data.authenticateViaPrivateKey(privateKey, initialize, (error) => {
      reject(new Error(`Earth Engine authentication failed: ${String(error)}`));
    });
  }).catch((error) => {
    // Allow another initialization attempt after an error.
    initializationPromise = null;
    throw error;
  });

  return initializationPromise;
};

module.exports = {
  ee,
  initEE,
};

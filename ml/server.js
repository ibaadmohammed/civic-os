
const express = require("express");
const cors = require("cors");
const multer = require("multer");

const app = express();
const PORT = process.env.PORT || 4000;
const PYTHON_ML_URL =
  process.env.PYTHON_ML_URL || "http://127.0.0.1:8000";

app.use(cors());
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image files are allowed."));
    }
    cb(null, true);
  },
});

const CATEGORY_MAP = {
  drainage: "DRAINAGE_SEWAGE",
  garbage_overflow: "GARBAGE",
  pothole: "POTHOLES",
  road_damage: "ROAD_DAMAGE",
  waterlogging: "FLOODING",
};

app.get("/health", async (req, res) => {
  try {
    const response = await fetch(`${PYTHON_ML_URL}/health`);
    const health = await response.json();

    res.json({
      status: "healthy",
      service: "Civicos ML Service",
      port: PORT,
      model: health.model,
      modelStatus: health.modelStatus,
    });
  } catch (error) {
    res.status(503).json({
      status: "unavailable",
      service: "Civicos ML Service",
      modelStatus: "unavailable",
      error: "Python inference service is unreachable.",
    });
  }
});

app.post("/detect", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "Please upload an image using the image field.",
      });
    }

    const form = new FormData();

    form.append(
      "image",
      new Blob([req.file.buffer], { type: req.file.mimetype }),
      req.file.originalname
    );

    const response = await fetch(`${PYTHON_ML_URL}/predict`, {
      method: "POST",
      body: form,
    });

    const result = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: result.detail || "Python inference failed.",
        modelStatus: "error",
        detections: [],
        suggestedCategory: null,
      });
    }

    const detections = result.detections || [];

    const bestDetection = detections.reduce(
      (best, detection) =>
        !best || detection.confidence > best.confidence
          ? detection
          : best,
      null
    );

    const suggestedCategory = bestDetection
      ? CATEGORY_MAP[bestDetection.label.toLowerCase()] || null
      : null;

    return res.json({
      modelStatus: "ready",
      model: "YOLOv8n",
      imageWidth: result.imageWidth,
      imageHeight: result.imageHeight,
      detections,
      suggestedCategory,
    });
  } catch (error) {
    console.error("Detection error:", error);

    return res.status(503).json({
      error: "Could not connect to the Python inference service.",
      modelStatus: "unavailable",
      detections: [],
      suggestedCategory: null,
    });
  }
});

app.use((err, req, res, next) => {
  console.error(err.message);

  res.status(400).json({
    error: err.message || "Invalid request.",
  });
});

app.listen(PORT, () => {
  console.log(`Civicos ML Service running on port ${PORT}`);
});

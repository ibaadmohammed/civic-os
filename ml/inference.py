from fastapi import FastAPI, File, UploadFile, HTTPException
from ultralytics import YOLO
from PIL import Image
from io import BytesIO

app = FastAPI(title="Civicos YOLO Inference Service")

MODEL_PATH = "runs/detect/runs/civicos/issue-detection/weights/best.pt"

model = YOLO(MODEL_PATH)


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "Civicos YOLO Inference",
        "model": "YOLOv8n",
        "modelStatus": "loaded"
    }


@app.post("/predict")
async def predict(image: UploadFile = File(...)):
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed.")

    try:
        contents = await image.read()
        img = Image.open(BytesIO(contents)).convert("RGB")

      
        results = model.predict(
            source=img,
            conf=0.50,
            iou=0.45,
            max_det=20,
            imgsz=640,
            verbose=False
        )

        result = results[0]
        detections = []

        for box in result.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()

            detections.append({
                "label": model.names[int(box.cls[0])],
                "confidence": float(box.conf[0]),
                "bbox": [
                    x1,
                    y1,
                    x2 - x1,
                    y2 - y1
                ]
            })

        return {
            "modelStatus": "ready",
            "imageWidth": result.orig_shape[1],
            "imageHeight": result.orig_shape[0],
            "detections": detections
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Prediction failed: {str(error)}"
        )

from ultralytics import YOLO

def main():
    model = YOLO("yolov8n.pt")

    model.train(
        data="dataset/data.yaml",
        epochs=50,
        imgsz=640,
        batch=2,
        device="cpu",
        workers=0,
        project="runs/civicos",
        name="issue-detection",
        patience=15,
        save=True,
        plots=True
    )

    print("Civicos YOLO training completed!")

if __name__ == "__main__":
    main()

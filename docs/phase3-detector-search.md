# Phase 3: Detector Model Search

## Task: Find 3 Public Pre-trained Models on Roboflow Universe

You need to manually search Roboflow Universe for public object detection models.

### How to Search:

1. Go to: https://universe.roboflow.com
2. Use the search bar with these queries:
   - "pothole detection"
   - "road damage detection"
   - "garbage detection"
   - "urban infrastructure"
   - "pavement defects"

### What to Look For:

Each model should have:
- ✅ **Object Detection** type (not classification or segmentation)
- ✅ **Public** license (not private)
- ✅ **Hosted API** enabled
- ✅ Covers at least 2-3 of your issue types:
  - Potholes
  - Road damage
  - Garbage
  - Waterlogging / drainage
  - Sewage

### For Each Candidate, Record:

1. **Model URL**: Full Roboflow Universe link
2. **Model ID**: Format is `workspace/project/version` (e.g., `roboflow-universe/pothole-detection/3`)
3. **Classes detected**: List of class names (e.g., pothole, crack, garbage)
4. **Dataset size**: How many images it was trained on
5. **License**: CC BY 4.0, MIT, Public Domain, etc.
6. **Uploader-reported metrics**: mAP, precision, recall (if shown)
7. **Hosted API availability**: Is there a "Deploy" or "Hosted API" option?
8. **Credits per image**: Check pricing (usually shown in deploy tab)

### Example of What You're Looking For:

```
Candidate 1:
- URL: https://universe.roboflow.com/example/road-infrastructure/2
- Model ID: example/road-infrastructure/2
- Classes: ["pothole", "crack", "road_damage"]
- Dataset size: 5000 images
- License: CC BY 4.0
- Uploader metrics: mAP 72%, Precision 78%
- Hosted API: Yes
- Credits: 1 credit per image
```

### Top Search Suggestions:

Try these specific searches first:
1. **"pothole yolo"** - Often well-trained
2. **"road defect detection"** - Broader coverage
3. **"pavement distress"** - Academic datasets
4. **"urban infrastructure monitoring"** - Might cover multiple types

### Important Notes:

- **Look for YOLOv8 or YOLOv5** models (faster inference)
- **Check "Example Predictions"** to see if it works in real conditions
- **Prefer models with 1000+ training images**
- **Avoid segmentation models** (we need bounding boxes, not masks)
- **Check if model is active** (some are deprecated)

### What We Need from You:

Report back with **3 candidates** in this format:

```
CANDIDATE 1:
Name: [Model name]
URL: [Roboflow Universe link]
Model ID: [workspace/project/version]
Classes: [list]
Size: [number of images]
License: [license type]
Metrics: [uploader-reported, label as such]
Credits: [per image cost]
Comments: [why it looks good/bad]

CANDIDATE 2:
...

CANDIDATE 3:
...
```

**Then I'll help you pick the best one and implement it.**

---

## Alternative: Use Your Existing Dataset

You mentioned your friend already has a Roboflow project:
- Workspace: `mohammedibaads-workspace`
- Project: `civicos-issue-detection-3c60v`
- Version: 2

**This dataset has:**
- 15 images (too few for good training)
- 5 classes: Drainage, Garbage_overflow, pothole, road_damage, waterlogging
- Already in your Roboflow account

**Option A:** Use this existing model (even if accuracy is low)
**Option B:** Find a better public model and supplement with your classes

What would you like to do?

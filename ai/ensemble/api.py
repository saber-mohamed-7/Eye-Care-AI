import os
import io
import cv2
import json
import base64
import numpy as np
import torch
import uvicorn
from contextlib import asynccontextmanager
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from torchvision import transforms
from PIL import Image
import timm
from pytorch_grad_cam import GradCAM
from pytorch_grad_cam.utils.image import show_cam_on_image

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
TARGET_CLASSES = ['Normal', 'Diabetes', 'Glaucoma', 'Cataract', 'AMD', 'Hypertension', 'Myopia']


THRESHOLDS = {
    'Normal': 0.603, 'Diabetes': 0.357, 'Glaucoma': 0.464,
    'Cataract': 0.573, 'AMD': 0.492, 'Hypertension': 0.052, 'Myopia': 0.833
}

models = {}
weights_cfg = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    global weights_cfg
    print("ðŸ“¥ Ø¬Ø§Ø±ÙŠ ØªØ­Ù…ÙŠÙ„ Ø§Ù„Ù…ÙˆØ¯ÙŠÙ„Ø§Øª ÙˆØ§Ù„Ø£ÙˆØ²Ø§Ù† Ø§Ù„Ø°ÙƒÙŠØ©...")
    
    with open('ensemble_weights_optimized.json', 'r') as f:
        weights_cfg = json.load(f)
        
    def load_m(arch, path):
        m = timm.create_model(arch, pretrained=False, num_classes=len(TARGET_CLASSES))
        m.load_state_dict(torch.load(path, map_location=device))
        m.eval().to(device)
        return m

    models['maxvit']   = load_m('maxvit_base_tf_384.in1k', 'best_maxvit_model.pth')
    models['convnext'] = load_m('convnextv2_base.fcmae_ft_in22k_in1k_384', 'best_research_model.pth')
    models['swinv2']   = load_m('swinv2_base_window12to24_192to384.ms_in22k_ft_in1k', 'best_swinv2_model.pth')
    print("âœ… Ø³ÙŠØ±ÙØ± Ø§Ù„Ø°ÙƒØ§Ø¡ Ø§Ù„Ø§ØµØ·Ù†Ø§Ø¹ÙŠ Ø¬Ø§Ù‡Ø² Ù„Ù„Ø¹Ù…Ù„!")
    yield
    # Ù‡Ù†Ø§ Ù…Ù…ÙƒÙ† Ù†Ø­Ø· ÙƒÙˆØ¯ ØªÙ†Ø¸ÙŠÙ Ø§Ù„Ù…ÙŠÙ…ÙˆØ±ÙŠ Ù„Ùˆ Ø§Ù„Ø³ÙŠØ±ÙØ± Ù‚ÙÙ„
    models.clear()
    torch.cuda.empty_cache()

app = FastAPI(title="Eye AI Diagnostic System API", version="Final", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================
# 2. Ù…Ø¹Ø§Ù„Ø¬Ø© Ø§Ù„ØµÙˆØ± ÙˆØ§Ø³ØªØ®Ø±Ø§Ø¬ Ø§Ù„ØªÙˆÙ‚Ø¹Ø§Øª
# ============================================================
def preprocess_fundus(img_bytes):
    nparr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    _, thresh = cv2.threshold(gray, 10, 255, cv2.THRESH_BINARY)
    coords = np.column_stack(np.where(thresh > 0))
    if len(coords) > 0:
        y_min, x_min = coords.min(axis=0)
        y_max, x_max = coords.max(axis=0)
        img = img[y_min:y_max, x_min:x_max]
    
    img = cv2.resize(img, (384, 384))
    
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
    l = clahe.apply(l)
    img = cv2.merge((l,a,b))
    img = cv2.cvtColor(img, cv2.COLOR_LAB2BGR)
    return img

val_transforms = transforms.Compose([
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

def predict_with_tta(model, img_tensor):
    with torch.no_grad():
        out_orig  = model(img_tensor).float()
        out_hflip = model(torch.flip(img_tensor, [3])).float()
        out_vflip = model(torch.flip(img_tensor, [2])).float()

    out = (out_orig + out_hflip + out_vflip) / 3.0
    probs = torch.sigmoid(out).float()
    return probs.detach().cpu().numpy()[0]
# ============================================================
# 3. Ø§Ù„Ù€ API Endpoint
# ============================================================
@app.post("/analyze")
async def analyze_eye(file: UploadFile = File(...)):
    img_bytes = await file.read()
    processed_cv2 = preprocess_fundus(img_bytes)
    
    img_rgb = cv2.cvtColor(processed_cv2, cv2.COLOR_BGR2RGB)
    img_tensor = val_transforms(img_rgb).unsqueeze(0).to(device)
    
    if device.type == "cuda":
        with torch.no_grad(), torch.amp.autocast("cuda"):
            p_maxvit   = predict_with_tta(models['maxvit'], img_tensor)
            p_convnext = predict_with_tta(models['convnext'], img_tensor)
            p_swinv2   = predict_with_tta(models['swinv2'], img_tensor)
    else:
        with torch.no_grad():
            p_maxvit   = predict_with_tta(models['maxvit'], img_tensor)
            p_convnext = predict_with_tta(models['convnext'], img_tensor)
            p_swinv2   = predict_with_tta(models['swinv2'], img_tensor)

    # Ø¯Ù…Ø¬ Optuna
    w_max = np.array(weights_cfg['weights']['maxvit'])
    w_con = np.array(weights_cfg['weights']['convnext'])
    w_swi = np.array(weights_cfg['weights']['swinv2'])
    
    preds_ensemble = (p_maxvit * w_max) + (p_convnext * w_con) + (p_swinv2 * w_swi)

    # ØªØ¬Ù‡ÙŠØ² Ø§Ù„ØªÙ‚Ø±ÙŠØ± Ø§Ù„Ø·Ø¨ÙŠ
    decisions = []
    detected_diseases = []
    
    for i, cls in enumerate(TARGET_CLASSES):
        prob = float(preds_ensemble[i])
        is_positive = prob >= THRESHOLDS[cls]
        
        decisions.append({
            "disease": cls,
            "status": "Positive" if is_positive else "Negative",
            "probability_percent": round(prob * 100, 2)
        })
        if is_positive and cls != 'Normal':
            detected_diseases.append(cls)

    max_conf = np.max(preds_ensemble)
    system_status = "UNCERTAIN" if max_conf < 0.60 else "CONFIDENT"

    # Grad-CAM
    cam_base64 = ""
    try:
        with torch.enable_grad():
            target_layers = [models['convnext'].stages[-1].blocks[-1]]
            cam = GradCAM(model=models['convnext'], target_layers=target_layers)
            grayscale_cam = cam(input_tensor=img_tensor)[0]
            rgb_img = np.float32(img_rgb) / 255
            cam_image = show_cam_on_image(rgb_img, grayscale_cam, use_rgb=True)
            _, buffer = cv2.imencode('.jpg', cv2.cvtColor(cam_image, cv2.COLOR_RGB2BGR))
            cam_base64 = base64.b64encode(buffer).decode('utf-8')
    except Exception as e:
        print(f"GradCAM Error: {e}")

    return {
        "status": "success",
        "medical_report": {
            "confidence": system_status,
            "highest_score": round(float(max_conf) * 100, 2),
            "detected_issues": detected_diseases,
            "details": decisions
        },
        "grad_cam": f"data:image/jpeg;base64,{cam_base64}" if cam_base64 else None
    }

# Ø§Ù„Ø³Ø·Ø± Ø§Ù„Ø³Ø­Ø±ÙŠ Ø¹Ø´Ø§Ù† Ù„Ùˆ ÙƒØªØ¨Øª python api.py ÙŠØ´ØªØºÙ„ Ø¹Ø§Ø¯ÙŠ
if __name__ == "__main__":
    uvicorn.run("api:app", host="0.0.0.0", port=8000, reload=True)


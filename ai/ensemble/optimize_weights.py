import os
import gc
import json
import numpy as np
import pandas as pd
import torch
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms
from PIL import Image
import timm
import optuna
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split
from tqdm import tqdm

optuna.logging.set_verbosity(optuna.logging.WARNING)

# ============================================================
# 1. الإعدادات وقراءة البيانات
# ============================================================
CSV_FILE = 'ultimate_research_dataset.csv'   
IMG_DIR  = 'research_grade_dataset'          
CONVNEXT_PATH = 'best_research_model.pth' 
SWIN_PATH     = 'best_swinv2_model.pth'
MAXVIT_PATH   = 'best_maxvit_model.pth'

CLASS_NAMES = ['Normal', 'Diabetes', 'Glaucoma', 'Cataract', 'AMD', 'Hypertension', 'Myopia']
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

print("⚙️ جاري قراءة البيانات وتجهيز الـ Validation Set...")
df = pd.read_csv(CSV_FILE)
img_col = 'image_path'

_, val_df = train_test_split(df, test_size=0.2, random_state=42)
val_df = val_df.reset_index(drop=True)

class EyeDataset(Dataset):
    def __init__(self, df, transform=None, img_dir=''):
        self.df = df
        self.transform = transform
        self.img_dir = img_dir

    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        row = self.df.iloc[idx]
        img_name = os.path.basename(str(row[img_col]))
        if not img_name.lower().endswith(('.png', '.jpg', '.jpeg')):
            img_name += '.jpg'
        img_path = os.path.join(self.img_dir, img_name)
        try:
            image = Image.open(img_path).convert('RGB')
        except:
            image = Image.new('RGB', (384, 384), color=0)
        if self.transform:
            image = self.transform(image)
        labels = torch.tensor([row[cls] for cls in CLASS_NAMES], dtype=torch.float32)
        return image, labels

val_transforms = transforms.Compose([
    transforms.Resize((384, 384)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

val_loader = DataLoader(EyeDataset(val_df, val_transforms, IMG_DIR), batch_size=4, shuffle=False)

# ============================================================
# 2. استخراج التوقعات (Sequential Loading)
# ============================================================
def get_predictions(arch, weights_path):
    print(f"\n📥 جاري تحميل: {arch}...")
    model = timm.create_model(arch, pretrained=False, num_classes=len(CLASS_NAMES))
    model.load_state_dict(torch.load(weights_path, map_location=device))
    model.eval().to(device)
    
    all_preds, all_labels = [], []
    context = torch.amp.autocast('cuda') if device.type == 'cuda' else torch.no_grad()

    with torch.no_grad(), context:
        for images, labels in tqdm(val_loader, desc="🔍 Inference", leave=False):
            outputs = torch.sigmoid(model(images.to(device)))
            all_preds.append(outputs.cpu().numpy())
            all_labels.append(labels.numpy())
            
    del model
    if device.type == 'cuda': torch.cuda.empty_cache()
    gc.collect()
    return np.vstack(all_preds), np.vstack(all_labels)

preds_maxvit, val_labels = get_predictions('maxvit_base_tf_384.in1k', MAXVIT_PATH)
preds_convnext, _        = get_predictions('convnextv2_base.fcmae_ft_in22k_in1k_384', CONVNEXT_PATH)
preds_swinv2, _          = get_predictions('swinv2_base_window12to24_192to384.ms_in22k_ft_in1k', SWIN_PATH)

# Stack للسهولة: (3, n_samples, 7)
all_preds = np.stack([preds_maxvit, preds_convnext, preds_swinv2], axis=0)

# ============================================================
# 3. Optuna Objective
# ============================================================
def objective(trial):
    raw_weights = np.array([
        [trial.suggest_float(f'w_maxvit_c{c}',   0.05, 0.85) for c in range(7)],
        [trial.suggest_float(f'w_convnext_c{c}', 0.05, 0.85) for c in range(7)],
        [trial.suggest_float(f'w_swinv2_c{c}',   0.05, 0.85) for c in range(7)],
    ])
    
    weights = raw_weights / raw_weights.sum(axis=0, keepdims=True)
    ensemble = np.einsum('msc,mc->sc', all_preds, weights)

    aucs = [roc_auc_score(val_labels[:, c], ensemble[:, c]) for c in range(7) if len(np.unique(val_labels[:, c])) > 1]
    return np.mean(aucs)

# ============================================================
# 4. تشغيل الـ Optimization
# ============================================================
print("\n🚀 جاري البحث عن الأوزان المثالية بواسطة Optuna...")
study = optuna.create_study(direction='maximize', sampler=optuna.samplers.TPESampler(seed=42))
study.optimize(objective, n_trials=1000, show_progress_bar=True)

print(f"\n{'='*50}")
print(f"✅ Best Macro AUC: {study.best_value:.4f} ({study.best_value*100:.2f}%)")
print(f"{'='*50}")

# ============================================================
# 5. استخراج وحفظ الأوزان
# ============================================================
best_params = study.best_params
raw_best = np.array([
    [best_params[f'w_maxvit_c{c}']   for c in range(7)],
    [best_params[f'w_convnext_c{c}'] for c in range(7)],
    [best_params[f'w_swinv2_c{c}']   for c in range(7)],
])
best_weights = raw_best / raw_best.sum(axis=0, keepdims=True)

print("\n📊 Optimal Weights Per Class:")
print(f"{'Class':<14} {'MaxViT':>8} {'ConvNeXt':>10} {'SwinV2':>8}")
print("-" * 44)
for c, cls in enumerate(CLASS_NAMES):
    print(f"{cls:<14} {best_weights[0,c]:>8.3f} {best_weights[1,c]:>10.3f} {best_weights[2,c]:>8.3f}")

# حفظ الملف للـ API
weights_config = {
    'macro_auc': float(study.best_value),
    'classes': CLASS_NAMES,
    'weights': {
        'maxvit':   best_weights[0].tolist(),
        'convnext': best_weights[1].tolist(),
        'swinv2':   best_weights[2].tolist(),
    }
}

with open('ensemble_weights_optimized.json', 'w') as f:
    json.dump(weights_config, f, indent=2)

print("\n💾 تم حفظ الأوزان بنجاح في: ensemble_weights_optimized.json")
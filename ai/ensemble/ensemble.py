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
from sklearn.metrics import roc_auc_score, precision_recall_curve, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from tqdm import tqdm



CSV_FILE = 'ultimate_research_dataset.csv'   
IMG_DIR  = 'research_grade_dataset'          

CONVNEXT_PATH = 'best_research_model.pth' 
SWIN_PATH     = 'best_swinv2_model.pth'
MAXVIT_PATH   = 'best_maxvit_model.pth'

TARGET_CLASSES = ['Normal', 'Diabetes', 'Glaucoma', 'Cataract', 'AMD', 'Hypertension', 'Myopia']

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
print(f"run on  {device}")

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
        except Exception:
            image = Image.new('RGB', (384, 384), color=0)
            
        if self.transform:
            image = self.transform(image)
            
        labels = torch.tensor([row[cls] for cls in TARGET_CLASSES], dtype=torch.float32)
        return image, labels

val_transforms = transforms.Compose([
    transforms.Resize((384, 384)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

val_loader = DataLoader(EyeDataset(val_df, val_transforms, IMG_DIR), batch_size=4, shuffle=False, num_workers=0)

def get_predictions_memory_safe(arch, weights_path, loader):
   
    model = timm.create_model(arch, pretrained=False, num_classes=len(TARGET_CLASSES))
    model.load_state_dict(torch.load(weights_path, map_location=device))
    model.eval().to(device)
    
    all_preds, all_labels = [], []
    context = torch.amp.autocast('cuda') if device.type == 'cuda' else torch.no_grad()

    with torch.no_grad(), context:
        for images, labels in tqdm(loader, desc="🔍 Inference (TTA)", leave=False):
            images = images.to(device)
            
          
            out_orig  = torch.sigmoid(model(images))
            out_hflip = torch.sigmoid(model(torch.flip(images, [3])))
            out_vflip = torch.sigmoid(model(torch.flip(images, [2])))
            
           
            outputs = (out_orig + out_hflip + out_vflip) / 3.0
            
            all_preds.append(outputs.cpu().numpy())
            all_labels.append(labels.numpy())
            
    del model
    if device.type == 'cuda':
        torch.cuda.empty_cache()
    gc.collect()
    
    return np.vstack(all_preds), np.vstack(all_labels)




preds_maxvit, labels_gt = get_predictions_memory_safe('maxvit_base_tf_384.in1k', MAXVIT_PATH, val_loader)
preds_convnext, _       = get_predictions_memory_safe('convnextv2_base.fcmae_ft_in22k_in1k_384', CONVNEXT_PATH, val_loader)
preds_swinv2, _         = get_predictions_memory_safe('swinv2_base_window12to24_192to384.ms_in22k_ft_in1k', SWIN_PATH, val_loader)



print("\n merging predictions...")
try:
    with open('ensemble_weights_optimized.json', 'r') as f:
        opt_cfg = json.load(f)
    w_maxvit   = np.array(opt_cfg['weights']['maxvit'])
    w_convnext = np.array(opt_cfg['weights']['convnext'])
    w_swinv2   = np.array(opt_cfg['weights']['swinv2'])
    
  
    stacked_preds = np.stack([preds_maxvit, preds_convnext, preds_swinv2], axis=0)
    stacked_weights = np.stack([w_maxvit, w_convnext, w_swinv2], axis=0)
    preds_ensemble = np.einsum('msc,mc->sc', stacked_preds, stacked_weights)
except FileNotFoundError:
    print("optuna weights not found, using simple average ensemble instead.")
    preds_ensemble = (preds_maxvit + preds_convnext + preds_swinv2) / 3.0



print("\n" + "="*50)
print("final report")
print("="*50)

results = []
aucs = []

for i, cls in enumerate(TARGET_CLASSES):
    y_true = labels_gt[:, i]
    y_prob = preds_ensemble[:, i]
    
    auc = roc_auc_score(y_true, y_prob)
    aucs.append(auc)
    
    precision, recall, thresholds = precision_recall_curve(y_true, y_prob)
    
    p = precision[:-1]
    r = recall[:-1]
    t = thresholds
    
    if cls in ['AMD', 'Hypertension', 'Diabetes']:
        valid_idx = np.where(r >= 0.80)[0]
        if len(valid_idx) > 0:
            best_idx = valid_idx[np.argmax(p[valid_idx])]
            best_thresh = t[best_idx]
        else:
            fscore = 2 * p * r / (p + r + 1e-8)
            best_thresh = t[np.argmax(fscore)]
    else:
        fscore = 2 * p * r / (p + r + 1e-8)
        best_thresh = t[np.argmax(fscore)]
        
    y_pred = (y_prob >= best_thresh).astype(int)
    
    results.append({
        'Disease': cls,
        'Threshold': best_thresh,
        'AUC Score': auc,
        'F1-Score': f1_score(y_true, y_pred, zero_division=0),
        'Recall': recall_score(y_true, y_pred, zero_division=0),
        'Precision': precision_score(y_true, y_pred, zero_division=0)
    })

df_ens = pd.DataFrame(results)
for index, row in df_ens.iterrows():
    print(f" {row['Disease'].upper()}:")
    print(f"   - Threshold : {row['Threshold']:.3f}")
    print(f"   - AUC Score : {row['AUC Score']*100:.2f}%")
    print(f"   - F1-Score  : {row['F1-Score']*100:.2f}%")
    print(f"   - Recall    : {row['Recall']*100:.2f}%")
    print("-" * 35)

print(f"\n MACRO AUC  Ensemble : {np.mean(aucs)*100:.2f}% ")
df_ens.to_csv('final_ensemble_report_v2.csv', index=False)
print("report saved")
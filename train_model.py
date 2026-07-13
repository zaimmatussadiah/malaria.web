"""
train_model.py
Melatih model XGBoost pada dataset malaria asli dan menyimpan artefak.
"""
import pandas as pd
import numpy as np
import pickle
import warnings
warnings.filterwarnings('ignore')

from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import (accuracy_score, f1_score,
                              roc_auc_score, classification_report,
                              precision_score, recall_score)
from xgboost import XGBClassifier
from imblearn.over_sampling import SMOTE

# ── 1. Load dataset ──────────────────────────────────────────
df = pd.read_csv('model/Malaria_Diseases_dataset_-.csv')
print("Raw shape:", df.shape)

# ── 2. Bersihkan kolom ───────────────────────────────────────
df.columns = ['Sex','Age','Hemoglobin','WBC','Neutrophils','Lymphocytes',
              'Eosinophils','PCV','MCH','MCHC','RDW','Platelet_Count','Result']

df['Result'] = df['Result'].str.strip().str.lower()
df['Result'] = df['Result'].map({'positive':1, 'negative':0})
df['Sex']    = df['Sex'].str.strip().str.lower().map({'male':1,'female':0})

# Hapus outlier ekstrem
df = df[df['WBC'] < 30000]
df = df.dropna()
print(f"Data bersih: {len(df)} baris | Positif:{df['Result'].sum()} Negatif:{(df['Result']==0).sum()}")

# ── 3. Definisi fitur ────────────────────────────────────────
FEATURES = ['Sex','Age','Hemoglobin','WBC','Neutrophils','Lymphocytes',
            'Eosinophils','PCV','MCH','MCHC','RDW','Platelet_Count']

FEATURE_LABELS = [
    'Jenis Kelamin','Usia (tahun)','Hemoglobin (g/dL)','WBC (/cumm)',
    'Neutrofil (%)','Limfosit (%)','Eosinofil (/cumm)','PCV/HCT (%)',
    'MCH (pg)','MCHC (g/dL)','RDW-CV (%)','Platelet Count (/cumm)'
]

X = df[FEATURES].values
y = df['Result'].values.astype(int)

# ── 4. Split data ────────────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y)

# ── 5. SMOTE ─────────────────────────────────────────────────
smote = SMOTE(random_state=42)
X_train_sm, y_train_sm = smote.fit_resample(X_train, y_train)
print(f"Setelah SMOTE: {len(X_train_sm)} sampel latih")

# ── 6. Normalisasi ───────────────────────────────────────────
scaler = StandardScaler()
X_train_sc = scaler.fit_transform(X_train_sm)
X_test_sc  = scaler.transform(X_test)

# ── 7. Latih XGBoost ─────────────────────────────────────────
model = XGBClassifier(
    n_estimators=300,
    learning_rate=0.05,
    max_depth=5,
    subsample=0.8,
    colsample_bytree=0.8,
    eval_metric='logloss',
    random_state=42,
    n_jobs=-1
)
model.fit(X_train_sc, y_train_sm,
          eval_set=[(X_test_sc, y_test)],
          verbose=False)

# ── 8. Evaluasi ───────────────────────────────────────────────
y_pred = model.predict(X_test_sc)
y_prob = model.predict_proba(X_test_sc)[:,1]

acc  = accuracy_score(y_test, y_pred)
prec = precision_score(y_test, y_pred)
rec  = recall_score(y_test, y_pred)
f1   = f1_score(y_test, y_pred)
auc  = roc_auc_score(y_test, y_prob)

print(f"\n{'='*50}")
print(f"  Accuracy  : {acc:.4f}")
print(f"  Precision : {prec:.4f}")
print(f"  Recall    : {rec:.4f}")
print(f"  F1-Score  : {f1:.4f}")
print(f"  AUC-ROC   : {auc:.4f}")
print(f"{'='*50}")
print(classification_report(y_test, y_pred, target_names=['Negatif','Positif']))

# ── 9. Simpan artefak ─────────────────────────────────────────
metrics = {
    'accuracy': round(acc,4), 'precision': round(prec,4),
    'recall': round(rec,4),   'f1': round(f1,4),
    'auc': round(auc,4),      'n_total': len(df),
    'n_train': len(X_train_sc), 'n_test': len(X_test),
    'n_positif': int(df['Result'].sum()),
    'n_negatif': int((df['Result']==0).sum()),
}

with open('model/model.pkl',       'wb') as f: pickle.dump(model, f)
with open('model/scaler.pkl',      'wb') as f: pickle.dump(scaler, f)
with open('model/X_train.pkl',     'wb') as f: pickle.dump(X_train_sc, f)
with open('model/features.pkl',    'wb') as f: pickle.dump(FEATURES, f)
with open('model/feat_labels.pkl', 'wb') as f: pickle.dump(FEATURE_LABELS, f)
with open('model/metrics.pkl',     'wb') as f: pickle.dump(metrics, f)

print("\n✅ Semua artefak model berhasil disimpan di folder model/")
"""
app.py — Backend Flask SiMalaria
Sistem Prediksi, Interpretasi LIME & Rekomendasi Malaria
"""

from flask import Flask, render_template, request, jsonify
import pickle
import numpy as np
import lime.lime_tabular
import warnings

warnings.filterwarnings('ignore')

app = Flask(__name__)

# ── Load artefak model ────────────────────────────────────────

with open('model/model.pkl', 'rb') as f:
    model = pickle.load(f)

with open('model/scaler.pkl', 'rb') as f:
    scaler = pickle.load(f)

with open('model/X_train.pkl', 'rb') as f:
    X_train = pickle.load(f)

with open('model/features.pkl', 'rb') as f:
    features = pickle.load(f)

with open('model/feat_labels.pkl', 'rb') as f:
    feat_labels = pickle.load(f)

with open('model/metrics.pkl', 'rb') as f:
    metrics = pickle.load(f)

# ── Buat LIME Explainer ───────────────────────────────────────

explainer = lime.lime_tabular.LimeTabularExplainer(
    X_train,
    feature_names=feat_labels,
    class_names=['Negatif', 'Positif'],
    mode='classification',
    random_state=42
)

# ── Nilai normal parameter hematologis ───────────────────────

NORMAL = {
    'Hemoglobin': {
        'label': 'Hemoglobin',
        'unit': 'g/dL',
        'low': 12.0,
        'high': 17.5
    },
    'WBC': {
        'label': 'Total WBC',
        'unit': '/cumm',
        'low': 4000,
        'high': 11000
    },
    'Neutrophils': {
        'label': 'Neutrofil',
        'unit': '%',
        'low': 40,
        'high': 75
    },
    'Lymphocytes': {
        'label': 'Limfosit',
        'unit': '%',
        'low': 20,
        'high': 45
    },
    'Eosinophils': {
        'label': 'Eosinofil',
        'unit': '/cumm',
        'low': 100,
        'high': 400
    },
    'PCV': {
        'label': 'PCV/HCT',
        'unit': '%',
        'low': 36,
        'high': 52
    },
    'MCH': {
        'label': 'MCH',
        'unit': 'pg',
        'low': 27,
        'high': 32
    },
    'MCHC': {
        'label': 'MCHC',
        'unit': 'g/dL',
        'low': 31,
        'high': 36
    },
    'RDW': {
        'label': 'RDW-CV',
        'unit': '%',
        'low': 11.5,
        'high': 14.5
    },
    'Platelet_Count': {
        'label': 'Platelet Count',
        'unit': '/cumm',
        'low': 150000,
        'high': 400000
    },
}


def build_recommendation(prob, lime_list):
    pct = round(prob * 100, 1)
    top3 = [
        x[0]
        for x in sorted(
            lime_list,
            key=lambda x: abs(x[1]),
            reverse=True
        )[:3]
    ]

    if prob >= 0.75:
        return {
            'level': 'TINGGI',
            'color': 'danger',
            'icon': 'exclamation-triangle',
            'persen': pct,
            'rekomendasi': [
                "Segera rujuk ke fasilitas kesehatan untuk konfirmasi diagnosis.",
                "Lakukan pemeriksaan apusan darah tebal & tipis atau Rapid Diagnostic Test (RDT).",
                "Jangan tunda pengobatan — malaria berat dapat berkembang dalam 24 jam.",
                "Pantau gejala kritis: kejang, penurunan kesadaran, sesak napas → segera ke IGD.",
                "Isolasi pasien dari paparan nyamuk untuk mencegah penularan.",
                "Berikan terapi suportif: hidrasi cukup dan antipiretik untuk kontrol demam.",
                f"Parameter paling berpengaruh: {', '.join(top3)}.",
            ],
            'tindak_lanjut':
                "Konfirmasi laboratorium WAJIB sebelum terapi anti-malaria dimulai.",
            'obat_note':
                "Terapi anti-malaria (ACT) hanya diberikan setelah konfirmasi diagnosis klinis."
        }

    elif prob >= 0.50:
        return {
            'level': 'SEDANG',
            'color': 'warning',
            'icon': 'exclamation-circle',
            'persen': pct,
            'rekomendasi': [
                "Lakukan pemeriksaan lanjutan ke fasilitas kesehatan dalam 24 jam.",
                "Minta pemeriksaan CBC lengkap dan tes malaria (RDT atau mikroskopis).",
                "Pantau suhu tubuh setiap 4–6 jam, catat pola demam.",
                "Cukupi asupan cairan dan istirahat total hingga hasil laboratorium keluar.",
                "Hindari paparan nyamuk: gunakan kelambu dan losion antinyamuk.",
                "Kembali periksa jika gejala memburuk dalam 12 jam ke depan.",
                f"Parameter utama yang mempengaruhi prediksi: {', '.join(top3)}.",
            ],
            'tindak_lanjut':
                "Pemantauan aktif diperlukan. Konsultasikan hasil dengan dokter.",
            'obat_note':
                "Tidak dianjurkan pengobatan mandiri. Tunggu konfirmasi tenaga medis."
        }

    elif prob >= 0.30:
        return {
            'level': 'RENDAH',
            'color': 'info',
            'icon': 'info-circle',
            'persen': pct,
            'rekomendasi': [
                "Risiko malaria tergolong rendah berdasarkan profil hematologis.",
                "Tetap waspada — lakukan pemeriksaan lanjutan jika demam berlanjut.",
                "Pertimbangkan diagnosis banding: dengue, tifoid, atau infeksi viral.",
                "Terapkan pencegahan standar: tidur menggunakan kelambu berinsektisida.",
                "Jika berada di daerah endemis malaria, konsultasikan dengan dokter.",
                f"Fitur paling berperan dalam analisis: {', '.join(top3)}.",
            ],
            'tindak_lanjut':
                "Pemantauan ringan disarankan. Evaluasi ulang bila gejala berkembang.",
            'obat_note':
                "Tidak ada indikasi terapi anti-malaria saat ini."
        }

    else:
        return {
            'level': 'SANGAT RENDAH',
            'color': 'success',
            'icon': 'check-circle',
            'persen': pct,
            'rekomendasi': [
                "Profil hematologis menunjukkan risiko malaria yang sangat rendah.",
                "Parameter darah secara umum dalam batas normal.",
                "Tetap terapkan upaya pencegahan standar malaria di daerah endemis.",
                "Jika demam berlanjut lebih dari 3 hari, lakukan evaluasi diagnostik.",
                "Pertahankan pola hidup sehat dan asupan nutrisi yang cukup.",
            ],
            'tindak_lanjut':
                "Risiko sangat rendah. Lanjutkan pemantauan rutin kesehatan.",
            'obat_note':
                "Tidak diperlukan tindakan medis khusus saat ini."
        }


@app.route('/')
def index():
    return render_template('index.html', metrics=metrics)


@app.route('/predict', methods=['POST'])
def predict():
    try:
        d = request.get_json()

        sex_val = 1 if str(d.get('Sex', 'male')).lower() == 'male' else 0

        vals = [
            sex_val,
            float(d['Age']),
            float(d['Hemoglobin']),
            float(d['WBC']),
            float(d['Neutrophils']),
            float(d['Lymphocytes']),
            float(d['Eosinophils']),
            float(d['PCV']),
            float(d['MCH']),
            float(d['MCHC']),
            float(d['RDW']),
            float(d['Platelet_Count']),
        ]

        x_raw = np.array(vals).reshape(1, -1)
        x_scaled = scaler.transform(x_raw)

        proba = model.predict_proba(x_scaled)[0]
        prob_pos = float(proba[1])
        prob_neg = float(proba[0])
        pred = 1 if prob_pos >= 0.5 else 0

        # LIME explanation
        exp = explainer.explain_instance(
            x_scaled[0],
            model.predict_proba,
            num_features=12,
            num_samples=500
        )

        lime_raw = exp.as_list()

        lime_data = [
            {
                'feature': f,
                'weight': round(w, 4),
                'direction': 'positif' if w > 0 else 'negatif'
            }
            for f, w in lime_raw
        ]

        # Deteksi nilai abnormal
        feat_map = {
            'Hemoglobin': vals[2],
            'WBC': vals[3],
            'Neutrophils': vals[4],
            'Lymphocytes': vals[5],
            'Eosinophils': vals[6],
            'PCV': vals[7],
            'MCH': vals[8],
            'MCHC': vals[9],
            'RDW': vals[10],
            'Platelet_Count': vals[11],
        }

        abnormal = []

        for key, info in NORMAL.items():
            v = feat_map.get(key)

            if v is None:
                continue

            if v < info['low']:
                abnormal.append({
                    'label': info['label'],
                    'value': v,
                    'unit': info['unit'],
                    'status': 'rendah',
                    'normal': f"{info['low']}–{info['high']} {info['unit']}"
                })

            elif v > info['high']:
                abnormal.append({
                    'label': info['label'],
                    'value': v,
                    'unit': info['unit'],
                    'status': 'tinggi',
                    'normal': f"{info['low']}–{info['high']} {info['unit']}"
                })

        rec = build_recommendation(prob_pos, lime_raw)

        return jsonify({
            'success': True,
            'prediction': pred,
            'label': 'POSITIF MALARIA' if pred == 1 else 'NEGATIF MALARIA',
            'prob_positif': round(prob_pos * 100, 1),
            'prob_negatif': round(prob_neg * 100, 1),
            'lime': lime_data,
            'abnormal': abnormal,
            'rekomendasi': rec,
        })

    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 400


if __name__ == '__main__':
    app.run(
        host='0.0.0.0',
        port=5000,
        debug=False
    )
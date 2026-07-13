/* ═══════════════════════════════════════════════════
   SiMalaria — main.js
   Frontend logic: form, prediction, LIME chart, results
   ═══════════════════════════════════════════════════ */

'use strict';

// ── Sample data dari dataset asli ────────────────────────────
const SAMPLES = {
  positive: {
    Sex:'male', Age:35, Hemoglobin:11.4, WBC:4400,
    Neutrophils:51, Lymphocytes:34, Eosinophils:143,
    PCV:45.93, MCH:29.01, MCHC:30.51, RDW:12.01, Platelet_Count:81500
  },
  negative: {
    Sex:'female', Age:26, Hemoglobin:15.3, WBC:5800,
    Neutrophils:43, Lymphocytes:41, Eosinophils:245,
    PCV:48.5, MCH:30.1, MCHC:31.67, RDW:15.22, Platelet_Count:195000
  }
};

// ── DOM Helpers ───────────────────────────────────────────────
const el = (id) => document.getElementById(id);

// ── Fill form ─────────────────────────────────────────────────
function fillForm(data) {
  Object.entries(data).forEach(([k, v]) => {
    const inp = el(k);
    if (inp) inp.value = v;
  });
}

function resetForm() {
  ['Age','Hemoglobin','WBC','Neutrophils','Lymphocytes',
   'Eosinophils','PCV','MCH','MCHC','RDW','Platelet_Count'].forEach(id => {
    const f = el(id);
    if (f) { f.value = ''; f.classList.remove('is-invalid'); }
  });
  el('Sex').value = 'male';
  el('result-section').style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getFormData() {
  return {
    Sex:            el('Sex').value,
    Age:            el('Age').value,
    Hemoglobin:     el('Hemoglobin').value,
    WBC:            el('WBC').value,
    Neutrophils:    el('Neutrophils').value,
    Lymphocytes:    el('Lymphocytes').value,
    Eosinophils:    el('Eosinophils').value,
    PCV:            el('PCV').value,
    MCH:            el('MCH').value,
    MCHC:           el('MCHC').value,
    RDW:            el('RDW').value,
    Platelet_Count: el('Platelet_Count').value,
  };
}

function validateForm(data) {
  for (const [key, val] of Object.entries(data)) {
    if (key === 'Sex') continue;
    if (!val || val === '' || isNaN(parseFloat(val))) return key;
  }
  return null;
}

/* ════════════════════════════════════════════════
   ✅ LOADING — SUDAH DIPERBAIKI
   Sebelumnya: classList.remove('d-none') saja,
   tapi CSS loading-overlay tidak punya display
   sehingga tidak tampil, atau sebaliknya selalu
   tampil karena display:flex !important di CSS.

   Solusi: pakai class .active untuk toggle display.
   CSS: .loading-overlay.active { display:flex !important }
   ════════════════════════════════════════════════ */
function showLoading() {
  const overlay = el('loadingOverlay');
  overlay.classList.remove('d-none');   // hapus d-none
  overlay.classList.add('active');       // tambah active → display:flex

  // Reset semua step
  ['ls1','ls2','ls3','ls4'].forEach(id => {
    const s = el(id);
    if (s) s.className = 'load-step';
  });
  el('ls1')?.classList.add('active');

  // Animasi step 1 → 2 → 3 → 4
  let cur = 1;
  const timer = setInterval(() => {
    if (cur > 0) {
      const prev = el('ls' + cur);
      if (prev) {
        prev.classList.remove('active');
        prev.classList.add('done');
      }
    }
    cur++;
    if (cur <= 4) el('ls' + cur)?.classList.add('active');
    if (cur > 4) clearInterval(timer);
  }, 600);
}

function hideLoading() {
  const overlay = el('loadingOverlay');
  overlay.classList.add('d-none');       // sembunyikan
  overlay.classList.remove('active');    // hapus active → tidak display:flex
}

// ── Render Verdict ────────────────────────────────────────────
function renderVerdict(result) {
  const isPos = result.prediction === 1;
  const c     = result.rekomendasi.color; // danger / warning / info / success

  // Card border color
  const card = el('verdictCard');
  card.className = `verdict-card vd-${c}`;

  // Icon circle
  const iconWrap = el('verdictIconWrap');
  iconWrap.className = `verdict-icon-wrap vi-${c}`;
  const iconName = isPos ? 'circle-xmark' : 'circle-check';
  iconWrap.innerHTML = `<i class="fa-solid fa-${iconName} fa-2x"></i>`;

  // Label & subtitle
  const labelEl = el('verdictLabel');
  labelEl.textContent = result.label;
  labelEl.style.color = isPos ? 'var(--danger)' : 'var(--success)';
  el('verdictSub').textContent =
    `Probabilitas positif: ${result.prob_positif}%  |  Probabilitas negatif: ${result.prob_negatif}%`;

  // Probability gauge circle
  const gauge = el('probGauge');
  gauge.style.borderColor = isPos ? 'var(--danger)' : 'var(--success)';
  const probValEl = el('probVal');
  probValEl.textContent = result.prob_positif + '%';
  probValEl.style.color = isPos ? 'var(--danger)' : 'var(--success)';

  // Progress bar
  const fill = el('probBarFill');
  fill.style.width   = result.prob_positif + '%';
  fill.className     = `prob-bar-fill fill-${c}`;
  el('probNegPct').textContent = result.prob_negatif + '%';
  el('probPosPct').textContent = result.prob_positif + '%';
}

// ── Render LIME Chart ─────────────────────────────────────────
function renderLIME(limeData) {
  const container = el('limeChart');
  container.innerHTML = '';

  // Urutkan berdasarkan |weight| descending, ambil top 10
  const sorted = [...limeData]
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 10);

  const maxAbs = Math.max(...sorted.map(d => Math.abs(d.weight)), 0.001);

  sorted.forEach(item => {
    const pct   = (Math.abs(item.weight) / maxAbs * 100).toFixed(1);
    const isPos = item.weight > 0;
    const color = isPos ? '#DC2626' : '#16A34A';
    const cls   = isPos ? 'lf-pos' : 'lf-neg';
    const sign  = isPos ? '+' : '';

    // Potong label jika terlalu panjang
    let label = item.feature;
    if (label.length > 42) label = label.substring(0, 40) + '…';

    const row = document.createElement('div');
    row.className = 'lime-bar-row';
    row.innerHTML = `
      <div class="lime-bar-label">${label}</div>
      <div class="lime-track">
        <div class="lime-fill ${cls}" style="width:${pct}%"></div>
        <span class="lime-val" style="color:${color}">
          ${sign}${item.weight.toFixed(4)}
        </span>
      </div>`;
    container.appendChild(row);
  });
}

// ── Render Abnormal Values ────────────────────────────────────
function renderAbnormal(abnormals) {
  const container = el('abnormalList');

  if (!abnormals || abnormals.length === 0) {
    container.innerHTML = `
      <div class="text-center py-4 text-muted">
        <i class="fa-solid fa-circle-check fa-2x text-success d-block mb-2"></i>
        Semua parameter dalam batas normal
      </div>`;
    return;
  }

  container.innerHTML = abnormals.map(a => {
    const isHigh = a.status === 'tinggi';
    const cls    = isHigh ? 'ah' : 'al';
    const icon   = isHigh ? 'arrow-trend-up' : 'arrow-trend-down';
    const color  = isHigh ? 'var(--danger)' : 'var(--info)';
    return `
      <div class="abnorm-row ${cls}">
        <div>
          <div class="fw-semibold small">${a.label}</div>
          <div class="text-muted" style="font-size:.75rem">Normal: ${a.normal}</div>
        </div>
        <div class="text-end">
          <div style="color:${color};font-weight:700;font-size:.9rem">
            <i class="fa-solid fa-${icon} me-1"></i>${a.value} ${a.unit}
          </div>
          <div style="color:${color};font-size:.72rem;font-weight:600">
            ${a.status.toUpperCase()}
          </div>
        </div>
      </div>`;
  }).join('');
}

// ── Render Rekomendasi ────────────────────────────────────────
function renderRekomendasi(rec) {
  const c = rec.color;

  // Badge tingkat risiko
  const badge = el('riskBadge');
  badge.className = `risk-badge rb-${c}`;
  badge.innerHTML = `<i class="fa-solid fa-${rec.icon}"></i> Tingkat Risiko: ${rec.level}`;

  // Daftar rekomendasi
  el('recList').innerHTML = rec.rekomendasi
    .map(r => `<li>${r}</li>`)
    .join('');

  // Box tindak lanjut
  const tbox = el('tindakBox');
  tbox.className = `tindak-box tb-${c}`;
  el('tindakText').textContent = rec.tindak_lanjut;
  el('obatNote').textContent   = rec.obat_note;
}

// ── Main Predict ──────────────────────────────────────────────
async function predict() {
  const data = getFormData();

  // Validasi — cek field kosong
  const missing = validateForm(data);
  if (missing) {
    const inp = el(missing);
    if (inp) { inp.classList.add('is-invalid'); inp.focus(); }
    alert(`⚠️ Harap isi field: ${missing.replace(/_/g, ' ')}`);
    return;
  }

  // Bersihkan state invalid
  Object.keys(data).forEach(k => el(k)?.classList.remove('is-invalid'));

  // Sembunyikan hasil lama, tampilkan loading
  el('result-section').style.display = 'none';
  showLoading();

  try {
    const resp = await fetch('/predict', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(data)
    });

    const result = await resp.json();
    hideLoading();

    if (!result.success) throw new Error(result.error || 'Terjadi kesalahan server');

    // Render semua komponen hasil
    renderVerdict(result);
    renderLIME(result.lime);
    renderAbnormal(result.abnormal);
    renderRekomendasi(result.rekomendasi);

    // Tampilkan section hasil
    el('result-section').style.display = '';
    setTimeout(() => {
      el('result-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);

  } catch (err) {
    hideLoading();
    alert('❌ Error: ' + err.message);
    console.error(err);
  }
}

// ── Event Listeners ───────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  // Tombol Prediksi
  el('btnPredict')?.addEventListener('click', predict);

  // Tombol contoh data POSITIF
  el('btnSamplePos')?.addEventListener('click', () => {
    fillForm(SAMPLES.positive);
    flashBtn('btnSamplePos', 'btn-success', 'btn-outline-success');
  });

  // Tombol contoh data NEGATIF
  el('btnSampleNeg')?.addEventListener('click', () => {
    fillForm(SAMPLES.negative);
    flashBtn('btnSampleNeg', 'btn-secondary', 'btn-outline-secondary');
  });

  // Tombol Reset
  el('btnReset')?.addEventListener('click', () => {
    if (confirm('Reset semua data pasien?')) resetForm();
  });

  // Tombol Pasien Baru
  el('btnNewPatient')?.addEventListener('click', () => {
    resetForm();
    setTimeout(() => el('input-section')?.scrollIntoView({ behavior: 'smooth' }), 100);
  });

  // Enter key pada form field → trigger prediksi
  document.querySelectorAll('.form-control, .form-select').forEach(inp => {
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') predict();
      inp.classList.remove('is-invalid');
    });
  });

  // Smooth scroll untuk link navigasi
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      const target = document.querySelector(a.getAttribute('href'));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // Klik backdrop loading → tutup paksa (failsafe)
  el('loadingOverlay')?.addEventListener('click', hideLoading);
});

// ── Flash button helper ───────────────────────────────────────
function flashBtn(id, addCls, removeCls) {
  const b = el(id);
  if (!b) return;
  b.classList.add(addCls);
  b.classList.remove(removeCls);
  setTimeout(() => {
    b.classList.remove(addCls);
    b.classList.add(removeCls);
  }, 700);
}
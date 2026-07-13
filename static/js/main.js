/* ═══════════════════════════════════════════════════
   SiMalaria — main.js (FIXED & TESTED)
   ═══════════════════════════════════════════════════ */
'use strict';

/* ── Sample data dari dataset asli ────────────────── */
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

/* ── Helper ────────────────────────────────────────── */
function g(id) { return document.getElementById(id); }

/* ── Fill / Reset form ─────────────────────────────── */
function fillForm(data) {
  Object.entries(data).forEach(function(kv) {
    var el = g(kv[0]);
    if (el) el.value = kv[1];
  });
}

function resetForm() {
  var fields = ['Age','Hemoglobin','WBC','Neutrophils','Lymphocytes',
                'Eosinophils','PCV','MCH','MCHC','RDW','Platelet_Count'];
  fields.forEach(function(id) {
    var el = g(id);
    if (el) { el.value = ''; el.classList.remove('is-invalid'); }
  });
  if (g('Sex')) g('Sex').value = 'male';
  var rs = g('result-section');
  if (rs) rs.style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Ambil data form ───────────────────────────────── */
function getFormData() {
  return {
    Sex:            g('Sex')           ? g('Sex').value            : '',
    Age:            g('Age')           ? g('Age').value            : '',
    Hemoglobin:     g('Hemoglobin')    ? g('Hemoglobin').value     : '',
    WBC:            g('WBC')           ? g('WBC').value            : '',
    Neutrophils:    g('Neutrophils')   ? g('Neutrophils').value    : '',
    Lymphocytes:    g('Lymphocytes')   ? g('Lymphocytes').value    : '',
    Eosinophils:    g('Eosinophils')   ? g('Eosinophils').value    : '',
    PCV:            g('PCV')           ? g('PCV').value            : '',
    MCH:            g('MCH')           ? g('MCH').value            : '',
    MCHC:           g('MCHC')          ? g('MCHC').value           : '',
    RDW:            g('RDW')           ? g('RDW').value            : '',
    Platelet_Count: g('Platelet_Count')? g('Platelet_Count').value : '',
  };
}

/* ── Validasi ──────────────────────────────────────── */
function validateForm(data) {
  var keys = Object.keys(data);
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    if (key === 'Sex') continue;
    var val = data[key];
    if (val === '' || val === null || val === undefined || isNaN(parseFloat(val))) {
      return key;
    }
  }
  return null;
}

/* ── Loading overlay ───────────────────────────────── */
var loadingTimer = null;

function showLoading() {
  var ov = g('loadingOverlay');
  if (!ov) return;
  ov.classList.remove('d-none');
  ov.classList.add('active');

  // Reset steps
  ['ls1','ls2','ls3','ls4'].forEach(function(id) {
    var s = g(id);
    if (s) s.className = 'load-step';
  });
  var s1 = g('ls1');
  if (s1) s1.classList.add('active');

  var cur = 1;
  if (loadingTimer) clearInterval(loadingTimer);
  loadingTimer = setInterval(function() {
    var prev = g('ls' + cur);
    if (prev) { prev.classList.remove('active'); prev.classList.add('done'); }
    cur++;
    var next = g('ls' + cur);
    if (next) next.classList.add('active');
    if (cur > 4) { clearInterval(loadingTimer); loadingTimer = null; }
  }, 600);
}

function hideLoading() {
  if (loadingTimer) { clearInterval(loadingTimer); loadingTimer = null; }
  var ov = g('loadingOverlay');
  if (!ov) return;
  ov.classList.add('d-none');
  ov.classList.remove('active');
}

/* ── Render Verdict ────────────────────────────────── */
function renderVerdict(result) {
  var isPos = result.prediction === 1;
  var c = result.rekomendasi.color;

  var card = g('verdictCard');
  if (card) card.className = 'verdict-card vd-' + c;

  var iconWrap = g('verdictIconWrap');
  if (iconWrap) {
    iconWrap.className = 'verdict-icon-wrap vi-' + c;
    iconWrap.innerHTML = '<i class="fa-solid fa-' + (isPos ? 'circle-xmark' : 'circle-check') + ' fa-2x"></i>';
  }

  var lbl = g('verdictLabel');
  if (lbl) {
    lbl.textContent = result.label;
    lbl.style.color = isPos ? 'var(--danger)' : 'var(--success)';
  }

  var sub = g('verdictSub');
  if (sub) sub.textContent = 'Probabilitas positif: ' + result.prob_positif + '%  |  Probabilitas negatif: ' + result.prob_negatif + '%';

  var gauge = g('probGauge');
  if (gauge) gauge.style.borderColor = isPos ? 'var(--danger)' : 'var(--success)';

  var pv = g('probVal');
  if (pv) { pv.textContent = result.prob_positif + '%'; pv.style.color = isPos ? 'var(--danger)' : 'var(--success)'; }

  var fill = g('probBarFill');
  if (fill) { fill.style.width = result.prob_positif + '%'; fill.className = 'prob-bar-fill fill-' + c; }

  var neg = g('probNegPct'); if (neg) neg.textContent = result.prob_negatif + '%';
  var pos = g('probPosPct'); if (pos) pos.textContent = result.prob_positif + '%';
}

/* ── Render LIME Chart ─────────────────────────────── */
function renderLIME(limeData) {
  var container = g('limeChart');
  if (!container) return;
  container.innerHTML = '';

  var sorted = limeData.slice().sort(function(a, b) {
    return Math.abs(b.weight) - Math.abs(a.weight);
  }).slice(0, 10);

  var maxAbs = 0.001;
  sorted.forEach(function(item) {
    if (Math.abs(item.weight) > maxAbs) maxAbs = Math.abs(item.weight);
  });

  sorted.forEach(function(item) {
    var pct   = (Math.abs(item.weight) / maxAbs * 100).toFixed(1);
    var isPos = item.weight > 0;
    var color = isPos ? '#DC2626' : '#16A34A';
    var cls   = isPos ? 'lf-pos' : 'lf-neg';
    var sign  = isPos ? '+' : '';
    var label = item.feature.length > 42 ? item.feature.substring(0, 40) + '…' : item.feature;

    var row = document.createElement('div');
    row.className = 'lime-bar-row';
    row.innerHTML =
      '<div class="lime-bar-label">' + label + '</div>' +
      '<div class="lime-track">' +
        '<div class="lime-fill ' + cls + '" style="width:' + pct + '%"></div>' +
        '<span class="lime-val" style="color:' + color + '">' + sign + item.weight.toFixed(4) + '</span>' +
      '</div>';
    container.appendChild(row);
  });
}

/* ── Render Parameter Abnormal ─────────────────────── */
function renderAbnormal(abnormals) {
  var container = g('abnormalList');
  if (!container) return;

  if (!abnormals || abnormals.length === 0) {
    container.innerHTML =
      '<div class="text-center py-4 text-muted">' +
      '<i class="fa-solid fa-circle-check fa-2x text-success d-block mb-2"></i>' +
      'Semua parameter dalam batas normal</div>';
    return;
  }

  var html = '';
  abnormals.forEach(function(a) {
    var isHigh = a.status === 'tinggi';
    var cls   = isHigh ? 'ah' : 'al';
    var icon  = isHigh ? 'arrow-trend-up' : 'arrow-trend-down';
    var color = isHigh ? 'var(--danger)' : 'var(--info)';
    html +=
      '<div class="abnorm-row ' + cls + '">' +
        '<div><div class="fw-semibold small">' + a.label + '</div>' +
        '<div class="text-muted" style="font-size:.75rem">Normal: ' + a.normal + '</div></div>' +
        '<div class="text-end">' +
          '<div style="color:' + color + ';font-weight:700;font-size:.9rem">' +
            '<i class="fa-solid fa-' + icon + ' me-1"></i>' + a.value + ' ' + a.unit +
          '</div>' +
          '<div style="color:' + color + ';font-size:.72rem;font-weight:600">' + a.status.toUpperCase() + '</div>' +
        '</div>' +
      '</div>';
  });
  container.innerHTML = html;
}

/* ── Render Rekomendasi ────────────────────────────── */
function renderRekomendasi(rec) {
  var c = rec.color;

  var badge = g('riskBadge');
  if (badge) {
    badge.className = 'risk-badge rb-' + c;
    badge.innerHTML = '<i class="fa-solid fa-' + rec.icon + '"></i> Tingkat Risiko: ' + rec.level;
  }

  var recList = g('recList');
  if (recList) {
    recList.innerHTML = rec.rekomendasi.map(function(r) {
      return '<li>' + r + '</li>';
    }).join('');
  }

  var tbox = g('tindakBox');
  if (tbox) tbox.className = 'tindak-box tb-' + c;

  var tt = g('tindakText');
  if (tt) tt.textContent = rec.tindak_lanjut;

  var on = g('obatNote');
  if (on) on.textContent = rec.obat_note;
}

/* ══════════════════════════════════════════════════
   FUNGSI UTAMA PREDIKSI
   ══════════════════════════════════════════════════ */
function predict() {
  console.log('[SiMalaria] Tombol prediksi diklik');

  var data = getFormData();
  console.log('[SiMalaria] Data form:', data);

  // Validasi
  var missing = validateForm(data);
  if (missing) {
    var inp = g(missing);
    if (inp) { inp.classList.add('is-invalid'); inp.focus(); }
    alert('⚠️ Harap isi field: ' + missing.replace(/_/g, ' '));
    return;
  }

  // Bersihkan invalid state
  Object.keys(data).forEach(function(k) {
    var el = g(k); if (el) el.classList.remove('is-invalid');
  });

  // Sembunyikan hasil lama
  var rs = g('result-section');
  if (rs) rs.style.display = 'none';

  // Tampilkan loading
  showLoading();

  // Kirim ke backend
  fetch('/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  .then(function(resp) {
    console.log('[SiMalaria] Response status:', resp.status);
    return resp.json();
  })
  .then(function(result) {
    console.log('[SiMalaria] Result:', result);
    hideLoading();

    if (!result.success) {
      alert('❌ Error dari server: ' + (result.error || 'Unknown error'));
      return;
    }

    // Render hasil
    renderVerdict(result);
    renderLIME(result.lime);
    renderAbnormal(result.abnormal);
    renderRekomendasi(result.rekomendasi);

    // Tampilkan section hasil
    var rsEl = g('result-section');
    if (rsEl) {
      rsEl.style.display = '';
      setTimeout(function() {
        rsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 200);
    }
  })
  .catch(function(err) {
    hideLoading();
    console.error('[SiMalaria] Fetch error:', err);
    alert('❌ Gagal menghubungi server.\nPastikan Flask sudah berjalan di http://localhost:5000\nError: ' + err.message);
  });
}

/* ── Flash tombol ──────────────────────────────────── */
function flashBtn(id, addCls, removeCls) {
  var b = g(id);
  if (!b) return;
  b.classList.add(addCls);
  b.classList.remove(removeCls);
  setTimeout(function() {
    b.classList.remove(addCls);
    b.classList.add(removeCls);
  }, 700);
}

/* ══════════════════════════════════════════════════
   EVENT LISTENERS — dipasang setelah DOM siap
   ══════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', function() {
  console.log('[SiMalaria] DOM ready, memasang event listeners...');

  // ── Tombol utama prediksi ────────────────────────
  var btnPredict = g('btnPredict');
  if (btnPredict) {
    btnPredict.addEventListener('click', predict);
    console.log('[SiMalaria] ✅ btnPredict listener terpasang');
  } else {
    console.error('[SiMalaria] ❌ btnPredict TIDAK DITEMUKAN di DOM!');
  }

  // ── Contoh data positif ──────────────────────────
  var btnPos = g('btnSamplePos');
  if (btnPos) {
    btnPos.addEventListener('click', function() {
      fillForm(SAMPLES.positive);
      flashBtn('btnSamplePos', 'btn-success', 'btn-outline-success');
      console.log('[SiMalaria] Sample positif terisi');
    });
  }

  // ── Contoh data negatif ──────────────────────────
  var btnNeg = g('btnSampleNeg');
  if (btnNeg) {
    btnNeg.addEventListener('click', function() {
      fillForm(SAMPLES.negative);
      flashBtn('btnSampleNeg', 'btn-secondary', 'btn-outline-secondary');
      console.log('[SiMalaria] Sample negatif terisi');
    });
  }

  // ── Reset form ───────────────────────────────────
  var btnReset = g('btnReset');
  if (btnReset) {
    btnReset.addEventListener('click', function() {
      if (confirm('Reset semua data pasien?')) resetForm();
    });
  }

  // ── Pasien baru ──────────────────────────────────
  var btnNew = g('btnNewPatient');
  if (btnNew) {
    btnNew.addEventListener('click', function() {
      resetForm();
      setTimeout(function() {
        var sec = g('input-section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    });
  }

  // ── Enter key pada input ─────────────────────────
  document.querySelectorAll('.form-control').forEach(function(inp) {
    inp.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') { e.preventDefault(); predict(); }
      inp.classList.remove('is-invalid');
    });
  });

  // ── Smooth scroll navbar links ───────────────────
  document.querySelectorAll('a[href^="#"]').forEach(function(a) {
    a.addEventListener('click', function(e) {
      e.preventDefault();
      var target = document.querySelector(a.getAttribute('href'));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // ── Klik backdrop loading (failsafe) ─────────────
  var ov = g('loadingOverlay');
  if (ov) ov.addEventListener('click', hideLoading);

  console.log('[SiMalaria] ✅ Semua event listeners siap');
});

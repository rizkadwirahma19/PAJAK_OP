(function () {
  const $ = id => document.getElementById(id);
  const money = ['omzetLalu', 'omzet', 'hpp', 'biaya', 'lain', 'biayaLain', 'korPos', 'korNeg', 'rugi', 'finalLain', 'pph22', 'pph23', 'pph24', 'pph25', 'setor'];
  const selects = ['bentuk', 'tahun', 'skema'];
  const fields = [...money, ...selects, 'daftar', 'nama', 'alamat'];
  const fmt = n => (n < 0 ? '−' : '') + Math.round(Math.abs(n)).toLocaleString('id-ID');
  const rp = n => 'Rp' + fmt(n);
  const num = id => Number($(id).value.replace(/[^\d]/g, '')) || 0;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BATAS_FINAL = 4.8e9, BATAS_31E = 50e9;
  let last = '';

  /* Hak memakai PPh Final 0,5% (PP 55/2022 jo. PP 20/2026). Mengembalikan alasan bila tidak berhak. */
  function alasanTidakBerhak(bentuk, tahun, daftar, omzetLalu) {
    if (omzetLalu > BATAS_FINAL) return 'Peredaran bruto tahun sebelumnya melebihi Rp4,8 miliar.';
    if (bentuk === 'tbk') return 'Perseroan Terbuka tidak termasuk subjek PPh Final 0,5%.';
    if (!daftar) return 'Isi tahun terdaftar sebagai Wajib Pajak.';
    if (daftar > tahun) return 'Tahun terdaftar lebih besar daripada tahun pajak.';
    const lama = bentuk === 'pt' ? 3 : 4;
    const akhir = Math.max(daftar, 2018) + lama - 1;
    if (bentuk === 'perorangan') return tahun >= 2026 || tahun <= akhir ? '' : 'Jangka waktu tarif final sudah habis pada ' + akhir + '.';
    if (bentuk === 'koperasi') {
      if (tahun <= akhir) return '';
      if (daftar <= 2026 && akhir >= 2024 && akhir <= 2029 && tahun >= 2025 && tahun <= 2029) return '';
      return 'Jangka waktu 4 tahun pajak koperasi sudah habis.';
    }
    if (daftar > 2026) return 'PT, CV, firma, dan BUMDes yang terdaftar setelah PP 20/2026 tidak dapat memakai tarif final.';
    return tahun <= akhir ? '' : 'Jatah tarif final sudah habis pada tahun pajak ' + akhir + '.';
  }

  function calc() {
    const bentuk = $('bentuk').value, tahun = +$('tahun').value, skema = $('skema').value;
    const final = skema === 'final';
    document.querySelectorAll('.m-final').forEach(e => e.classList.toggle('hide', !final));
    document.querySelectorAll('.m-umum').forEach(e => e.classList.toggle('hide', final));

    const omzet = num('omzet'), hpp = num('hpp'), biaya = num('biaya'), lain = num('lain'), biayaLain = num('biayaLain');
    const finalLain = num('finalLain');
    const bruto = omzet + lain + finalLain;
    const labaKom = omzet - hpp - biaya + lain - biayaLain;
    const korPos = num('korPos'), korNeg = num('korNeg');
    const neto = labaKom + korPos - korNeg;
    const rugi = final ? 0 : Math.min(num('rugi'), Math.max(0, neto));
    const pkp = final ? 0 : Math.floor(Math.max(0, neto - rugi) / 1000) * 1000;

    const w = [];
    let layers = [], tu = 0, skemaNama = '';
    if (final) {
      const alasan = alasanTidakBerhak(bentuk, tahun, num('daftar'), num('omzetLalu'));
      tu = alasan ? 0 : omzet * 0.005;
      skemaNama = 'PPh Final 0,5%';
      if (alasan) w.push('Tidak berhak memakai PPh Final 0,5%: ' + alasan + ' Pilih skema tarif umum.');
      else layers = [{ tarif: 0.005, label: 'Omzet usaha', dasar: omzet, pajak: tu, porsi: omzet ? 1 : 0 }];
    } else if (skema === 'tbk') {
      tu = pkp * 0.19;
      skemaNama = 'Perseroan Terbuka 19%';
      layers = [{ tarif: 0.19, label: 'Seluruh PKP', dasar: pkp, pajak: tu, porsi: pkp ? 1 : 0 }];
      if (bentuk !== 'tbk') w.push('Tarif 19% hanya untuk Perseroan Terbuka yang memenuhi syarat.');
    } else {
      let fasilitas = 0;
      if (bruto <= BATAS_FINAL) fasilitas = pkp;
      else if (bruto <= BATAS_31E) fasilitas = pkp * BATAS_FINAL / bruto;
      const sisa = pkp - fasilitas;
      tu = fasilitas * 0.11 + sisa * 0.22;
      skemaNama = fasilitas > 0 ? 'Tarif 22% dengan fasilitas Pasal 31E' : 'Tarif umum 22%';
      layers = [
        { tarif: 0.11, label: 'Fasilitas Pasal 31E', dasar: fasilitas, pajak: fasilitas * 0.11, porsi: pkp ? fasilitas / pkp : 0 },
        { tarif: 0.22, label: 'Tanpa fasilitas', dasar: sisa, pajak: sisa * 0.22, porsi: pkp ? sisa / pkp : 0 }
      ];
    }
    tu = Math.round(tu);

    const k22 = num('pph22'), k23 = num('pph23'), k24 = num('pph24'), k25 = num('pph25');
    const kredit = final ? num('setor') : k22 + k23 + k24 + k25;
    const kb = tu - kredit;
    const angsuran = final ? 0 : Math.max(0, Math.floor((tu - k22 - k23 - k24) / 12));
    const status = kb > 0 ? 'KURANG BAYAR' : kb < 0 ? 'LEBIH BAYAR' : 'NIHIL';
    const kbLabel = final ? (kb < 0 ? 'Lebih setor' : 'Kurang setor')
      : kb > 0 ? 'Kurang bayar (PPh 29)' : kb < 0 ? 'Lebih bayar (PPh 28A)' : 'Kurang / lebih bayar';
    const dasarEff = final ? omzet : pkp;

    $('skemaTxt').textContent = skemaNama;
    $('labaKom').textContent = fmt(labaKom);
    $('netoFis').textContent = fmt(neto - rugi);
    $('rJudul').textContent = 'PPh Badan terutang · ' + skemaNama;
    $('rTerutang').textContent = rp(tu);
    $('rNetoLbl').textContent = final ? 'Peredaran bruto usaha' : 'Laba neto fiskal';
    $('rNeto').textContent = fmt(final ? omzet : neto);
    $('rRugi').textContent = fmt(rugi);
    $('rPkpLbl').textContent = final ? 'Dasar pengenaan pajak' : 'Penghasilan Kena Pajak';
    $('rPkp').textContent = fmt(dasarEff);
    $('rEff').textContent = (dasarEff > 0 ? tu / dasarEff * 100 : 0).toFixed(2).replace('.', ',') + '%';
    $('rKredit').textContent = fmt(kredit);
    $('rKBLbl').textContent = kbLabel;
    $('rKB').textContent = fmt(Math.abs(kb));
    const cls = 'stat' + (kb > 0 ? '' : kb < 0 ? ' lb' : ' ni');
    $('rStat').className = cls; $('rStat').textContent = status;
    $('mStat').className = cls; $('mStat').textContent = status;
    $('mTu').textContent = rp(tu);
    $('r25').textContent = fmt(angsuran);
    $('layers').innerHTML = layers.map(l => `<div class="ly"><span>${String(l.tarif * 100).replace('.', ',')}%</span><div><div class="bar"><i style="width:${(l.porsi * 100).toFixed(1)}%"></i></div><small style="color:var(--mute)">${l.label} · ${fmt(l.dasar)}</small></div><b>${fmt(l.pajak)}</b></div>`).join('')
      || '<p class="note">Tidak ada lapisan untuk ditampilkan.</p>';

    const rows = [
      ['1', 'Peredaran bruto usaha', omzet],
      ['2', 'Harga pokok penjualan', hpp],
      ['3', 'Biaya usaha', biaya],
      ['4', 'Penghasilan luar usaha (non-final)', lain],
      ['5', 'Biaya luar usaha', biayaLain],
      ['6', 'Laba neto komersial (1−2−3+4−5)', labaKom, 'tot']
    ];
    if (!final) rows.push(
      ['7', 'Koreksi fiskal positif', korPos],
      ['8', 'Koreksi fiskal negatif', korNeg],
      ['9', 'Laba neto fiskal (6+7−8)', neto],
      ['10', 'Kompensasi kerugian', rugi],
      ['11', 'Penghasilan Kena Pajak (dibulatkan ke bawah)', pkp],
      ['12', 'PPh terutang', tu, 'tot'],
      ['13', 'Kredit pajak PPh 22, 23, 24', k22 + k23 + k24],
      ['14', 'PPh 25 yang dibayar sendiri', k25],
      ['15', kb > 0 ? 'PPh kurang dibayar (PPh 29)' : kb < 0 ? 'PPh lebih dibayar (PPh 28A)' : 'PPh kurang/lebih bayar', Math.abs(kb), 'tot'],
      ['16', 'Angsuran PPh 25 tahun pajak berikutnya per bulan', angsuran]
    );
    else rows.push(
      ['7', 'PPh Final 0,5% terutang', tu, 'tot'],
      ['8', 'PPh final sudah disetor/dipotong', kredit],
      ['9', kbLabel, Math.abs(kb), 'tot']
    );
    rows.push(['L', 'Lampiran: penghasilan final lain & bukan objek (bruto)', finalLain, 'sub']);
    $('tbl').tBodies[0].innerHTML = rows.map(r => `<tr class="${r[3] || ''}"><td>${r[0]}</td><td>${esc(r[1])}</td><td class="n">${fmt(r[2])}</td></tr>`).join('');

    if (!final && neto < 0) w.push('Terjadi rugi fiskal ' + rp(-neto) + '. Dapat dikompensasikan maksimal 5 tahun ke depan.');
    if (bentuk === 'tbk' && skema === 'umum') w.push('Bila syarat saham publik minimal 40% terpenuhi, pilih skema Perseroan Terbuka 19%.');
    $('warns').innerHTML = w.map(t => `<div class="warn">${esc(t)}</div>`).join('');

    last = [`RINGKASAN PPh BADAN — Tahun Pajak ${tahun}`, `Nama: ${$('nama').value || '-'}`, `Alamat: ${$('alamat').value || '-'}`, `Bentuk: ${$('bentuk').selectedOptions[0].text}`, `Skema: ${skemaNama}`,
      ...rows.map(r => `${r[0]}. ${r[1]}: Rp${fmt(r[2])}`), `Status: ${status}`, ...w.map(t => 'Catatan: ' + t)].join('\n');
    $('copied').textContent = '';
    try { localStorage.setItem('pphbadan', JSON.stringify(Object.fromEntries(fields.map(k => [k, $(k).value])))); } catch (e) {}
  }

  const KOSONG = { bentuk: 'pt', tahun: '2026', skema: 'umum' };
  const CONTOH = {
    kecil: { omzet: 3e9, hpp: 1.8e9, biaya: 700e6, korPos: 50e6, pph23: 10e6, pph25: 36e6 },
    menengah: { omzet: 30e9, hpp: 18e9, biaya: 8e9, lain: 200e6, korPos: 300e6, pph22: 50e6, pph23: 120e6, pph25: 600e6 },
    koperasi: { bentuk: 'koperasi', skema: 'final', daftar: '2023', omzetLalu: 2e9, omzet: 2.4e9, hpp: 1.6e9, biaya: 500e6, setor: 11e6 }
  };
  function isi(data) {
    const o = Object.assign({}, KOSONG, data);
    fields.forEach(k => { $(k).value = o[k] == null || o[k] === '' ? '' : money.includes(k) && typeof o[k] === 'number' ? fmt(o[k]) : o[k]; });
    calc();
  }

  document.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => isi({ ...CONTOH[b.dataset.p], nama: $('nama').value, alamat: $('alamat').value })));
  $('reset').addEventListener('click', () => isi({}));
  money.forEach(id => {
    const e = $(id);
    e.addEventListener('input', calc);
    e.addEventListener('blur', () => { if (e.value.trim() !== '') e.value = fmt(num(id)); });
  });
  [...selects, 'daftar', 'nama', 'alamat'].forEach(id => $(id).addEventListener('input', calc));

  function salinLama(teks) {
    const t = document.createElement('textarea');
    t.value = teks; document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) throw new Error('gagal');
  }
  $('copy').addEventListener('click', async () => {
    try {
      try { await navigator.clipboard.writeText(last); } catch (e) { salinLama(last); }
      $('copied').textContent = 'Tersalin.';
    } catch (e) { $('copied').textContent = 'Gagal menyalin; blok tabel lalu salin manual.'; }
  });

  const TABS = ['data', 'hasil', 'rincian', 'info'];
  function go(t, push) {
    if (!TABS.includes(t)) t = 'data';
    document.body.dataset.tab = t;
    document.querySelectorAll('[data-pane]').forEach(e => e.classList.toggle('on', e.dataset.pane === t));
    document.querySelectorAll('.nav [data-go]').forEach(b => { if (b.dataset.go === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (push && location.hash !== '#' + t) location.hash = t;
    if (push) window.scrollTo(0, 0);
    document.querySelector('.mini').style.visibility = t === 'hasil' ? 'hidden' : 'visible';
  }
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go, true)));
  addEventListener('hashchange', () => go(location.hash.slice(1)));
  go(location.hash.slice(1));

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('pphbadan') || 'null'); } catch (e) {}
  isi(saved && saved.skema ? saved : CONTOH.menengah);
})();

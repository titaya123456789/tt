/* =====================================================
   SMART PILL COUNTER - FLOW HELPER (ใช้ร่วมกันทุกหน้า)
   -----------------------------------------------------
   spc_mode (localStorage) = โหมดที่เลือกจาก "Select Mode"
     - มีค่า  -> Flow 2 (มาจาก Select Mode)
                 กด Start / New Count แล้วไปหน้านับทันที ไม่มี pop-up
     - ไม่มี  -> Flow 1 (มาจากเลือกผู้ป่วยในหน้า Home)
                 กด New Count แล้วมี pop-up ให้เลือก Real-Time / Photo

   วิธีใช้ในแต่ละหน้า:
     <script src="flow.js"></script>
     - home.html (เลือกผู้ป่วย)  : spcClearMode() แล้วไป existing-patient-detail.html
     - home.html (Select Mode)   : spcSetMode('realtime' | 'photo') แล้วไป patient.html
     - ปุ่ม New Count / Start    : spcNewCount(document.querySelector('.app'))
   ===================================================== */
(function () {
  const KEY = 'spc_mode';

  /* ★ แก้ชื่อไฟล์หน้านับเม็ดยาของคุณที่นี่ที่เดียว ★ */
  const PAGES = {
    realtime: 'realtime.html',
    photo:    'photo-counting.html'
  };

  window.spcGetMode = function () {
    try { const m = localStorage.getItem(KEY); return PAGES[m] ? m : null; } catch { return null; }
  };
  window.spcSetMode = function (m) {
    try { if (PAGES[m]) localStorage.setItem(KEY, m); } catch {}
  };
  window.spcClearMode = function () {
    try { localStorage.removeItem(KEY); } catch {}
  };
  window.spcStartMode = function (m) {
    if (PAGES[m]) location.href = PAGES[m];
  };

  /* ---------- Pop-up เลือกโหมด (แสดงภายในกรอบแอพ) ---------- */
  const css = `
  .spc-overlay{position:absolute;inset:0;z-index:60;background:rgba(21,52,97,.4);display:flex;align-items:flex-end}
  .spc-sheet{width:100%;padding:24px 24px 30px;background:#fff;border-radius:32px 32px 0 0;
    box-shadow:0 -10px 30px rgba(21,52,97,.18);text-align:center;color:#153461;font-family:inherit}
  .spc-sheet h3{font-size:22px;font-weight:700}
  .spc-sheet p{margin:6px 0 18px;font-size:15px;opacity:.7}
  .spc-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  .spc-grid button{display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 8px;border:0;cursor:pointer;
    border-radius:20px;background:linear-gradient(180deg,#1e56a0,#153461);color:#fff;
    font-family:inherit;font-size:17px;font-weight:600;
    box-shadow:0 8px 18px rgba(21,52,97,.25)}
  .spc-grid button:active{transform:scale(.97)}
  .spc-grid img{width:56px;height:56px;object-fit:contain}
  .spc-cancel{margin-top:16px;width:100%;height:50px;border:0;border-radius:999px;cursor:pointer;
    background:rgba(30,86,160,.2);color:#1e56a0;font-weight:700;font-size:17px;font-family:inherit}
  .spc-sheet button:focus-visible{outline:3px solid #1e56a0;outline-offset:2px}`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  window.spcChooseMode = function (screenEl, onPick) {
    if (!screenEl || screenEl.querySelector('.spc-overlay')) return;
    const ov = document.createElement('div');
    ov.className = 'spc-overlay';
    ov.innerHTML = `
      <div class="spc-sheet" role="dialog" aria-labelledby="spcTitle">
        <h3 id="spcTitle">Select Mode</h3>
        <p>Choose how you want to count pills</p>
        <div class="spc-grid">
          <button type="button" data-mode="realtime"><img src="img/camera icon4.png" alt="">Real-Time</button>
          <button type="button" data-mode="photo"><img src="img/photo icon3.png" alt="">Photo</button>
        </div>
        <button type="button" class="spc-cancel">Cancel</button>
      </div>`;
    const onKey = e => { if (e.key === 'Escape') close(); };
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('.spc-cancel')) return close();
      const b = e.target.closest('[data-mode]');
      if (b) { close(); onPick(b.dataset.mode); }
    });
    document.addEventListener('keydown', onKey);
    screenEl.appendChild(ov);
  };

  /* ---------- ปุ่ม New Count / Start (ใช้ร่วมกันทุกหน้า) ----------
     มีโหมดอยู่แล้ว (Flow 2)  -> ไปหน้านับทันที ไม่มี pop-up
     ไม่มีโหมด (Flow 1)      -> pop-up เลือกโหมด แล้วไปหน้านับ
     โหมดที่เลือกจาก pop-up ไม่ถูกบันทึก */
  window.spcNewCount = function (screenEl) {
    const m = window.spcGetMode();
    if (m) return window.spcStartMode(m);
    window.spcChooseMode(screenEl, window.spcStartMode);
  };
})();
window.WebComic = window.WebComic || {};

window.WebComic.PrintGuide = (() => {
  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isCodeExpired(expireDateStr) {
    if (!expireDateStr) return false;
    const parsed = new Date(String(expireDateStr).replace(/\//g, '-'));
    if (Number.isNaN(parsed.getTime())) return false;
    return Date.now() > parsed.getTime();
  }

  function buildPrintSheetUrl(sevenEleven) {
    const params = new URLSearchParams();
    if (sevenEleven.coverCode) {
      params.set('cover_code', String(sevenEleven.coverCode));
    }
    if (Array.isArray(sevenEleven.bodyCodes)) {
      sevenEleven.bodyCodes.forEach((code) => {
        params.append('body_codes[]', String(code));
      });
    }
    return `print-sheet.html?${params.toString()}`;
  }

  function renderSevenElevenContent(sevenEleven) {
    if (!sevenEleven || Number(sevenEleven.enabled) !== 1) return '';

    const expired = isCodeExpired(sevenEleven.expireDate);
    if (expired) {
      return `
        <p class="print-expired-msg">コードの有効期限が切れています（期限：${escapeHTML(sevenEleven.expireDate || '')}）</p>
      `;
    }

    const bodyCodes = Array.isArray(sevenEleven.bodyCodes) ? sevenEleven.bodyCodes : [];
    const sheetUrl = buildPrintSheetUrl(sevenEleven);

    return `
      ${sevenEleven.expireDate ? `<p class="print-expire-badge">有効期限：${escapeHTML(sevenEleven.expireDate)} まで</p>` : ''}
      <ul class="print-code-list">
        ${sevenEleven.coverCode ? `
          <li class="print-code-item">
            <span>表紙用 予約番号</span>
            <span class="print-code-value">${escapeHTML(sevenEleven.coverCode)}</span>
          </li>
        ` : ''}
        ${bodyCodes.map((code, idx) => `
          <li class="print-code-item">
            <span>本文用 予約番号${bodyCodes.length > 1 ? ` (${idx + 1})` : ''}</span>
            <span class="print-code-value">${escapeHTML(code)}</span>
          </li>
        `).join('')}
      </ul>
      <a href="${escapeHTML(sheetUrl)}" target="_blank" rel="noopener" class="print-sheet-link">
        📄 A4操作手順シート（予約番号入り）を表示・印刷する
      </a>
    `;
  }

  function renderPdfContent(allowPdf, pdfFiles) {
    if (Number(allowPdf) !== 1 || !pdfFiles) return '';

    const bodies = Array.isArray(pdfFiles.bodies) ? pdfFiles.bodies : [];
    if (!pdfFiles.cover && bodies.length === 0) return '';

    return `
      <p class="print-pdf-desc">下記より表紙・本文のPDFファイルをダウンロードし、各コンビニのネットワークプリントまたは自宅プリンタで印刷してください。</p>
      <ul class="print-pdf-list">
        ${pdfFiles.cover ? `
          <li>
            <a href="${escapeHTML(pdfFiles.cover)}" target="_blank" rel="noopener" class="print-pdf-link">
              <span>表紙用 PDFファイル</span>
              <span>⬇ ダウンロード</span>
            </a>
          </li>
        ` : ''}
        ${bodies.map((item, idx) => `
          <li>
            <a href="${escapeHTML(item.url)}" target="_blank" rel="noopener" class="print-pdf-link">
              <span>${escapeHTML(item.label || `本文用 PDF (${idx + 1})`)}</span>
              <span>⬇ ダウンロード</span>
            </a>
          </li>
        `).join('')}
      </ul>
    `;
  }

  async function openModal() {
    if (window.WebComic.Viewer?.exitFullscreenIfActive) {
      await window.WebComic.Viewer.exitFullscreenIfActive();
    }
    const backdrop = document.getElementById('printModalBackdrop');
    if (backdrop) backdrop.removeAttribute('hidden');
  }

  function closeModal() {
    const backdrop = document.getElementById('printModalBackdrop');
    if (backdrop) backdrop.setAttribute('hidden', '');
  }

  function setup(statusCode, printData) {
    if (Number(statusCode) !== 3 || !printData) return;

    const allowPdf = Number(printData.allowPdf ?? 0);
    const sevenEnabled = Number(printData.sevenEleven?.enabled ?? 0);
    if (allowPdf !== 1 && sevenEnabled !== 1) return;

    const sevenHTML = renderSevenElevenContent(printData.sevenEleven);
    const pdfHTML = renderPdfContent(allowPdf, printData.pdfFiles);
    if (!sevenHTML && !pdfHTML) return;

    // 入り口ボタンの生成（エンドカード＆作品情報アクションバー）
    const endCardSlot = document.getElementById('endCardPrintAction');
    if (endCardSlot) {
      endCardSlot.innerHTML = '<button type="button" class="btn-print-end" id="btnOpenPrintFromEnd">🖨 この作品をコンビニ・自宅で印刷する</button>';
      endCardSlot.removeAttribute('hidden');
      document.getElementById('btnOpenPrintFromEnd')?.addEventListener('click', openModal);
    }

    const actionSlot = document.getElementById('actionPrintSlot');
    if (actionSlot) {
      actionSlot.innerHTML = '<button type="button" class="print-action-btn" id="btnOpenPrintFromAction">🖨 印刷する</button>';
      actionSlot.removeAttribute('hidden');
      document.getElementById('btnOpenPrintFromAction')?.addEventListener('click', openModal);
    }

    // 両方有効な場合はタブバーを生成、片方のみの場合はシングル表示
    const hasBoth = Boolean(sevenHTML && pdfHTML);
    const tabBarHTML = hasBoth ? `
      <div class="print-tab-bar" role="tablist">
        <button type="button" class="print-tab-btn is-active" role="tab" aria-selected="true" data-print-tab="seven">
          セブン-イレブン
        </button>
        <button type="button" class="print-tab-btn" role="tab" aria-selected="false" data-print-tab="other">
          ローソン・ファミマ他 ／ 自宅
        </button>
      </div>
    ` : '';

    const bodyHTML = hasBoth ? `
      <div class="print-tab-panel" id="printTabPanelSeven">${sevenHTML}</div>
      <div class="print-tab-panel" id="printTabPanelOther" hidden>${pdfHTML}</div>
    ` : (sevenHTML ? `
      <div class="print-section-block">
        <h3 class="print-section-heading">セブン-イレブン マルチコピー機で印刷</h3>
        ${sevenHTML}
      </div>
    ` : `
      <div class="print-section-block">
        <h3 class="print-section-heading">ローソン・ファミマ・ポプラ・ミニストップ ／ 自宅プリンタ</h3>
        ${pdfHTML}
      </div>
    `);

    const modalMount = document.getElementById('printGuideModalMount');
    if (modalMount) {
      modalMount.innerHTML = `
        <div class="print-modal-backdrop" id="printModalBackdrop" hidden>
          <div class="print-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="printModalTitle">
            <div class="print-modal-header">
              <h2 class="print-modal-title" id="printModalTitle">🖨 この作品の印刷方法</h2>
              <button type="button" class="print-modal-close" id="btnClosePrintModal" aria-label="閉じる">×</button>
            </div>
            ${tabBarHTML}
            <div class="print-modal-body">
              ${bodyHTML}
            </div>
          </div>
        </div>
      `;

      document.getElementById('btnClosePrintModal')?.addEventListener('click', closeModal);
      document.getElementById('printModalBackdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'printModalBackdrop') closeModal();
      });

      // タブ切り替えイベント
      if (hasBoth) {
        const tabBtns = modalMount.querySelectorAll('[data-print-tab]');
        const panelSeven = document.getElementById('printTabPanelSeven');
        const panelOther = document.getElementById('printTabPanelOther');

        tabBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-print-tab');
            tabBtns.forEach((b) => {
              const active = b === btn;
              b.classList.toggle('is-active', active);
              b.setAttribute('aria-selected', active ? 'true' : 'false');
            });
            if (target === 'seven') {
              panelSeven?.removeAttribute('hidden');
              panelOther?.setAttribute('hidden', '');
            } else {
              panelSeven?.setAttribute('hidden', '');
              panelOther?.removeAttribute('hidden');
            }
          });
        });
      }
    }
  }

  return { setup };
})();
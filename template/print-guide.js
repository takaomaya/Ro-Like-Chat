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

  // 有効期限切れかどうかを判定（現在時刻 > expireDate なら期限切れ）
  function isCodeExpired(expireDateStr) {
    if (!expireDateStr) return false;
    const parsed = new Date(String(expireDateStr).replace(/\//g, '-'));
    if (Number.isNaN(parsed.getTime())) return false;
    return Date.now() > parsed.getTime();
  }

  // A4手順シートページへ引き渡すGETパラメータ付きURLを生成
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

  function renderSevenElevenSection(sevenEleven) {
    if (!sevenEleven || Number(sevenEleven.enabled) !== 1) return '';

    const expired = isCodeExpired(sevenEleven.expireDate);
    if (expired) {
      return `
        <div class="print-section-block">
          <h3 class="print-section-heading">セブン-イレブン マルチコピー機で印刷</h3>
          <p class="print-expired-msg">コードの有効期限が切れています（期限：${escapeHTML(sevenEleven.expireDate || '')}）</p>
        </div>
      `;
    }

    const bodyCodes = Array.isArray(sevenEleven.bodyCodes) ? sevenEleven.bodyCodes : [];
    const sheetUrl = buildPrintSheetUrl(sevenEleven);

    return `
      <div class="print-section-block">
        <h3 class="print-section-heading">セブン-イレブン マルチコピー機で印刷</h3>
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
      </div>
    `;
  }

  function renderPdfSection(allowPdf, pdfFiles) {
    if (Number(allowPdf) !== 1 || !pdfFiles) return '';

    const bodies = Array.isArray(pdfFiles.bodies) ? pdfFiles.bodies : [];
    if (!pdfFiles.cover && bodies.length === 0) return '';

    return `
      <div class="print-section-block">
        <h3 class="print-section-heading">ローソン・ファミマ・ポプラ・ミニストップ ／ 自宅プリンタ</h3>
        <p class="print-pdf-desc">下記より表紙・本文のPDFファイルをダウンロードして印刷してください。</p>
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
      </div>
    `;
  }

  async function openModal() {
    // 全画面表示中の場合は、先に全画面を解除しないとモーダルが描画されないため解除する
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch (err) {
        console.warn('全画面解除エラー:', err);
      }
    }

    const backdrop = document.getElementById('printModalBackdrop');
    if (backdrop) backdrop.removeAttribute('hidden');

  }

  function closeModal() {
    const backdrop = document.getElementById('printModalBackdrop');
    if (backdrop) backdrop.setAttribute('hidden', '');
  }

  function setup(statusCode, printData) {
    // 校了状態（status === 3）以外は表示しない
    if (Number(statusCode) !== 3 || !printData) return;

    const allowPdf = Number(printData.allowPdf ?? 0);
    const sevenEnabled = Number(printData.sevenEleven?.enabled ?? 0);

    // 両方オフ（手売り専用など）の場合はボタン自体を出さない
    if (allowPdf !== 1 && sevenEnabled !== 1) return;

    const sevenHTML = renderSevenElevenSection(printData.sevenEleven);
    const pdfHTML = renderPdfSection(allowPdf, printData.pdfFiles);
    if (!sevenHTML && !pdfHTML) return;

    // 1. エンドカード側の入り口ボタンを生成
    const endCardSlot = document.getElementById('endCardPrintAction');
    if (endCardSlot) {
      endCardSlot.innerHTML = '<button type="button" class="btn-print-end" id="btnOpenPrintFromEnd">🖨 この作品をコンビニ・自宅で印刷する</button>';
      endCardSlot.removeAttribute('hidden');
      document.getElementById('btnOpenPrintFromEnd')?.addEventListener('click', openModal);
    }

    // 2. 作品情報アクションバー側の入り口ボタンを生成
    const actionSlot = document.getElementById('actionPrintSlot');
    if (actionSlot) {
      actionSlot.innerHTML = '<button type="button" class="print-action-btn" id="btnOpenPrintFromAction">🖨 印刷する</button>';
      actionSlot.removeAttribute('hidden');
      document.getElementById('btnOpenPrintFromAction')?.addEventListener('click', openModal);
    }

    // 3. モーダルウィンドウをマウント
    const modalMount = document.getElementById('printGuideModalMount');
    if (modalMount) {
      modalMount.innerHTML = `
        <div class="print-modal-backdrop" id="printModalBackdrop" hidden>
          <div class="print-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="printModalTitle">
            <div class="print-modal-header">
              <h2 class="print-modal-title" id="printModalTitle">🖨 この作品の印刷方法</h2>
              <button type="button" class="print-modal-close" id="btnClosePrintModal" aria-label="閉じる">×</button>
            </div>
            <div class="print-modal-body">
              ${sevenHTML}
              ${pdfHTML}
            </div>
          </div>
        </div>
      `;

      document.getElementById('btnClosePrintModal')?.addEventListener('click', closeModal);
      document.getElementById('printModalBackdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'printModalBackdrop') closeModal();
      });
    }
  }

  return { setup };
})();

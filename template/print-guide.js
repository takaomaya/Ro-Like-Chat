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
        <p class="rounded border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5 text-[0.85rem] font-bold text-[#dc2626]">コードの有効期限が切れています（期限：${escapeHTML(sevenEleven.expireDate || '')}）</p>
      `;
    }

    const bodyCodes = Array.isArray(sevenEleven.bodyCodes) ? sevenEleven.bodyCodes : [];
    const sheetUrl = buildPrintSheetUrl(sevenEleven);

    return `
      ${sevenEleven.expireDate ? `<p class="mb-2.5 inline-block rounded bg-[#f3f4f6] px-2 py-0.5 text-[0.78rem] font-bold text-[#374151]">有効期限：${escapeHTML(sevenEleven.expireDate)} まで</p>` : ''}
      <ul class="mb-3 flex list-none flex-col gap-2">
        ${sevenEleven.coverCode ? `
          <li class="flex items-center justify-between rounded border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[0.85rem]">
            <span>表紙用 予約番号</span>
            <span class="font-mono text-[1.05rem] font-bold tracking-[0.08em] text-[#111111]">${escapeHTML(sevenEleven.coverCode)}</span>
          </li>
        ` : ''}
        ${bodyCodes.map((code, idx) => `
          <li class="flex items-center justify-between rounded border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[0.85rem]">
            <span>本文用 予約番号${bodyCodes.length > 1 ? ` (${idx + 1})` : ''}</span>
            <span class="font-mono text-[1.05rem] font-bold tracking-[0.08em] text-[#111111]">${escapeHTML(code)}</span>
          </li>
        `).join('')}
      </ul>
      <a href="${escapeHTML(sheetUrl)}" target="_blank" rel="noopener" class="inline-block w-full rounded border border-[#d1d5db] bg-[#f3f4f6] px-3 py-2 text-center text-[0.8rem] font-bold text-[#1f2937] no-underline hover:bg-[#e5e7eb]">
        📄 A4操作手順シート（予約番号入り）を表示・印刷する
      </a>
    `;
  }

  function renderPdfContent(allowPdf, pdfFiles) {
    if (Number(allowPdf) !== 1 || !pdfFiles) return '';

    const bodies = Array.isArray(pdfFiles.bodies) ? pdfFiles.bodies : [];
    if (!pdfFiles.cover && bodies.length === 0) return '';

    return `
      <p class="mb-2.5 text-[0.8rem] text-[#666666]">下記より表紙・本文のPDFファイルをダウンロードし、各コンビニのネットワークプリントまたは自宅プリンタで印刷してください。</p>
      <ul class="flex list-none flex-col gap-2">
        ${pdfFiles.cover ? `
          <li>
            <a href="${escapeHTML(pdfFiles.cover)}" target="_blank" rel="noopener" class="flex items-center justify-between rounded border border-[#bfdbfe] bg-[#eff6ff] px-3 py-[9px] text-[0.85rem] font-bold text-[#1d4ed8] no-underline hover:bg-[#dbeafe]">
              <span>表紙用 PDFファイル</span>
              <span>⬇ ダウンロード</span>
            </a>
          </li>
        ` : ''}
        ${bodies.map((item, idx) => `
          <li>
            <a href="${escapeHTML(item.url)}" target="_blank" rel="noopener" class="flex items-center justify-between rounded border border-[#bfdbfe] bg-[#eff6ff] px-3 py-[9px] text-[0.85rem] font-bold text-[#1d4ed8] no-underline hover:bg-[#dbeafe]">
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
    window.WebComic.Actions?.updatePrintedUI?.();
    const backdrop = document.getElementById('printModalBackdrop');
    if (backdrop) backdrop.removeAttribute('hidden');
  }

  function closeModal() {
    const backdrop = document.getElementById('printModalBackdrop');
    if (backdrop) backdrop.setAttribute('hidden', '');
  }

  function resolveInitialCount(fallbackCount) {
    const actionCount = window.WebComic.Actions?.getPrintCount?.();
    if (typeof actionCount === 'number' && !Number.isNaN(actionCount)) {
      return Math.max(0, actionCount);
    }
    const parsed = Number(fallbackCount);
    return !Number.isNaN(parsed) && parsed >= 0 ? parsed : 0;
  }

  function renderActionBarControls(fallbackCount) {
    const initialCount = resolveInitialCount(fallbackCount);
    const actionSlot = document.getElementById('actionPrintSlot');
    if (actionSlot) {
      actionSlot.className = 'min-w-0 flex-1 md:flex-initial';
      actionSlot.innerHTML = `
        <span class="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded border border-[#e5e7eb] bg-[#f9fafb] px-2.5 py-1.5 text-[0.78rem] font-bold text-[#4b5563] md:w-auto md:justify-start" id="actionPrintCountBadge">
          <span>印刷した人</span>
          <span class="font-mono text-[0.85rem] text-[#111827]" id="actionPrintCountText">${initialCount}</span>
          <span>人</span>
        </span>
      `;
      actionSlot.removeAttribute('hidden');
    }

    const shareBtn = document.getElementById('btnShareFromAction');
    const rightGroup = shareBtn?.parentElement;
    if (shareBtn && rightGroup) {
      let printBtn = document.getElementById('btnOpenPrintFromAction');
      if (!printBtn) {
        printBtn = document.createElement('button');
        printBtn.type = 'button';
        printBtn.id = 'btnOpenPrintFromAction';
        printBtn.className = 'inline-flex w-full cursor-pointer items-center justify-center gap-[5px] rounded border-[1.5px] border-[#f59e0b] bg-[#fffbeb] px-3 py-1.5 text-[0.82rem] font-bold text-[#b45309] transition-colors duration-200 hover:bg-[#fef3c7] md:w-auto';
        printBtn.textContent = '🖨 このコピー誌を印刷する';
        printBtn.addEventListener('click', openModal);
      }
      if (printBtn.nextElementSibling !== shareBtn) {
        rightGroup.insertBefore(printBtn, shareBtn);
      }
    }

    window.WebComic.Actions?.updatePrintedUI?.();
  }

  function setup(statusCode, printData, fallbackCount = 0) {
    if (Number(statusCode) !== 3 || !printData) return;

    const allowPdf = Number(printData.allowPdf ?? 0);
    const sevenEnabled = Number(printData.sevenEleven?.enabled ?? 0);
    if (allowPdf !== 1 && sevenEnabled !== 1) return;

    const sevenHTML = renderSevenElevenContent(printData.sevenEleven);
    const pdfHTML = renderPdfContent(allowPdf, printData.pdfFiles);
    if (!sevenHTML && !pdfHTML) return;

    const endCardSlot = document.getElementById('endCardPrintAction');
    if (endCardSlot) {
      endCardSlot.innerHTML = '<button type="button" class="w-full cursor-pointer rounded-[6px] border border-[#f59e0b] bg-[#b45309] px-3 py-2.5 text-[0.82rem] font-bold text-white transition-opacity duration-200 hover:opacity-88" id="btnOpenPrintFromEnd">🖨 この作品をコンビニ・自宅で印刷する</button>';
      endCardSlot.removeAttribute('hidden');
      document.getElementById('btnOpenPrintFromEnd')?.addEventListener('click', openModal);
    }

    const resolvedFallback = printData.printCount ?? fallbackCount;
    renderActionBarControls(resolvedFallback);

    const hasBoth = Boolean(sevenHTML && pdfHTML);
    const tabBarHTML = hasBoth ? `
      <div class="flex gap-1 border-b border-[#e0e0e0] bg-[#f4f4f6] px-3" role="tablist">
        <button type="button" class="print-tab-btn is-active flex-1 cursor-pointer border-0 border-b-[3px] border-transparent bg-transparent px-2.5 py-[11px] text-[0.85rem] font-bold text-[#666666] transition-[color,border-color,background-color] duration-150 hover:bg-black/3 hover:text-[#222222]" role="tab" aria-selected="true" data-print-tab="seven">
          セブン-イレブン
        </button>
        <button type="button" class="print-tab-btn flex-1 cursor-pointer border-0 border-b-[3px] border-transparent bg-transparent px-2.5 py-[11px] text-[0.85rem] font-bold text-[#666666] transition-[color,border-color,background-color] duration-150 hover:bg-black/3 hover:text-[#222222]" role="tab" aria-selected="false" data-print-tab="other">
          ローソン・ファミマ他 ／ 自宅
        </button>
      </div>
    ` : '';

    const bodyHTML = hasBoth ? `
      <div id="printTabPanelSeven">${sevenHTML}</div>
      <div id="printTabPanelOther" hidden>${pdfHTML}</div>
    ` : (sevenHTML ? `
      <div class="bg-white p-0">
        <h3 class="mb-2 border-b border-[#eeeeee] pb-1.5 text-[0.95rem] font-bold">セブン-イレブン マルチコピー機で印刷</h3>
        ${sevenHTML}
      </div>
    ` : `
      <div class="bg-white p-0">
        <h3 class="mb-2 border-b border-[#eeeeee] pb-1.5 text-[0.95rem] font-bold">ローソン・ファミマ・ポプラ・ミニストップ ／ 自宅プリンタ</h3>
        ${pdfHTML}
      </div>
    `);

    const printedFooterHTML = `
      <div class="mt-2 border-t border-[#e5e7eb] pt-4 text-center">
        <button type="button" class="w-full rounded-[6px] border-[1.5px] border-[#047857] bg-white px-4 py-2.5 text-[0.85rem] font-bold text-[#047857] transition-colors duration-200 hover:bg-[#ecfdf5]" id="btnPrintedDone">
          ✓ 印刷したよ
        </button>
        <p class="mt-1.5 text-[0.75rem] text-[#6b7280]" id="printedDoneNote">※一度押すと解除できません。</p>
      </div>
    `;

    const modalMount = document.getElementById('printGuideModalMount');
    if (modalMount) {
      modalMount.innerHTML = `
        <div class="fixed inset-0 z-[2000] flex items-center justify-center bg-black/72 p-4" id="printModalBackdrop" hidden>
          <div class="flex max-h-[88vh] w-full max-w-[560px] flex-col overflow-hidden rounded-lg bg-white text-[#222222] shadow-[0_12px_32px_rgba(0,0,0,0.35)]" role="dialog" aria-modal="true" aria-labelledby="printModalTitle">
            <div class="flex items-center justify-between border-b border-[#e0e0e0] bg-[#f9f9fb] px-5 py-[14px]">
              <h2 class="text-[1.05rem] font-bold" id="printModalTitle">🖨 この作品の印刷方法</h2>
              <button type="button" class="cursor-pointer border-0 bg-transparent px-1.5 py-0.5 text-[1.4rem] leading-none text-[#666666] hover:text-black" id="btnClosePrintModal" aria-label="閉じる">×</button>
            </div>
            ${tabBarHTML}
            <div class="flex flex-col gap-[18px] overflow-y-auto p-5">
              ${bodyHTML}
              ${printedFooterHTML}
            </div>
          </div>
        </div>
      `;

      document.getElementById('btnClosePrintModal')?.addEventListener('click', closeModal);
      document.getElementById('printModalBackdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'printModalBackdrop') closeModal();
      });
      document.getElementById('btnPrintedDone')?.addEventListener('click', () => {
        window.WebComic.Actions?.confirmPrintedDone?.();
      });

      window.WebComic.Actions?.updatePrintedUI?.();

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

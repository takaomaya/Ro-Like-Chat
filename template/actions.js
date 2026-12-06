window.WebComic = window.WebComic || {};

window.WebComic.Actions = (() => {
  // 共通ヘルパー：エンドカード等からの操作時に全画面を解除してから本処理へ進む
  async function runWithFullscreenExit(callback) {
    if (window.WebComic.Viewer?.exitFullscreenIfActive) {
      await window.WebComic.Viewer.exitFullscreenIfActive();
    }
    if (typeof callback === 'function') {
      await callback();
    }
  }

  // ===================================================
  // 1. 共通アクションの入れ物（今後API通信をここに実装）
  // ===================================================

  function toggleBookmark() {
    runWithFullscreenExit(async () => {
      const bookId = typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '';
      // TODO: サーバーへブックマーク登録/解除APIを送信 (bookId)
      console.log('[Actions] ブックマーク切替処理:', bookId);
    });
  }

  function toggleFollow() {
    runWithFullscreenExit(async () => {
      const bookId = typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '';
      // TODO: サーバーへ作者フォロー/解除APIを送信 (bookId)
      console.log('[Actions] フォロー切替処理:', bookId);
    });
  }

  function openFanLetter() {
    runWithFullscreenExit(async () => {
      const bookId = typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '';
      // TODO: ファンレター送信モーダルまたは遷移処理 (bookId)
      console.log('[Actions] ファンレター処理:', bookId);
    });
  }

  function reportComment(commentIndex) {
    // TODO: サーバーへコメント通報APIを送信
    console.log('[Actions] コメント通報処理:', commentIndex);
  }

  // ===================================================
  // 2. SNSシェア・URLコピー・埋め込みタグ発行（フロント完結）
  // ===================================================

  function shareToSns(platform) {
    const pageUrl = window.location.href;
    const title = document.querySelector('.work-title')?.textContent?.trim() || document.title;
    const shareText = `${title} を読みました！`;

    if (platform === 'x') {
      const url = `https://x.com{encodeURIComponent(shareText)}&url=${encodeURIComponent(pageUrl)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } else if (platform === 'line') {
      const url = `https://line.me{encodeURIComponent(pageUrl)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } else if (platform === 'facebook') {
      const url = `https://facebook.com{encodeURIComponent(pageUrl)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } else if (platform === 'instagram') {
      navigator.clipboard?.writeText(pageUrl).then(() => {
        alert('作品URLをコピーしました！Instagramストーリーズのリンクスタンプに貼り付けてシェアできます。');
      });
    } else if (platform === 'copy') {
      navigator.clipboard?.writeText(pageUrl).then(() => {
        alert('作品のURLをクリップボードにコピーしました！');
      });
    } else if (platform === 'embed') {
      openEmbedModal();
    }
  }

  function openEmbedModal() {
    const mount = document.getElementById('shareMenuMount');
    if (!mount) return;

    const bookId = typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '';
    const embedUrl = `${window.location.origin}${window.location.pathname}?book_id=${encodeURIComponent(bookId)}&embed=1`;
    const iframeTag = `<iframe src="${embedUrl}" width="100%" height="600" frameborder="0" allowfullscreen></iframe>`;

    mount.innerHTML = `
      <div class="embed-modal-backdrop" id="embedModalBackdrop">
        <div class="embed-modal-dialog" role="dialog" aria-modal="true">
          <div class="embed-modal-header">
            <h3 style="font-size:1rem;font-weight:bold;">ブログ・サイトに埋め込む</h3>
            <button type="button" class="share-menu-close" id="btnCloseEmbedModal">×</button>
          </div>
          <p style="font-size:0.8rem;color:#666;margin-bottom:8px;">以下のHTMLタグをコピーして貼り付けてください。</p>
          <textarea class="embed-code-textarea" id="embedCodeTextarea" readonly>${iframeTag}</textarea>
          <button type="button" class="embed-copy-btn" id="btnCopyEmbedCode">タグをコピーする</button>
        </div>
      </div>
    `;

    const closeEmbed = () => { mount.innerHTML = ''; };
    document.getElementById('btnCloseEmbedModal')?.addEventListener('click', closeEmbed);
    document.getElementById('embedModalBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'embedModalBackdrop') closeEmbed();
    });
    document.getElementById('btnCopyEmbedCode')?.addEventListener('click', () => {
      const ta = document.getElementById('embedCodeTextarea');
      ta?.select();
      navigator.clipboard?.writeText(iframeTag).then(() => {
        const btn = document.getElementById('btnCopyEmbedCode');
        if (btn) btn.textContent = '✓ コピーしました！';
      });
    });
  }

  // PC（ボタンそばポップオーバー）＆スマホ・タブレット（ボトムシート）開閉
  function openShareMenu(triggerBtn) {
    runWithFullscreenExit(() => {
      const mount = document.getElementById('shareMenuMount');
      if (!mount) return;

      const items = [
        { id: 'x', label: '𝕏  X（旧Twitter）でポスト' },
        { id: 'line', label: '💬  LINEで送る' },
        { id: 'facebook', label: '📘  Facebookでシェア' },
        { id: 'instagram', label: '📸  Instagramストーリーズ用コピー' },
        { id: 'copy', label: '🔗  作品URLをコピー' },
        { id: 'embed', label: 'code  ブログ・サイトに埋め込む' }
      ];

      mount.innerHTML = `
        <div class="share-menu-backdrop" id="shareMenuBackdrop">
          <div class="share-menu-panel" id="shareMenuPanel" role="menu">
            <div class="share-menu-header">
              <span>この作品をシェアする</span>
              <button type="button" class="share-menu-close" id="btnCloseShareMenu">×</button>
            </div>
            <ul class="share-menu-list">
              ${items.map((item) => `
                <li>
                  <button type="button" class="share-menu-item-btn" data-share-type="${item.id}">
                    ${item.label}
                  </button>
                </li>
              `).join('')}
            </ul>
          </div>
        </div>
      `;

      const panel = document.getElementById('shareMenuPanel');
      // PC幅（1025px以上）のときはクリックしたボタンのすぐそばに座標配置
      if (panel && triggerBtn && window.innerWidth >= 1025) {
        const rect = triggerBtn.getBoundingClientRect();
        const panelHeight = 290;
        const spaceBelow = window.innerHeight - rect.bottom;
        const topPos = spaceBelow >= panelHeight ? rect.bottom + 6 : Math.max(12, rect.top - panelHeight - 6);
        const leftPos = Math.min(window.innerWidth - 276, Math.max(12, rect.right - 260));

        panel.style.top = `${topPos}px`;
        panel.style.left = `${leftPos}px`;
      }

      const closeMenu = () => { mount.innerHTML = ''; };
      document.getElementById('btnCloseShareMenu')?.addEventListener('click', closeMenu);
      document.getElementById('shareMenuBackdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'shareMenuBackdrop') closeMenu();
      });

      mount.querySelectorAll('[data-share-type]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const type = btn.getAttribute('data-share-type');
          closeMenu();
          shareToSns(type);
        });
      });
    });
  }

  function init() {
    // 入り口ボタンの紐づけ（本体アクションバー＆エンドカード）
    document.getElementById('btnShareFromAction')?.addEventListener('click', (e) => openShareMenu(e.currentTarget));
    document.getElementById('btnShareFromEnd')?.addEventListener('click', (e) => openShareMenu(e.currentTarget));

    // エンドカード内のブックマーク・フォローボタン（ログイン時に表示）
    document.querySelector('.btn-bookmark-end')?.addEventListener('click', toggleBookmark);
    document.querySelector('.btn-follow-end')?.addEventListener('click', toggleFollow);
  }

  return {
    init,
    toggleBookmark,
    toggleFollow,
    openFanLetter,
    reportComment,
    openShareMenu,
    openEmbedModal
  };
})();

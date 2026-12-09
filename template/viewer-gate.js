window.WebComic = window.WebComic || {};

window.WebComic.ViewerGate = (() => {
  let dom = {};
  let currentBookId = '';
  let currentOnUnlocked = null;

  function init() {
    dom = {
      siteHeader: document.getElementById('siteHeader'),
      viewerSection: document.getElementById('viewerSection'),
      viewerLoadingBox: document.getElementById('viewerLoadingBox'),
      viewerLoadingText: document.getElementById('viewerLoadingText'),
      viewerActiveContent: document.getElementById('viewerActiveContent'),
      viewerPasswordBox: document.getElementById('viewerPasswordBox'),
      viewerNoPermissionBox: document.getElementById('viewerNoPermissionBox'),
      viewerNoPermissionMsg: document.getElementById('viewerNoPermissionMsg')
    };
  }

  async function startPreload(rawUrls, onUnlocked) {
    const { ViewerLoader } = window.WebComic;
    dom.viewerActiveContent?.setAttribute('hidden', '');
    dom.viewerLoadingBox?.removeAttribute('hidden');

    try {
      const pages = await ViewerLoader.preloadPages(rawUrls, (loaded, total) => {
        if (dom.viewerLoadingText) {
          dom.viewerLoadingText.textContent = `漫画データを読み込み中... (${loaded} / ${total})`;
        }
      });
      dom.viewerLoadingBox?.setAttribute('hidden', '');
      dom.viewerActiveContent?.removeAttribute('hidden');
      if (onUnlocked) onUnlocked(pages);
    } catch (err) {
      console.error('画像読み込み失敗:', err);
      if (dom.viewerLoadingText) {
        dom.viewerLoadingText.textContent = '画像の読み込みに失敗しました。再読み込みしてください。';
      }
    }
  }

  function setupPasswordForm(bookId, onUnlocked) {
    currentBookId = bookId;
    currentOnUnlocked = onUnlocked;

    const pwForm = document.getElementById('viewerPasswordForm');
    const pwInput = document.getElementById('viewerPasswordInput');
    const pwError = document.getElementById('viewerPasswordError');
    const pwBtn = pwForm?.querySelector('button[type="submit"]');
    if (!pwForm || !pwInput || pwForm.dataset.bound === '1') return;

    pwForm.dataset.bound = '1';
    pwForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = pwInput.value.trim();
      if (!val) {
        if (pwError) {
          pwError.textContent = 'パスワードを入力してください。';
          pwError.removeAttribute('hidden');
        }
        pwInput.focus();
        return;
      }

      pwError?.setAttribute('hidden', '');
      if (pwBtn) pwBtn.disabled = true;

      try {
        const pages = await window.WebComic.ViewerLoader.fetchAuthorizedPages(currentBookId, val);
        if (pages) {
          dom.viewerPasswordBox?.setAttribute('hidden', '');
          startPreload(pages, currentOnUnlocked);
        } else if (pwError) {
          pwError.textContent = 'パスワードが正しくありません。';
          pwError.removeAttribute('hidden');
        }
      } catch {
        if (pwError) {
          pwError.textContent = '通信エラーが発生しました。再度お試しください。';
          pwError.removeAttribute('hidden');
        }
      } finally {
        if (pwBtn) pwBtn.disabled = false;
      }
    });
  }

  function applyState(showBook, isLogin, bookId, rawPages, onUnlocked) {
    const { viewerSection, viewerActiveContent, viewerPasswordBox, viewerNoPermissionBox, viewerNoPermissionMsg, siteHeader } = dom;
    if (!viewerSection) return;

    if (showBook === 0) {
      viewerSection.setAttribute('hidden', '');
      siteHeader?.classList.add('is-static-visible');
    } else if (showBook === 1) {
      viewerSection.removeAttribute('hidden');
      viewerPasswordBox.setAttribute('hidden', '');
      viewerNoPermissionBox.setAttribute('hidden', '');
      startPreload(rawPages, onUnlocked);
    } else if (showBook === 2) {
      viewerSection.removeAttribute('hidden');
      viewerActiveContent.setAttribute('hidden', '');
      viewerPasswordBox.removeAttribute('hidden');
      viewerNoPermissionBox.setAttribute('hidden', '');
      setupPasswordForm(bookId, onUnlocked);
    } else if (showBook === 3) {
      viewerSection.removeAttribute('hidden');
      viewerActiveContent.setAttribute('hidden', '');
      viewerPasswordBox.setAttribute('hidden', '');
      viewerNoPermissionBox.removeAttribute('hidden');
      if (viewerNoPermissionMsg) {
        viewerNoPermissionMsg.textContent = isLogin === 1
          ? '漫画を見るための権限がありません。'
          : 'ログインしていないため、権限の判定ができません';
      }
    }
  }

  return { init, applyState };
})();
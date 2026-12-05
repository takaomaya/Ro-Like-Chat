document.addEventListener('DOMContentLoaded', () => {
  // 1. ビューア中央クリックでヘッダーと操作バーを開閉
  const siteHeader = document.getElementById('siteHeader');
  const viewerControls = document.getElementById('viewerControls');
  const centerTapZone = document.getElementById('centerTapZone');

  if (centerTapZone && siteHeader && viewerControls) {
    centerTapZone.addEventListener('click', (e) => {
      e.stopPropagation();
      siteHeader.classList.toggle('is-visible');
      viewerControls.classList.toggle('is-visible');
    });

    viewerControls.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }

  // 2. DOM要素の取得
  const worksTrack = document.getElementById('worksTrack');
  const worksPrevBtn = document.getElementById('worksPrevBtn');
  const worksNextBtn = document.getElementById('worksNextBtn');
  const commentHeading = document.getElementById('commentHeading');
  const commentList = document.getElementById('commentList');
  const toggleCommentFormBtn = document.getElementById('toggleCommentFormBtn');
  const commentFormArea = document.getElementById('commentFormArea');
  const commentPostForm = document.getElementById('commentPostForm');
  const commentTextarea = document.getElementById('commentTextarea');

  let currentCommentCount = 0;

  function updateCarouselButtons() {
    if (!worksTrack || !worksPrevBtn || !worksNextBtn) return;
    const maxScrollLeft = worksTrack.scrollWidth - worksTrack.clientWidth;
    worksPrevBtn.disabled = worksTrack.scrollLeft <= 2;
    worksNextBtn.disabled = worksTrack.scrollLeft >= maxScrollLeft - 2;
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function createCommentItemHTML(item) {
    return `
      <li class="comment-item">
        <div class="comment-meta">
          <span>${escapeHTML(item.writer)}</span>
          <div class="comment-meta-right">
            <span>${escapeHTML(item.date)}</span>
            <a href="#" class="comment-report-link">通報</a>
          </div>
        </div>
        <p class="comment-body">${escapeHTML(item.comment)}</p>
      </li>
    `;
  }

  // 3. 投稿フォームの表示切替と送信処理
  if (toggleCommentFormBtn && commentFormArea && commentTextarea) {
    toggleCommentFormBtn.addEventListener('click', () => {
      const isHidden = commentFormArea.hasAttribute('hidden');
      if (isHidden) {
        commentFormArea.removeAttribute('hidden');
        toggleCommentFormBtn.textContent = '× 閉じる';
        commentTextarea.focus();
      } else {
        commentFormArea.setAttribute('hidden', '');
        toggleCommentFormBtn.textContent = '＋ コメントを投稿';
      }
    });
  }

  if (commentPostForm && commentTextarea && commentList && commentHeading) {
    commentPostForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = commentTextarea.value.trim();
      if (!text) return;

      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const dateStr = `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

      // 空表示メッセージがあればクリア
      const emptyMsg = commentList.querySelector('.empty-comment-msg');
      if (emptyMsg) emptyMsg.remove();

      // 新規コメントを一覧の先頭に挿入
      const newItemHTML = createCommentItemHTML({
        writer: 'ゲスト読者',
        date: dateStr,
        comment: text
      });
      commentList.insertAdjacentHTML('afterbegin', newItemHTML);

      // 件数カウントを更新してフォームを閉じる
      currentCommentCount += 1;
      commentHeading.textContent = `応援コメント（${currentCommentCount}件）`;
      commentTextarea.value = '';
      commentFormArea.setAttribute('hidden', '');
      toggleCommentFormBtn.textContent = '＋ コメントを投稿';
    });
  }

  // 4. 外部JSONファイルから作品データ・コメントデータを取得して描画
  async function loadPageData() {
    try {
      const response = await fetch('author-works.json');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();

      // (A) 応援コメントの描画
      if (data.comment && commentHeading && commentList) {
        currentCommentCount = data.comment.count ?? 0;
        const items = Array.isArray(data.comment.items) ? data.comment.items : [];

        commentHeading.textContent = `応援コメント（${currentCommentCount}件）`;

        if (items.length === 0) {
          commentList.innerHTML = '<li class="comment-item empty-comment-msg"><p class="comment-body">この作品へのコメントはまだありません。</p></li>';
        } else {
          commentList.innerHTML = items.map(createCommentItemHTML).join('');
        }
      }

      // (B) 同じ作者の作品カルーセルの描画
      if (Array.isArray(data.works) && worksTrack && worksPrevBtn && worksNextBtn) {
        worksTrack.innerHTML = data.works.map((work, i) => `
          <a href="${escapeHTML(work.url)}" class="work-item-card">
            <div class="work-item-thumb">
              <img 
                src="${escapeHTML(work.imageUrl)}" 
                alt="${escapeHTML(work.title)}" 
                loading="lazy"
                onerror="this.parentElement.innerHTML='表紙 ${i + 1}<br>(172×246)'"
              >
            </div>
            <h3 class="work-item-title">${escapeHTML(work.title)}</h3>
            <p class="work-item-comment">${escapeHTML(work.comment)}</p>
          </a>
        `).join('');

        updateCarouselButtons();
      }
    } catch (error) {
      console.error('JSONデータの読み込みに失敗しました:', error);
      if (commentList) {
        commentList.innerHTML = '<li class="comment-item"><p class="comment-body">コメントを読み込めませんでした。</p></li>';
      }
      if (worksTrack && worksPrevBtn && worksNextBtn) {
        worksTrack.innerHTML = '<p style="font-size: 0.85rem; color: #666;">作品データを読み込めませんでした。</p>';
        worksPrevBtn.disabled = true;
        worksNextBtn.disabled = true;
      }
    }
  }

  // カルーセル左右ボタンのイベント登録
  if (worksTrack && worksPrevBtn && worksNextBtn) {
    worksPrevBtn.addEventListener('click', () => {
      const scrollAmount = Math.max(worksTrack.clientWidth * 0.8, 190);
      worksTrack.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    });

    worksNextBtn.addEventListener('click', () => {
      const scrollAmount = Math.max(worksTrack.clientWidth * 0.8, 190);
      worksTrack.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    });

    worksTrack.addEventListener('scroll', updateCarouselButtons);
    window.addEventListener('resize', updateCarouselButtons);
  }

  loadPageData();
});
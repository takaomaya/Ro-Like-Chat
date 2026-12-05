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

  // 2. 外部JSONファイルから同じ作者の作品データを取得して描画
  const worksTrack = document.getElementById('worksTrack');
  const worksPrevBtn = document.getElementById('worksPrevBtn');
  const worksNextBtn = document.getElementById('worksNextBtn');

  function updateCarouselButtons() {
    if (!worksTrack || !worksPrevBtn || !worksNextBtn) return;
    const maxScrollLeft = worksTrack.scrollWidth - worksTrack.clientWidth;
    worksPrevBtn.disabled = worksTrack.scrollLeft <= 2;
    worksNextBtn.disabled = worksTrack.scrollLeft >= maxScrollLeft - 2;
  }

  async function loadAuthorWorks() {
    if (!worksTrack || !worksPrevBtn || !worksNextBtn) return;

    try {
      const response = await fetch('author-works.json');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const authorWorks = await response.json();

      // 各作品カードの描画
      worksTrack.innerHTML = authorWorks.map((work, i) => `
        <a href="${work.url}" class="work-item-card">
          <div class="work-item-thumb">
            <img 
              src="${work.imageUrl}" 
              alt="${work.title}" 
              loading="lazy"
              onerror="this.parentElement.innerHTML='表紙 ${i + 1}<br>(172×246)'"
            >
          </div>
          <h3 class="work-item-title">${work.title}</h3>
          <p class="work-item-comment">${work.comment}</p>
        </a>
      `).join('');

      // 描画完了後にボタン状態を初期化
      updateCarouselButtons();
    } catch (error) {
      console.error('作品データの読み込みに失敗しました:', error);
      worksTrack.innerHTML = '<p style="font-size: 0.85rem; color: #666;">作品データを読み込めませんでした。</p>';
      worksPrevBtn.disabled = true;
      worksNextBtn.disabled = true;
    }
  }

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

    // JSON読み込み実行
    loadAuthorWorks();
  }
});
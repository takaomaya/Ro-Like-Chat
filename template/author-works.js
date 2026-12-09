window.WebComic = window.WebComic || {};

window.WebComic.AuthorWorks = (() => {
  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function render(works) {
    const mount = document.getElementById('authorWorksMount');
    if (!mount) return;

    if (!Array.isArray(works) || works.length === 0) {
      mount.innerHTML = '';
      return;
    }

    mount.innerHTML = `
      <section class="mb-4 rounded-[6px] border border-[#e0e0e0] bg-white p-4 md:mb-6 md:p-6">
        <div class="mb-4 border-b-2 border-[#222222] pb-3">
          <h2 class="text-[1.1rem] font-bold">同じ作者の作品</h2>
        </div>
        <div class="relative flex items-center">
          <button class="absolute -left-2 top-[90px] z-[15] flex h-16 w-[34px] cursor-pointer items-center justify-center rounded-r-[6px] border border-[#cccccc] bg-white/95 text-[1.8rem] font-bold text-[#333333] shadow-[0_2px_6px_rgba(0,0,0,0.18)] hover:enabled:bg-white hover:enabled:text-[#e60012] disabled:cursor-default disabled:opacity-35 md:-left-3 md:h-[76px] md:w-10" id="worksPrevBtn" type="button" aria-label="前の作品へ">‹</button>
          <div class="works-track flex w-full gap-[18px] overflow-x-auto scroll-smooth px-0.5 py-1" id="worksTrack">
            ${works.map((work, i) => `
              <a href="${escapeHTML(work.url)}" class="flex w-[172px] shrink-0 flex-col text-inherit no-underline hover:opacity-85">
                <div class="mb-2 flex h-[246px] w-[172px] items-center justify-center overflow-hidden rounded border border-[#e0e0e0] bg-[#eeeeee] text-center text-[0.8rem] font-bold text-[#777777]">
                  <img src="${escapeHTML(work.imageUrl)}" alt="${escapeHTML(work.title)}" loading="lazy" class="h-full w-full object-cover" onerror="this.parentElement.innerHTML='表紙 ${i + 1}<br>(172×246)'">
                </div>
                <h3 class="mb-1 truncate text-[0.925rem] font-bold leading-[1.35] text-[#222222]">${escapeHTML(work.title)}</h3>
                <p class="truncate text-[0.8rem] leading-[1.4] text-[#666666]">${escapeHTML(work.comment)}</p>
              </a>
            `).join('')}
          </div>
          <button class="absolute -right-2 top-[90px] z-[15] flex h-16 w-[34px] cursor-pointer items-center justify-center rounded-l-[6px] border border-[#cccccc] bg-white/95 text-[1.8rem] font-bold text-[#333333] shadow-[0_2px_6px_rgba(0,0,0,0.18)] hover:enabled:bg-white hover:enabled:text-[#e60012] disabled:cursor-default disabled:opacity-35 md:-right-3 md:h-[76px] md:w-10" id="worksNextBtn" type="button" aria-label="次の作品へ">›</button>
        </div>
      </section>
    `;

    const track = document.getElementById('worksTrack');
    const prevBtn = document.getElementById('worksPrevBtn');
    const nextBtn = document.getElementById('worksNextBtn');
    if (!track || !prevBtn || !nextBtn) return;

    const updateButtons = () => {
      const maxScroll = track.scrollWidth - track.clientWidth;
      prevBtn.disabled = track.scrollLeft <= 2;
      nextBtn.disabled = track.scrollLeft >= maxScroll - 2;
    };

    prevBtn.addEventListener('click', () => track.scrollBy({ left: -Math.max(track.clientWidth * 0.8, 190), behavior: 'smooth' }));
    nextBtn.addEventListener('click', () => track.scrollBy({ left: Math.max(track.clientWidth * 0.8, 190), behavior: 'smooth' }));
    track.addEventListener('scroll', updateButtons, { passive: true });
    window.addEventListener('resize', updateButtons, { passive: true });
    updateButtons();
  }

  return { render };
})();

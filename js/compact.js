/* Space saver: number tiles keep header + number; the small detail line moves into a hover tip (title). */
(()=>{const J=window.J;J.afterRender.push(()=>{document.querySelectorAll("#view .kpi em").forEach(e=>{const k=e.closest(".kpi"),t=e.textContent.trim();if(k&&t&&!k.title)k.title=t})})})();

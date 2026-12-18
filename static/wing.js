// Weird Wing: search across every exhibit; rooms with no match are hidden.
(() => {
  const q = document.getElementById('wq');
  if (!q) return;
  document.querySelectorAll('[data-js]').forEach((el) => { el.hidden = false; });
  const cards = [...document.querySelectorAll('.ww-card')];
  const rooms = [...document.querySelectorAll('.ww-room')];
  const count = document.getElementById('wcount');
  const empty = document.getElementById('wempty');
  const clear = document.getElementById('wclear');
  const total = count.innerHTML;
  const apply = () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const hitRooms = new Set();
    let n = 0;
    for (const c of cards) {
      const ok = words.every((w) => c.dataset.search.includes(w));
      c.hidden = !ok;
      if (ok) { n++; hitRooms.add(c.dataset.room); }
    }
    rooms.forEach((r) => { r.hidden = !hitRooms.has(r.id.replace('room-', '')); });
    empty.hidden = n > 0;
    clear.hidden = !q.value;
    if (!words.length) { count.innerHTML = total; return; }
    count.textContent = `${n} exhibit${n === 1 ? '' : 's'} matching “${q.value.trim()}”${n ? ` in ${hitRooms.size} room${hitRooms.size === 1 ? '' : 's'}` : ''}`;
  };
  q.addEventListener('input', apply);
  clear.addEventListener('click', () => { q.value = ''; apply(); q.focus(); });
  document.querySelectorAll('.ww-ex').forEach((b) => b.addEventListener('click', () => { q.value = b.textContent; apply(); }));
})();

(function () {
  'use strict';
  const api = window.ktxRasterize, root = document.getElementById('rasterize');
  if (!api || !root) return;
  const open = root.querySelector('#rasterizeScan');
  const panel = document.getElementById('rasterizePanel');
  const status = document.getElementById('rasterizeStatus');
  const list = document.getElementById('rasterizeList');
  const cancel = document.getElementById('rasterizeCancel');
  const apply = document.getElementById('rasterizeApply');
  const close = document.getElementById('rasterizeClose');
  let snapshot = null, busy = false;
  const tools = document.getElementById('layersTools');
  const normalPosition = document.createComment('Rasteryzuj: miejsce za Layer Cleaner');
  let currentSource = null;
  if (tools) {
    root.before(normalPosition);
    moveToTop();
  }
  function moveToTop() {
    if (!tools) return;
    if (tools.firstElementChild !== root) tools.prepend(root);
    root.dataset.firstUse = 'true';
  }
  function moveToNormal() {
    if (!tools) return;
    if (root.nextSibling !== normalPosition) normalPosition.before(root);
    root.dataset.firstUse = 'false';
  }
  const position = window.ktxRasterizePosition?.observe(state => {
    if (busy) return;
    // A URL alone cannot identify a reopened file. Never restore a persisted URL-based mark.
    if (state.key || state.source !== currentSource) {
      if (state.used) moveToNormal(); else moveToTop();
    }
    currentSource = state.source;
  });

  function updateCount() {
    const count = list.querySelectorAll('input:checked').length;
    const noun = count === 1 ? 'WARSTWĘ' : count % 10 >= 2 && count % 10 <= 4 &&
      (count % 100 < 12 || count % 100 > 14) ? 'WARSTWY' : 'WARSTW';
    apply.textContent = 'RASTERYZUJ ' + count + ' ' + noun;
    apply.disabled = busy || count === 0;
  }

  function clear() {
    list.replaceChildren();
    snapshot = null;
    updateCount();
  }

  function setBusy(value) {
    busy = value;
    open.disabled = value;
    cancel.disabled = value;
    close.disabled = value;
    open.setAttribute('aria-busy',String(value));
    panel.setAttribute('aria-busy',String(value));
    updateCount();
  }

  open.addEventListener('click', async () => {
    if (busy) return;
    clear();
    panel.hidden = false;
    panel.showModal();
    open.setAttribute('aria-expanded', 'true');
    setBusy(true);
    status.classList.remove('error','ok');status.textContent = 'Skanuję dokument…';
    try {
      snapshot = await api.scan();
      const fragment = document.createDocumentFragment();
      for (const {id, name} of snapshot.candidates) {
        const row = document.createElement('label');
        row.className = 'cleaner-row';
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.value = String(id);
        check.checked = true;
        const label = document.createElement('span');
        label.className = 'cleaner-name';
        label.textContent = name;
        label.title = name;
        row.append(check, label);
        fragment.append(row);
      }
      list.append(fragment);
      status.textContent = snapshot.candidates.length
        ? 'Warstwy do rasteryzacji: ' + snapshot.candidates.length
        : 'Nie znaleziono warstw do rasteryzacji.';
    } catch (error) {
      status.classList.remove('ok');status.classList.add('error');status.textContent = error.message;
    } finally {
      setBusy(false);
    }
  });

  list.addEventListener('change', updateCount);
  function dismiss() {
    if (busy) return;
    clear();
    panel.hidden = true;
    panel.close();
    open.setAttribute('aria-expanded', 'false');
    open.focus();
  }
  cancel.addEventListener('click', dismiss);
  close.addEventListener('click', dismiss);
  panel.addEventListener('cancel', event => {event.preventDefault();dismiss();});

  apply.addEventListener('click', async () => {
    if (busy || !snapshot) return;
    const ids = Array.from(list.querySelectorAll('input:checked'), input => Number(input.value));
    if (!ids.length) return;
    const selection = snapshot;
    clear();
    setBusy(true);
    status.classList.remove('error','ok');status.textContent = 'Sprawdzam dokument i rasteryzuję wybrane warstwy…';
    try {
      const count = await api.rasterize(selection, ids);
      if (count > 0) {
        moveToNormal();
        await position?.mark(selection.meta?.source);
      }
      status.textContent = 'Zrasteryzowane warstwy: ' + count;
    } catch (error) {
      status.classList.remove('ok');status.classList.add('error');status.textContent = error.message;
    } finally {
      setBusy(false);
    }
  });
})();

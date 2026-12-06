(function (root) {
  'use strict';
  // Small local icon set. Fixed paths only; names and user content never become SVG markup.
  const paths={
    layers:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    eraser:'<path d="m15 3 6 6-11 11H5l-3-3L15 3ZM8 10l6 6M10 20h12"/>',
    folder:'<path d="M3 7V5h6l2 2h10v13H3V7Z"/>',
    grid:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
    cross:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18"/>',
    watermark:'<path d="m7 4-4 16h18L17 4M5 13h14M9 4h6"/>',
    corner:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 15h4v2h-4Z"/>',
    expand:'<path d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5M3 3l6 6M21 3l-6 6M3 21l6-6M21 21l-6-6"/>',
    eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    thumbnail:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 6-6 4 4 3-3 5 5"/><circle cx="16" cy="8" r="1"/>',
    grayscale:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none"/>',
    blur:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6" opacity=".55"/><circle cx="12" cy="12" r="9" opacity=".25"/>',
    contrast:'<path d="M4 20V4h5v16ZM9 20V8h5v12ZM14 20V12h6v8Z"/>',
    focus:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>',
    ai:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/>',
    chevron:'<path d="m9 5 7 7-7 7"/>', down:'<path d="m5 9 7 7 7-7"/>',
    left:'<path d="m14 5-7 7 7 7"/>',right:'<path d="m10 5 7 7-7 7"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
    refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1"/>',
    check:'<path d="m5 12 4 4L19 6"/>', pin:'<path d="m15 3 6 6-4 1-3 5-5-5 5-3 1-4ZM3 21l8-8"/>',
    star:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/>',
    search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    sliders:'<path d="M4 4v16M12 4v16M20 4v16M1 8h6M9 16h6M17 10h6"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2m-3-7-1 1M6 18l-1 1M5 5l1 1m12 12 1 1"/>',
    sharpen:'<path d="m12 3 10 18H2L12 3Z"/><path d="M12 3v18"/>',
    vignette:'<rect x="3" y="4" width="18" height="16" rx="3"/><ellipse cx="12" cy="12" rx="6" ry="5"/>',
    noise:'<circle cx="6" cy="6" r=".5"/><circle cx="12" cy="5" r=".5"/><circle cx="18" cy="7" r=".5"/><circle cx="5" cy="13" r=".5"/><circle cx="12" cy="12" r=".5"/><circle cx="19" cy="14" r=".5"/><circle cx="7" cy="19" r=".5"/><circle cx="14" cy="18" r=".5"/>',
    character:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    book:'<path d="M12 5C8 2 3 3 2 4v16c4-2 7-1 10 1 3-2 6-3 10-1V4c-4-2-7-1-10 1ZM12 5v16"/>',
    more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    sort:'<path d="M4 6h16M4 12h11M4 18h6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>'
  };
  const markup=name=>'<svg class="ktx-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.layers)+'</svg>';
  const api=Object.freeze({markup});
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.ktxIcons=api;
})(typeof window==='object'?window:null);

const PATHS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  moon: '<path d="M20.2 14.4A8.6 8.6 0 0 1 9.6 3.8 8.7 8.7 0 1 0 20.2 14.4Z"/>',
  book: '<path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v15.5H7a2.5 2.5 0 0 0-2.5 2.5V5.5Z"/><path d="M4.5 21V5.5A2.5 2.5 0 0 1 7 3M8.5 7h7M8.5 10.5h5"/>',
  note: '<path d="M5 3.5h10.5L20 8v12.5H5z"/><path d="M15 3.5V8h5M8.5 12h7M8.5 15.5h7"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.7-4L3 10"/><path d="M3 5v5h5"/><path d="M4 13a8 8 0 0 0 14.7 4L21 14"/><path d="M21 19v-5h-5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  camera: '<path d="M4 7.5h3l1.5-2h7l1.5 2h3V19H4z"/><circle cx="12" cy="13" r="3.6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-5 3.5 3.5 2.5-2.5L20 18"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 13.5h9.4L17.5 7M10 11v5.5M14 11v5.5"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  'chevron-left': '<path d="m15 5-7 7 7 7"/>',
  'chevron-right': '<path d="m9 5 7 7-7 7"/>',
  'arrow-left': '<path d="M20 12H4M10 6l-6 6 6 6"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  alert: '<path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v5M12 17.2v.2"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m14.5 7 3 3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  spark: '<path d="M12 3.5c.6 5 3 7.4 8 8-5 .6-7.4 3-8 8-.6-5-3-7.4-8-8 5-.6 7.4-3 8-8Z"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  wifiOff: '<path d="M3 3l18 18M8.5 8.5A11 11 0 0 1 21 9M3 9a15 15 0 0 1 3.3-1.8M6.5 13.5a7 7 0 0 1 3-1.2M10 17.5a3.5 3.5 0 0 1 4 0M12 21h.01"/>',
  link: '<path d="M9.5 14.5 14.5 9.5"/><path d="M7 17l-1.9 1.9a3.6 3.6 0 0 1-5-5L4 10a3.6 3.6 0 0 1 5-5l2 2"/><path d="M17 7l1.9-1.9a3.6 3.6 0 0 1 5 5L20 14a3.6 3.6 0 0 1-5 5l-2-2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M8 2.5v3M16 2.5v3M3 10h18"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.3"/><circle cx="15.5" cy="15.5" r="1.3"/><circle cx="15.5" cy="8.5" r="1.3"/><circle cx="8.5" cy="15.5" r="1.3"/>',
  volume: '<path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4z"/><path d="M15.5 8.6a4.8 4.8 0 0 1 0 6.8M18.2 6a8.4 8.4 0 0 1 0 12"/>',
  spell: '<path d="M4 7.2V5h9.5v2.2M8.7 5v11.5M4 16.5h9.5"/><path d="m14.5 18.4 2.6 2.6 4.4-5.4"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
};

export function icon(name, className = '') {
  const path = PATHS[name] || PATHS.book;
  const extra = className ? ` ${className}` : '';
  return `<svg class="icon${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
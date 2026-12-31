const $ = selector => document.querySelector(selector);
const nav = $('#nav');
// News is dated by month. Include this month and the eleven preceding it.
const today = new Date();
const currentMonth = today.getFullYear() * 12 + today.getMonth();
document.querySelectorAll('#news time').forEach(time => {
  const [year, month] = time.dateTime.split('-').map(Number);
  const age = currentMonth - (year * 12 + month - 1);
  if (age < 0 || age >= 12) time.closest('li').remove();
});
if (!$('#news li')) {
  $('#news').remove();
  nav.querySelector('a[href="#news"]').remove();
}

const navLinks = [...nav.querySelectorAll('a')];
const sections = navLinks.map(link => $(link.hash));
const menu = $('#menu');
const language = $('#language');
const theme = $('#theme');
const statusBox = $('#status');
const zh = () => root.lang === 'zh';

function remember(key, value) {
  try { localStorage.setItem('jp-' + key, value); } catch {}
}

function setLabel(button, label) {
  button.setAttribute('aria-label', label);
  button.title = label;
}

function controls() {
  const dark = root.dataset.theme === 'dark';
  const expanded = nav.classList.contains('open');
  setLabel(language, zh() ? 'Switch to English' : '切换到中文');
  setLabel(theme, dark ? (zh() ? '切换到浅色模式' : 'Light mode') : (zh() ? '切换到深色模式' : 'Dark mode'));
  setLabel(menu, expanded ? (zh() ? '关闭菜单' : 'Close menu') : (zh() ? '打开菜单' : 'Open menu'));
  menu.setAttribute('aria-expanded', String(expanded));
  nav.setAttribute('aria-label', zh() ? '主导航' : 'Main');
  theme.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
  menu.querySelector('use').setAttribute('href', expanded ? '#close' : '#bars');
  document.querySelectorAll('.copy').forEach(button => {
    setLabel(button, button.dataset.copy === 'email' ? (zh() ? '复制邮箱地址' : 'Copy email') : (zh() ? '复制 BibTeX' : 'Copy BibTeX'));
  });
}

function markSection() {
  const threshold = Math.min(180, innerHeight * 0.27);
  let active = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= threshold) active = index;
  });
  // On tall screens the last two links can reach the same scroll position.
  if (innerHeight + scrollY >= root.scrollHeight - 2) {
    const requested = navLinks.findIndex(link => link.hash === location.hash);
    const padding = parseFloat(getComputedStyle(root).scrollPaddingTop);
    active = requested >= 0 && sections[requested].getBoundingClientRect().top >= padding - 1
      ? requested : sections.length - 1;
  }
  navLinks.forEach((a, index) => {
    if (index === active) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
}

function closeMenu() {
  if (nav.classList.contains('open')) {
    nav.classList.remove('open');
    controls();
  }
}

menu.addEventListener('click', () => {
  nav.classList.toggle('open');
  controls();
  if (nav.classList.contains('open')) navLinks[0].focus({preventScroll: true});
});
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) closeMenu();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('header')) closeMenu();
});

theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  remember('theme', root.dataset.theme);
  controls();
});
language.addEventListener('click', () => {
  const active = sections.findLast(section => section.getBoundingClientRect().top <= 140);
  const oldY = active?.getBoundingClientRect().top;
  root.lang = zh() ? 'en' : 'zh';
  remember('lang', root.lang);
  controls();
  if (active) scrollBy({top: active.getBoundingClientRect().top - oldY, behavior: 'instant'});
  markSection();
});

for (const trigger of document.querySelectorAll('.cite')) {
  trigger.addEventListener('click', () => {
    const panel = document.getElementById(trigger.getAttribute('aria-controls'));
    const open = trigger.getAttribute('aria-expanded') !== 'true';
    trigger.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    markSection();
  });
}

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Local files or browsers that do not expose the Clipboard API.
    const input = document.createElement('textarea');
    const previous = document.activeElement;
    input.value = text;
    input.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px';
    document.body.append(input);
    input.select();
    let success = false;
    try { success = document.execCommand('copy'); }
    finally { input.remove(); previous.focus({preventScroll: true}); }
    if (!success) throw new Error('copy failed');
  }
}
let messageTimer;
document.querySelectorAll('.copy').forEach(button => {
  button.addEventListener('click', async () => {
    const email = button.dataset.copy === 'email';
    const source = button.parentElement.querySelector(email ? 'a' : 'pre');
    try {
      await writeClipboard(source.textContent.trim());
      const icon = button.querySelector('use');
      icon.setAttribute('href', '#check');
      setTimeout(() => icon.setAttribute('href', '#copy'), 1600);
      statusBox.textContent = email ? (zh() ? '邮箱地址已复制' : 'Email copied') : (zh() ? 'BibTeX 已复制' : 'BibTeX copied');
    } catch {
      const selection = getSelection();
      selection.selectAllChildren(source);
      statusBox.textContent = zh() ? '已选中文本，请手动复制' : 'Text selected. Please copy it manually.';
    }
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => { statusBox.textContent = ''; }, 2100);
  });
});

window.addEventListener('hashchange', markSection);
window.addEventListener('scroll', markSection, {passive: true});
window.addEventListener('resize', () => {
  if (innerWidth > 950) closeMenu();
  markSection();
});
controls();
markSection();

// Keep project descriptions readable if scripting is disabled.
const tabBar = $('.project-tabs');
const projects = [...document.querySelectorAll('article.project')];
const tabs = projects.map((panel, index) => {
  const button = document.createElement('button');
  button.id = panel.id + '-tab';
  button.setAttribute('role', 'tab');
  button.setAttribute('aria-controls', panel.id);
  button.textContent = panel.querySelector('h3').textContent;
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', button.id);
  panel.tabIndex = 0;
  tabBar.append(button);
  button.addEventListener('click', () => selectProject(index, true));
  button.addEventListener('keydown', e => {
    const moves = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: projects.length - 1 };
    if (!Object.hasOwn(moves, e.key)) return;
    e.preventDefault();
    const next = (moves[e.key] + projects.length) % projects.length;
    selectProject(next, true);
    tabs[next].focus({preventScroll: true});
  });
  return button;
});

function moveUnderline() {
  const current = tabBar.querySelector('[aria-selected=true]');
  if (!current) return;
  tabBar.style.setProperty('--tab-x', current.offsetLeft + 'px');
  tabBar.style.setProperty('--tab-width', current.offsetWidth + 'px');
}

function selectProject(index, syncURL = false) {
  tabs.forEach((button, i) => {
    button.setAttribute('aria-selected', String(i === index));
    button.tabIndex = i === index ? 0 : -1;
    projects[i].hidden = i !== index;
  });
  moveUnderline();
  if (syncURL) history.replaceState(null, '', '#' + projects[index].id);
}

function requestedProject() {
  return projects.findIndex(p => '#' + p.id === location.hash);
}
function openProject(index) {
  selectProject(index);
  $('#projects').scrollIntoView({block: 'start'});
}
selectProject(Math.max(0, requestedProject()));
if (requestedProject() !== -1) {
  window.addEventListener('load', () => {
    if (requestedProject() !== -1) $('#projects').scrollIntoView({behavior: 'instant'});
  }, {once:true});
}
window.addEventListener('hashchange', () => {
  if (requestedProject() !== -1) openProject(requestedProject());
});
const tabSize = new ResizeObserver(moveUnderline);
tabSize.observe(tabBar);
tabs.forEach(tab => tabSize.observe(tab));

// Enlarge a paper figure. The original file is also available by following its link.
const viewer = $('#viewer');
const area = $('.zoom-area');
const large = area.querySelector('img');
const figures = [...document.querySelectorAll('.paper-figure')];
function localizeFigures() {
  setLabel($('#dismiss'), zh() ? '关闭' : 'Close');
  figures.forEach((link, i) => {
    const name = i === 0 ? 'Helios' : 'TileMind';
    setLabel(link, zh() ? '放大 ' + name + ' 论文图 2' : 'Enlarge ' + name + ' Figure 2');
  });
}
localizeFigures();
language.addEventListener('click', localizeFigures);
for (const link of figures) {
  link.addEventListener('click', e => {
    if (!viewer.showModal || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const thumb = link.querySelector('img');
    const helios = link.closest('article').id === 'helios';
    $('#figure-title').textContent = zh()
      ? (helios ? 'Helios 总览 · 图 2' : 'TileMind 工作流程 · 图 2')
      : (helios ? 'Helios overview · Fig. 2' : 'TileMind workflow · Fig. 2');
    $('#source-paper').href = link.closest('article').querySelector('h3 a').href;
    viewer.style.setProperty('--width', helios ? '900px' : '1160px');
    area.classList.remove('full');
    large.src = thumb.src;
    large.alt = thumb.alt;
    viewer.showModal();
    area.scrollTo(0, 0);
  });
}
large.addEventListener('click', e => {
  const box = large.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width;
  const y = (e.clientY - box.top) / box.height;
  if (area.classList.toggle('full')) {
    area.scrollTo(x * large.offsetWidth - area.clientWidth / 2, y * large.offsetHeight - area.clientHeight / 2);
  }
});
$('#dismiss').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', e => {
  if (e.target === viewer) viewer.close();
});

const tilt = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
const portrait = $('.portrait');
portrait.addEventListener('pointermove', e => {
  if (!tilt.matches || e.pointerType !== 'mouse') return;
  const rect = portrait.getBoundingClientRect();
  portrait.style.setProperty('--rx', (0.5 - (e.clientY - rect.top) / rect.height) * 9 + 'deg');
  portrait.style.setProperty('--ry', ((e.clientX - rect.left) / rect.width - 0.5) * 11 + 'deg');
});
portrait.addEventListener('pointerleave', () => {
  portrait.style.removeProperty('--rx');
  portrait.style.removeProperty('--ry');
});

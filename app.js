const $ = (s) => document.querySelector(s);
const pad = (n) => n.toString().padStart(2, '0');
const state = { city: null, coords: null, theme: null, links: null };

function setTheme(theme) {
  document.documentElement.style.colorScheme = theme;
  localStorage.setItem('theme', theme);
  state.theme = theme;
}

function initTheme() {
  const saved = localStorage.getItem('theme');
  if (saved) setTheme(saved);
}

function updateClock() {
  const now = new Date();
  const h = now.getHours();
  const greet = h < 6 ? '夜深了' : h < 12 ? '早上好' : h < 18 ? '下午好' : '晚上好';
  $('#greet').textContent = greet;
  $('#date').textContent = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(h)}:${pad(now.getMinutes())}`;
}

function resolveIcon(code, isDay = true) {
  const map = {
    0: '☀️',
    1: '🌤️',
    2: '⛅',
    3: '☁️',
    45: '🌫️',
    48: '🌫️',
    51: '🌦️',
    53: '🌦️',
    55: '🌦️',
    56: '🌧️',
    57: '🌧️',
    61: '🌧️',
    63: '🌧️',
    65: '🌧️',
    66: '🌧️',
    67: '🌧️',
    71: '🌨️',
    73: '🌨️',
    75: '❄️',
    77: '❄️',
    80: '🌦️',
    81: '🌧️',
    82: '⛈️',
    85: '🌨️',
    86: '🌨️',
    95: '⛈️',
    96: '⛈️',
    99: '⛈️'
  };
  const night = { '☀️': '🌙', '🌤️': '🌙', '⛅': '☁️' };
  const base = map[code] || '🌡️';
  return isDay ? base : night[base] || base;
}

function codeText(code) {
  const t = {
    0: '晴',
    1: '多云',
    2: '多云',
    3: '阴',
    45: '雾',
    48: '雾',
    51: '小雨',
    53: '中雨',
    55: '大雨',
    56: '冻雨',
    57: '冻雨',
    61: '小雨',
    63: '中雨',
    65: '大雨',
    66: '冻雨',
    67: '冻雨',
    71: '小雪',
    73: '中雪',
    75: '大雪',
    77: '雪',
    80: '阵雨',
    81: '阵雨',
    82: '强阵雨',
    85: '阵雪',
    86: '强阵雪',
    95: '雷暴',
    96: '雷暴',
    99: '雷暴'
  };
  return t[code] || '天气';
}

async function fetchWeatherByCoords(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=weathercode,temperature_2m_max,temperature_2m_min&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('weather');
  const data = await res.json();
  return data;
}

async function geocodeCity(name) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=zh&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('geocode');
  const data = await res.json();
  if (!data.results || !data.results.length) throw new Error('not_found');
  const r = data.results[0];
  return { name: `${r.name}${r.admin1 ? ' · ' + r.admin1 : ''}`, lat: r.latitude, lon: r.longitude };
}

function renderWeather(data, cityLabel) {
  const cw = data.current_weather;
  $('#weather-icon').textContent = resolveIcon(cw.weathercode, cw.is_day === 1);
  $('#temperature').textContent = `${Math.round(cw.temperature)}°`;
  $('#description').textContent = codeText(cw.weathercode);
  $('#city-name').textContent = cityLabel || state.city?.name || '定位';
  $('#updated-at').textContent = '更新 ' + new Date().toLocaleTimeString();
  const fc = $('#forecast');
  fc.innerHTML = '';
  const days = data.daily.time.slice(0, 4);
  days.forEach((d, i) => {
    const code = data.daily.weathercode[i];
    const max = Math.round(data.daily.temperature_2m_max[i]);
    const min = Math.round(data.daily.temperature_2m_min[i]);
    const div = document.createElement('div');
    div.className = 'item';
    const dayLabel = i === 0 ? '今天' : i === 1 ? '明天' : new Date(d).toLocaleDateString('zh-CN', { weekday: 'short' });
    div.innerHTML = `<div>${dayLabel}</div><div style="font-size:20px">${resolveIcon(code)}</div><div>${min}° ~ ${max}°</div>`;
    fc.appendChild(div);
  });
}

async function initWeather() {
  const saved = localStorage.getItem('city');
  if (saved) {
    const obj = JSON.parse(saved);
    state.city = obj;
    const data = await fetchWeatherByCoords(obj.lat, obj.lon);
    renderWeather(data, obj.name);
    return;
  }
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      state.coords = { lat: latitude, lon: longitude };
      const data = await fetchWeatherByCoords(latitude, longitude);
      renderWeather(data, '定位');
    }, async () => {
      const fallback = await geocodeCity('北京');
      const data = await fetchWeatherByCoords(fallback.lat, fallback.lon);
      renderWeather(data, fallback.name);
    }, { timeout: 6000 });
  } else {
    const fallback = await geocodeCity('北京');
    const data = await fetchWeatherByCoords(fallback.lat, fallback.lon);
    renderWeather(data, fallback.name);
  }
}

async function searchCity() {
  const name = $('#city-input').value.trim();
  if (!name) return;
  try {
    const r = await geocodeCity(name);
    const data = await fetchWeatherByCoords(r.lat, r.lon);
    renderWeather(data, r.name);
    state.city = r;
    localStorage.setItem('city', JSON.stringify(r));
  } catch (e) {
    alert('没有找到该城市');
  }
}

async function fetchQuote() {
  try {
    const res = await fetch('https://v1.hitokoto.cn/?encode=json');
    if (!res.ok) throw new Error();
    const data = await res.json();
    $('#quote-text').textContent = data.hitokoto || '今日也要保持热爱';
    $('#quote-from').textContent = data.from ? `—— ${data.from}` : '';
  } catch {
    $('#quote-text').textContent = '网络不佳，稍后再试';
    $('#quote-from').textContent = '';
  }
}

function defaultLinks() {
  return [
    { name: '百度', url: 'https://www.baidu.com', ico: '🟦' },
    { name: 'Google', url: 'https://www.google.com', ico: '🟩' },
    { name: 'GitHub', url: 'https://github.com', ico: '🐙' },
    { name: '掘金', url: 'https://juejin.cn', ico: '💎' },
    { name: '知乎', url: 'https://www.zhihu.com', ico: '🌀' },
    { name: '哔哩哔哩', url: 'https://www.bilibili.com', ico: '📺' },
    { name: '网易云音乐', url: 'https://music.163.com', ico: '🎵' },
    { name: '邮箱', url: 'https://mail.google.com', ico: '✉️' },
    { name: '日历', url: 'https://calendar.google.com', ico: '📆' },
    { name: '翻译', url: 'https://translate.google.com', ico: '🌐' },
    { name: 'Twitter', url: 'https://twitter.com', ico: '🐦' },
    { name: 'Notion', url: 'https://notion.so', ico: '🗒️' }
  ];
}

function renderLinks() {
  const grid = $('#links-grid');
  grid.innerHTML = '';
  const links = state.links || defaultLinks();
  links.forEach((l) => {
    const a = document.createElement('a');
    a.className = 'link';
    a.href = l.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.innerHTML = `<div class="ico">${l.ico}</div><div><div class="name">${l.name}</div><div class="host">${new URL(l.url).hostname}</div></div>`;
    grid.appendChild(a);
  });
}

function initSearch() {
  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#search-input').value.trim();
    if (!q) return;
    const base = $('#search-engine').value;
    const url = base + encodeURIComponent(q);
    window.open(url, '_blank', 'noopener,noreferrer');
  });
}

function initEvents() {
  $('#city-search').addEventListener('click', searchCity);
  $('#refresh-quote').addEventListener('click', fetchQuote);
  $('#theme-toggle').addEventListener('click', () => setTheme(state.theme === 'dark' ? 'light' : 'dark'));
}

function initThemeToggle() {
  const saved = localStorage.getItem('theme');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  setTheme(saved || (prefersDark ? 'dark' : 'light'));
}

function boot() {
  initThemeToggle();
  updateClock();
  setInterval(updateClock, 60000);
  initSearch();
  initEvents();
  initWeather();
  fetchQuote();
  renderLinks();
}

document.addEventListener('DOMContentLoaded', boot);

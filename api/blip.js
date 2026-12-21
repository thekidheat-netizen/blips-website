/**
 * The page behind a shared blip link: https://blipsdigital.com/b/<blip id>
 *
 * A blip can only be watched where it was dropped, so this page never shows
 * the video, a still from it, or where exactly it is. It says who dropped it
 * and in which city, and offers to open it in the app (or to get the app).
 * The link preview in Messages / WhatsApp is built from the tags in <head>.
 *
 * Data: the same public reads the app makes, with the publishable key. The
 * database's own rules hide private, friends-only, direct, scheduled and
 * deleted blips from signed-out readers — for those this page says the blip
 * is not available.
 */

const SUPABASE_URL = 'https://obtsdsztblemlbvcrcdy.supabase.co';
// Publishable (client-safe) key — the same one the app and reset-password page use.
const SUPABASE_KEY = 'sb_publishable_dTDdzGCk9ED9wnXScJUzSA_jz6XKYZv';
const APP_STORE_URL = 'https://apps.apple.com/us/app/blips-drop-videos-anywhere/id6753661212';
const APP_STORE_ID = '6753661212';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only https pictures from our own storage are ever put in the page. */
function safeAvatar(url) {
  if (typeof url !== 'string') return null;
  return url.startsWith(SUPABASE_URL + '/storage/v1/object/public/') ? url : null;
}

function timeAgo(iso, now) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return '';
  const minutes = Math.max(0, Math.round(((now || Date.now()) - then) / 60000));
  if (minutes < 2) return 'just now';
  if (minutes < 60) return minutes + ' minutes ago';
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : hours + ' hours ago';
  const days = Math.round(hours / 24);
  if (days < 30) return days === 1 ? 'yesterday' : days + ' days ago';
  const months = Math.round(days / 30);
  if (months < 12) return months === 1 ? '1 month ago' : months + ' months ago';
  const years = Math.round(days / 365);
  return years <= 1 ? '1 year ago' : years + ' years ago';
}

async function readJson(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
      headers: { apikey: SUPABASE_KEY, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** What the page may say about a blip — nothing else is ever fetched. */
async function loadBlipCard(id) {
  const blips = await readJson(
    'blips?id=eq.' + encodeURIComponent(id) + '&select=id,user_id,title,location_name,created_at&limit=1'
  );
  const blip = Array.isArray(blips) ? blips[0] : null;
  if (!blip) return null;
  let user = null;
  try {
    const users = await readJson(
      'users?id=eq.' + encodeURIComponent(blip.user_id) + '&select=username,avatar_url,is_verified&limit=1'
    );
    user = Array.isArray(users) ? users[0] : null;
  } catch (e) {
    user = null; // the page still works without the name
  }
  return {
    id: blip.id,
    username: user && user.username ? String(user.username) : null,
    avatarUrl: user ? safeAvatar(user.avatar_url) : null,
    verified: !!(user && user.is_verified),
    caption: blip.title ? String(blip.title) : null,
    city: blip.location_name ? String(blip.location_name) : null,
    createdAt: blip.created_at,
  };
}

function page({ origin, path, title, description, image, appArgument, body }) {
  const url = origin + path;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Blips">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}${appArgument ? ', app-argument=' + esc(appArgument) : ''}">
<link rel="icon" href="/assets/favicon.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700;900&display=swap" rel="stylesheet">
<style>
  :root { --maroon:#471348; --cream:#F2E9DA; --paper:#FBF7EF; --gold:#C2902F; --soft:rgba(71,19,72,.66); --line:rgba(71,19,72,.12); }
  * { box-sizing:border-box; }
  html,body { margin:0; }
  body { font-family:'Lato',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; background:var(--cream); color:var(--maroon);
         min-height:100vh; display:flex; flex-direction:column; align-items:center; padding:28px 18px calc(28px + env(safe-area-inset-bottom)); }
  .brand img { height:34px; display:block; }
  .card { width:100%; max-width:420px; margin-top:22px; background:var(--paper); border:1px solid #E6DAC6; border-radius:24px;
          padding:26px 22px 22px; text-align:center; box-shadow:0 8px 26px rgba(94,23,66,.10); }
  .face { width:92px; height:92px; border-radius:50%; margin:0 auto; border:3px solid var(--maroon); padding:3px; background:var(--paper); position:relative; }
  .face img, .face .initial { width:100%; height:100%; border-radius:50%; object-fit:cover; display:block; }
  .face .initial { background:#D8CBB8; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:36px; }
  .pin { position:absolute; right:-6px; bottom:-4px; width:30px; height:30px; border-radius:50%; background:var(--gold); border:3px solid var(--paper);
         display:flex; align-items:center; justify-content:center; }
  h1 { font-size:23px; line-height:1.25; font-weight:900; margin:18px 0 0; }
  .where { margin:6px 0 0; font-size:16px; color:var(--soft); }
  .caption { margin:16px 0 0; font-size:17px; font-weight:700; }
  .locked { margin:20px 0 0; padding:14px 14px; border-radius:16px; background:rgba(71,19,72,.07); font-size:15px; line-height:1.45; color:var(--maroon); }
  .locked b { font-weight:900; }
  .btn { display:block; width:100%; margin-top:14px; padding:16px 18px; border-radius:18px; font:inherit; font-weight:900; font-size:17px;
         text-decoration:none; cursor:pointer; border:0; }
  .primary { background:var(--maroon); color:#fff; margin-top:22px; }
  .secondary { background:transparent; color:var(--maroon); border:1.5px solid var(--maroon); }
  .foot { margin-top:22px; font-size:13px; color:var(--soft); text-align:center; }
  .foot a { color:inherit; }
</style>
</head>
<body>
<a class="brand" href="/" aria-label="Blips"><img src="/assets/logo.png" alt="Blips"></a>
${body}
<p class="foot">Blips are short videos you can only watch where they were dropped.<br><a href="/">blipsdigital.com</a></p>
</body>
</html>`;
}

const PIN_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.800 7-13a7 7 0 0 0-7-7zm0 9.500A2.500 2.500 0 1 1 12 6.500a2.500 2.500 0 0 1 0 5z"/></svg>';

/** Tapping "Open in Blips": try the app; if nothing took over, go to the App Store. */
function openScript(appUrl) {
  return `<script>
  (function () {
    var button = document.getElementById('open');
    if (!button) return;
    button.addEventListener('click', function (event) {
      event.preventDefault();
      var left = false;
      document.addEventListener('visibilitychange', function () { if (document.hidden) left = true; });
      window.addEventListener('pagehide', function () { left = true; });
      window.location.href = ${JSON.stringify(appUrl)};
      setTimeout(function () { if (!left) window.location.href = ${JSON.stringify(APP_STORE_URL)}; }, 1600);
    });
  })();
</script>`;
}

function renderBlipPage(card, origin, now) {
  const who = card.username ? '@' + card.username : 'Someone';
  const where = card.city ? ' in ' + card.city : '';
  const title = `${who} dropped a blip${where}`;
  const description = 'You can only watch it where it was dropped. Get within 100 feet to play it — on Blips.';
  const appUrl = 'blipss://blip/viewer?blipId=' + encodeURIComponent(card.id);
  const when = timeAgo(card.createdAt, now);
  const face = card.avatarUrl
    ? `<img src="${esc(card.avatarUrl)}" alt="">`
    : `<div class="initial">${esc((card.username || '?').charAt(0).toUpperCase())}</div>`;
  const body = `<main class="card">
  <div class="face">${face}<span class="pin">${PIN_SVG}</span></div>
  <h1>${esc(who)} dropped a blip</h1>
  <p class="where">${esc([card.city, when].filter(Boolean).join(' · '))}</p>
  ${card.caption ? `<p class="caption">&ldquo;${esc(card.caption)}&rdquo;</p>` : ''}
  <p class="locked"><b>You have to be there.</b> This video only plays within 100 feet of the spot where it was dropped. Open Blips to see where.</p>
  <a class="btn primary" id="open" href="${esc(appUrl)}">Open in Blips</a>
  <a class="btn secondary" href="${APP_STORE_URL}">Get Blips — it's free</a>
</main>
${openScript(appUrl)}`;
  return page({
    origin,
    path: '/b/' + card.id,
    title,
    description,
    image: card.avatarUrl || origin + '/assets/apple-touch-icon.png',
    appArgument: appUrl,
    body,
  });
}

function renderUnavailablePage(origin, path) {
  const body = `<main class="card">
  <h1 style="margin-top:4px">This blip isn't available</h1>
  <p class="where">It may have been removed, or it was shared only with certain people.</p>
  <p class="locked">Blips are short videos dropped at real places. You can only watch one by going where it was left.</p>
  <a class="btn primary" href="${APP_STORE_URL}">Get Blips — it's free</a>
</main>`;
  return page({
    origin,
    path: path || '/',
    title: 'Blips — videos you can only watch where they were dropped',
    description: 'Drop short videos at real places. Your friends have to go there to watch.',
    image: origin + '/assets/apple-touch-icon.png',
    appArgument: null,
    body,
  });
}

async function handler(req, res) {
  const host = (req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || 'blipsdigital.com';
  const origin = 'https://' + String(host).split(',')[0].trim();
  const id = String((req.query && req.query.id) || '').trim();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');

  if (!UUID.test(id)) {
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    res.statusCode = 404;
    return res.end(renderUnavailablePage(origin, '/'));
  }
  try {
    const card = await loadBlipCard(id.toLowerCase());
    if (!card) {
      // Removed, private, or not live yet — also what a mistyped link gets.
      res.setHeader('Cache-Control', 'public, s-maxage=60');
      res.statusCode = 404;
      return res.end(renderUnavailablePage(origin, '/b/' + id.toLowerCase()));
    }
    // Short cache: a blip that is deleted or made private stops being shown within minutes.
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
    res.statusCode = 200;
    return res.end(renderBlipPage(card, origin));
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 503;
    return res.end(renderUnavailablePage(origin, '/b/' + id.toLowerCase()));
  }
}

module.exports = handler;
module.exports.renderBlipPage = renderBlipPage;
module.exports.renderUnavailablePage = renderUnavailablePage;
module.exports.loadBlipCard = loadBlipCard;
module.exports.timeAgo = timeAgo;
module.exports.esc = esc;
module.exports.safeAvatar = safeAvatar;

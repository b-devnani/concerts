(function () {
  const root = document.getElementById('app');
  const $ = (s, el = root) => el.querySelector(s);
  const $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4L19 12z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/></svg>';
  const PREV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5.5v13L8.5 12zM7.5 5.5H5.3v13h2.2z"/></svg>';
  const NEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5.5v13l9.5-6.5zM16.5 5.5h2.2v13h-2.2z"/></svg>';
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 14.6 9l6.2.6-4.7 4.1 1.4 6.1L12 16.6l-5.5 3.2 1.4-6.1-4.7-4.1L9.4 9z"/></svg>';
  const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4.5v10.2a3.3 3.3 0 1 0 2 3V8.4l7-1.6v6.1a3.3 3.3 0 1 0 2 3V3.6z"/></svg>';
  const SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 3.5a7 7 0 1 0 4.3 12.5l4.4 4.4 1.4-1.4-4.4-4.4A7 7 0 0 0 10.5 3.5zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/></svg>';
  const EXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6h-2V7.4l-7.3 7.3-1.4-1.4L16.6 6H14V4zM6 6h5v2H8v8h8v-3h2v5H6V6z"/></svg>';

  /* ---------- dates ---------- */
  // everything here works on "YYYY-MM-DD" strings; 2027-4-3 gets its zeros
  const iso = v => String(v ?? '').trim().replace(/^(\d{4})-(\d{1,2})-(\d{1,2})$/, (_, y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10));
  // the day it is in New York, where the shows are, so tonight's show is still tonight's for a friend abroad
  const TODAY = (() => {
    const p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date()).forEach(({ type, value }) => { p[type] = value; });
    return `${p.year}-${p.month}-${p.day}`;
  })();
  const parts = s => String(s).split('-').map(Number);
  // an upcoming show can have `date: TBA` until its date is announced
  const dated = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const utc = s => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d); };
  const daysFrom = s => Math.round((utc(s) - utc(TODAY)) / 864e5);
  const dowOf = s => DOW[new Date(utc(s)).getUTCDay()];
  const mon = s => MON[parts(s)[1] - 1];
  const day = s => parts(s)[2];
  const monDay = s => `${mon(s)} ${day(s)}`;
  // "Sep 4", or "Sep 4 – 6" and "Jun 30 – Jul 2" for a festival
  const days = c => !c.endDate || c.endDate === c.date ? monDay(c.date)
    : `${monDay(c.date)} – ${c.endDate.slice(0, 7) === c.date.slice(0, 7) ? day(c.endDate) : monDay(c.endDate)}`;
  const when = c => {
    if (!dated(c.date)) return '';
    const [y] = parts(c.date), [endY] = parts(c.endDate || c.date);
    return y === endY ? `${days(c)}, ${y}` : `${monDay(c.date)}, ${y} – ${monDay(c.endDate)}, ${endY}`;
  };
  // "20:00" shows as 8 PM; anything else ("8:00 PM", "7pm") shows as typed
  const clock = t => {
    const [, h, m] = String(t).trim().match(/^(\d{1,2})(?::(\d{2}))?$/) || [];
    if (h === undefined || h > 23) return /^\s*tba\s*$/i.test(t) ? 'time TBA' : String(t);
    return `${h % 12 || 12}${Number(m) ? ':' + m : ''}\u00A0${h < 12 ? 'AM' : 'PM'}`;
  };

  /* ---------- names, photos and made-up covers ---------- */
  // an artist's photo lives at static/img/artists/<slug>.jpg, e.g. "Aminé" → amine.jpg, "D’Banj" → dbanj.jpg
  const fold = v => String(v).normalize('NFD').replace(/[̀-ͯ’'`]/g, '').toLowerCase(); // without accents and apostrophes
  const slug = name => fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const artistPhoto = name => name ? `static/img/artists/${slug(name)}.jpg` : null;
  const trackId = url => (String(url || '').match(/track\/([A-Za-z0-9]+)/) || [])[1] || null;
  const track = id => 'https://open.spotify.com/track/' + encodeURIComponent(id);
  const hash = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h; };
  const inkOf = c => { const n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#0f0f10' : '#ffffff'; };
  const initials = name => String(name).split('(')[0].trim().split(/\s+/).slice(0, 2).map(w => [...w][0] || '').join('').toUpperCase();
  const asText = v => Array.isArray(v) ? v.join(', ') : String(v);
  const COLORS = ['#2d5bff', '#ff3d8b', '#ff8a1f', '#8b5cff', '#d4f02a', '#14b8a6', '#ff4d3d', '#00a8ff', '#f72585', '#ffd60a', '#4c3bff', '#ff6bd6'];
  const PATS = ['pat-rings', 'pat-diag', 'pat-circles'];
  const look = seed => { const h = hash(seed), c = COLORS[h % COLORS.length]; return { c, k: inkOf(c), pat: PATS[(h >>> 3) % PATS.length] }; };
  const paint = el => {
    const L = look(el.dataset.seed);
    el.style.setProperty('--c', L.c); el.style.setProperty('--k', L.k);
    if (el.dataset.solid == null) { el.classList.remove(...PATS); el.classList.add(L.pat); }
  };
  const recolor = (el = root) => $$('[data-seed]', el).forEach(paint);
  const photo = (src, alt) => src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : '';
  const art = (cls, seed, label, src, alt, solid) =>
    `<span class="${cls} pl-cv ph${src ? ' has-photo' : ''}" data-seed="${esc(seed)}"${solid ? ' data-solid' : ''}><b>${esc(label)}</b>${photo(src, alt)}</span>`;
  root.addEventListener('error', e => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && root.contains(t)) { const box = t.closest('.ph, .pl-face'); if (box) box.classList.remove('has-photo'); t.remove(); }
  }, true);

  /* ---------- the data, from the YAML files in contents/ ---------- */
  // a list from one of the files; an empty bullet in it is skipped
  const list = (v, what) => {
    if (v != null && !Array.isArray(v)) throw new Error(`${what} should be a list, with a dash in front of each entry`);
    return (v || []).filter(x => x != null);
  };
  function build(showsDoc, lists, introDoc, songs) {
    const fromArtists = key => list(lists[key], `${key} in contents/artists.yml`);
    const shows = list(Array.isArray(showsDoc) ? showsDoc : showsDoc.concerts, 'concerts in contents/concerts.yml').map(c => {
      const end = iso(c.end_date);
      return { ...c, date: iso(c.date), end_date: dated(end) ? end : null };
    });
    const status = c => String(c.status || '').trim().toLowerCase();
    // a show you've marked Attended is past even on its own date, so a review shows up the same night
    // a show whose date isn't out yet (TBA) is upcoming, after the dated ones
    const isUp = c => status(c) !== 'attended' && (!dated(c.date) || (c.end_date || c.date) >= TODAY);
    // a Maybe whose day went by was skipped: it's in neither list, unless it gets marked Attended
    const went = shows.filter(c => !isUp(c) && status(c) !== 'maybe');
    const up = shows.filter(isUp).sort((a, b) => (dated(b.date) - dated(a.date)) || (dated(a.date) ? utc(a.date) - utc(b.date) : 0)).map(c => ({
      artist: c.artist, date: c.date, endDate: c.end_date, time: c.time, venue: c.venue, city: c.city,
      maybe: status(c) === 'maybe', friends: c.companions, tickets: c.link, notes: c.notes || null,
      song: c.song, songId: trackId(c.spotify), preview: c.preview || null, length: c.length, photo: artistPhoto(c.artist)
    }));
    const time = c => dated(c.date) ? utc(c.date) : 0;
    const past = went.slice().sort((a, b) => time(b) - time(a)).map(c => ({
      artist: c.artist, date: c.date, endDate: c.end_date, venue: c.venue, city: c.city, genre: c.genre,
      score: c.rating, price: c.price, friends: c.companions, pronoun: String(c.pronoun || '').trim().toLowerCase(),
      highlights: c.highlights, wishlist: c.wishlist, review: c.review, hook: c.hook, notes: c.notes || null,
      photo: c.photo || null, artistPhoto: c.seen_as ? artistPhoto(c.seen_as) : null
    }));

    // every artist I've seen: "(x3)" is how many times; a past show adds its performance to the artist in its seen_as
    const known = {};
    const add = (name, row) => (known[name] = known[name] || []).push(row);
    went.filter(c => c.seen_as).forEach(c => add(String(c.seen_as), { year: dated(c.date) ? c.date.slice(0, 4) : null, score: c.rating ?? null, place: c.place || null }));
    Object.entries(lists.punch_details || {}).forEach(([name, rows]) => list(rows, `${name} in contents/artists.yml`).forEach(r =>
      add(name, { year: r.year != null ? String(r.year) : null, score: r.score ?? null, place: r.place || null, note: r.note || null })));
    // oldest first; a performance with no year is an older memory, so it goes first
    Object.values(known).forEach(rows => rows.sort((a, b) => (a.year || '0000').localeCompare(b.year || '0000')));
    const seen = fromArtists('seen').map(raw => {
      const typed = String(raw), times = typed.match(/\(x(\d+)\)/);
      let name = typed.replace(/\s*\(x\d+\)/, '').trim(), note = null;
      const n = name.match(/^(.*?)\s*\((.*)\)\s*$/);
      if (n) { name = n[1]; note = n[2]; }
      // a new show counts as soon as it's added, even before its artist's "(x2)" is raised
      const rows = known[name] || [], count = Math.max(times ? Number(times[1]) : 1, rows.length);
      const punches = [...rows, ...Array(count - rows.length).fill(null)];
      // a performance's note ("Opener with Rema") goes next to the name, with its year when it's one of several
      if (!note) note = rows.filter(p => p.note).map(p => count > 1 && p.year ? `${p.note}, ${p.year}` : p.note).join(' · ') || null;
      return { name, note, count, punches, photo: artistPhoto(name) };
    });
    const checklist = key => ({
      title: (lists[key] || {}).title || '',
      artists: list((lists[key] || {}).artists, `artists under ${key} in contents/artists.yml`).map(raw => {
        const typed = String(raw), name = typed.replace(/\s*✅️?/g, '').trim();
        const n = name.match(/^(.*?)\s*\((.*)\)\s*$/);
        return { typed, name: n ? n[1] : name, seen: typed.includes('✅'), photo: artistPhoto(n ? n[1] : name) };
      })
    });
    // favourites name artists in their own styling; "Aminé" finds "Amine" in seen by its slug
    const bySlug = Object.fromEntries(seen.map(a => [slug(a.name), a]));
    const favConcerts = fromArtists('fav_concerts').map(fc => {
      const a = bySlug[slug(fc.artist)] || { punches: [] };
      const p = a.punches.find(p => p && String(p.year) === String(fc.year) && p.place === fc.place) || {};
      return { name: fc.artist || '', photo: artistPhoto(fc.artist), year: fc.year, place: fc.venue || fc.place, score: p.score ?? null, rank: fc.rank, review: fc.review };
    });
    const songOf = s => s && { title: String(s.title || ''), artists: s.artists || '', id: trackId(s.spotify), preview: s.preview || null, length: s.length };
    const intro = introDoc || {};
    return {
      intro: intro.intro || '', me: intro.photo || null, hollup: songOf(intro.hollup), credits: intro.credits || '',
      shoutout: intro.shoutout ? { text: String(intro.shoutout), name: intro.shoutout_name || '', link: intro.shoutout_link || '' } : null,
      songs: songs.map(songOf).filter(s => s.id),
      up, past, seen,
      dieList: checklist('need_to_see'), tagAlong: checklist('tag_along'),
      favArtists: fromArtists('fav_artists').map(String).map(name => ({ name, photo: artistPhoto(name) })),
      favArtistsAlso: fromArtists('fav_artists_also').map(String).map(name => ({ name, photo: artistPhoto(name) })),
      favConcerts,
      totals: { artists: seen.length, performances: seen.reduce((n, a) => n + a.count, 0) }
    };
  }

  /* ---------- side A ---------- */
  let D = null;
  const thisYear = () => parts(TODAY)[0];
  // "12 seen this year"; until a new year has its first show, last year's: "12 seen in 2026"
  function seenLately() {
    const years = D.past.filter(s => dated(s.date)).map(s => parts(s.date)[0]).filter(v => v <= thisYear()); // a later one is a slip
    const y = years.length ? Math.max(...years) : thisYear();
    return { n: years.filter(v => v === y).length, label: y === thisYear() ? 'seen this year' : `seen in ${y}` };
  }
  // a past show's score, or null while it has none
  const scoreOf = s => s.score != null && s.score !== '' && Number.isFinite(Number(s.score)) ? Number(s.score) : null;
  function tiles() {
    const most = D.seen.slice().sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))[0];
    const years = D.seen.flatMap(a => a.punches).filter(p => p && p.year).map(p => Number(p.year)).filter(Number.isFinite);
    const backs = [['artists', D.totals.artists], ['performances', D.totals.performances], most ? [most.name, '×' + most.count] : ['', ''], ['live since', years.length ? Math.min(...years) : thisYear()]];
    const upTile = s => s && { seed: s.artist, small: s.artist, big: dated(s.date) ? `${mon(s.date)}\u00A0${day(s.date)}` : 'TBA', photo: s.photo };
    const pastTile = s => s && { seed: s.artist, small: s.artist, big: `${scoreOf(s) ?? '–'}/10`, photo: s.artistPhoto || s.photo };
    // the next two shows and the two latest past shows, preferring past shows that have an artist photo
    const shown = [...new Set([...D.past.filter(s => s.artistPhoto), ...D.past])];
    const fronts = [upTile(D.up[0]), pastTile(shown[0]), pastTile(shown[1]), upTile(D.up[1])];
    const spare = [...D.up.slice(2).map(upTile), ...shown.slice(2).map(pastTile)];
    return fronts.map((t, i) => ({ ...(t || spare.shift() || { seed: 'tile' + i, small: '', big: '' }), backSmall: backs[i][0], backBig: String(backs[i][1]) }));
  }
  const mosaic = () => tiles().map(t => `<span class="pl-tile"><span class="pl-face pl-cv${t.photo ? ' has-photo' : ''}" data-seed="${esc(t.seed)}">${t.photo ? `<img src="${esc(t.photo)}" alt="" decoding="async">` : ''}<small>${esc(t.small)}</small><b>${esc(t.big)}</b></span><span class="pl-face back"><small>${esc(t.backSmall)}</small><b>${esc(t.backBig)}</b></span></span>`).join('');

  function introHtml() {
    let songDone = false;
    const word = D.hollup && D.hollup.id ? new RegExp(`\\b${D.hollup.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`) : null;
    return String(D.intro).split('\n\n').map(par => {
      let h = esc(par);
      h = h.replace('click here', 'click <button class="pl-song-link" type="button" data-flip="b" aria-label="See every show and the lists">here</button>');
      if (word && !songDone && word.test(h)) {
        songDone = true;
        h = h.replace(word, `<button class="pl-song-link" type="button" data-song="hollup" aria-label="Play ${esc(D.hollup.title)}">${esc(D.hollup.title)}</button>`);
      }
      return `<p>${h.replace(/\n/g, '<br>')}</p>`;
    }).join('');
  }

  function pastYearsLabel() {
    const yrs = [...new Set(D.past.filter(s => dated(s.date)).map(s => parts(s.date)[0]))].sort((a, b) => a - b);
    if (!yrs.length) return String(thisYear());
    return yrs.length === 1 ? String(yrs[0]) : `${yrs[0]}–${yrs[yrs.length - 1]}`;
  }

  function upRow(s, i) {
    const has = dated(s.date), n = has ? daysFrom(s.date) : null;
    const cd = !has ? 'date TBA' : n === 0 ? 'tonight' : n === 1 ? 'tomorrow' : n < 0 ? 'on now' : `${n} days`;
    const meta = [has && days(s), s.venue, s.city, s.time && clock(s.time)].filter(Boolean).map(esc).join(' · ');
    const tix = /^https?:\/\//i.test(s.tickets || '') ? `<a class="mx-tix" href="${esc(s.tickets)}" target="_blank" rel="noopener">Tickets</a>` : '';
    return `<li class="mx-up${s.maybe ? ' is-maybe' : ''}">
      ${has ? `<div class="mx-cal" aria-hidden="true"><span>${mon(s.date)}</span><b>${day(s.date)}</b><span>${dowOf(s.date)}</span></div>` : '<div class="mx-cal is-tba" aria-hidden="true"><span>date</span><b>TBA</b></div>'}
      <div>
        <div class="mx-top">${art('mx-thumb', s.artist, initials(s.artist), s.photo, s.artist, true)}<h3>${esc(s.artist)}</h3>${s.maybe ? '<span class="mx-chip is-maybe">Maybe</span>' : ''}</div>
        ${meta ? `<span class="mx-meta">${meta}</span>` : ''}
        ${s.notes ? `<span class="mx-meta">${esc(s.notes)}</span>` : ''}
        <div class="mx-line"><span class="mx-chip">${esc(cd)}</span><span>friends: ${esc(s.friends || 'TBD')}</span>${tix}</div>
        ${s.songId ? `<button class="mx-fav" type="button" data-song="up-${i}" aria-label="Play ${esc(s.song)}"><i>${PLAY}</i><span>${esc(s.song)}</span>${s.length ? `<em>${esc(s.length)}</em>` : ''}</button>` : ''}
      </div></li>`;
  }

  function pastRow(s, i) {
    const sc = scoreOf(s), hasScore = sc !== null;
    return `<li><button type="button" class="mx-past" data-i="${i}" aria-haspopup="dialog">
      ${art('mx-cov', s.artist, initials(s.artist), s.photo, s.artist)}
      <span class="mx-main"><b>${esc(s.artist)}</b><span class="mx-meta">${[when(s), s.venue].filter(Boolean).map(esc).join(' · ')}</span>${s.hook ? `<span class="mx-hl mx-hook">${esc(s.hook)}</span>` : s.highlights ? `<span class="mx-hl">${esc(asText(s.highlights))}</span>` : ''}</span>
      <span class="mx-score${hasScore ? holeCls(sc) : ''}" aria-label="${hasScore ? `${sc} out of 10` : 'Not rated'}"><b>${hasScore ? sc : '–'}</b><small>/10</small></span>
      <span class="mx-past-go" aria-hidden="true">›</span>
    </button></li>`;
  }

  function sideA() {
    const lately = seenLately();
    return `<header class="pl-head pl-tint">
        <div class="pl-head-in">
          <button class="pl-mosaic" type="button" aria-pressed="false" aria-label="Turn the cover over">${mosaic()}<span class="pl-mosaic-hint" aria-hidden="true">↻</span></button>
          <div class="pl-head-copy">
            <h1 class="pl-title">concerts</h1>
            <p class="pl-meta"><b>${D.up.length}</b> upcoming · <b>${lately.n}</b> ${lately.label}</p>
          </div>
        </div>
      </header>
      <div class="pl-wrap">
        <section class="mx-blk" aria-label="Upcoming">
          <h2 class="mx-h"><span class="pl-lt">upcoming</span> <small>${D.up.length} ${D.up.length === 1 ? 'show' : 'shows'}</small></h2>
          <ol class="mx-list mx-up-list">${D.up.length ? D.up.map(upRow).join('') : '<li class="empty">Nothing booked yet.</li>'}</ol>
        </section>
        <section class="mx-blk" aria-label="Been there">
          <h2 class="mx-h"><span class="pl-lt">been there</span> <small>${pastYearsLabel()}</small></h2>
          <ol class="mx-list mx-past-list">${D.past.map(pastRow).join('')}</ol>
        </section>
        ${shout()}
      </div>`;
  }
  // the thank-you line at the very bottom of each side
  function shout() {
    const s = D.shoutout; if (!s) return '';
    let h = esc(s.text);
    if (s.name && /^https?:\/\//.test(s.link)) h = h.replace(esc(s.name), `<a href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.name)}</a>`);
    return `<p class="pl-shout">${h}</p>`;
  }

  /* ---------- a past show's sheet ---------- */
  let sheetFrom = null, sheetIndex = -1;
  const modalScreen = window.matchMedia('(min-width: 768px)');
  function story(c) {
    const f = c.friends, p = c.price && String(c.price).trim();
    const who = !f || /^\s*tb[ad]\s*$/i.test(f) ? '' : /^(alone|solo)$/i.test(f) ? 'I went solo' : `I went with <b>${esc(f)}</b>`;
    const paid = !p ? '' : /^free\b/i.test(p) ? `got in free${esc(p.slice(4))}` : `paid <b>${esc(p)}</b>`;
    const said = who && paid ? `${who} and ${paid}` : who || (paid && `I ${paid}`);
    return said && !/[.!?](<\/b>)?$/.test(said) ? `${said}.` : said; // "got in free!" has its mark already
  }
  function openSheet(i, from) {
    const s = D.past[i]; if (!s) return;
    // stepping to the next or previous show while the sheet is open (no `from`): keep it scrolled to the bottom,
    // so the buttons stay under the finger instead of jumping with each review's length
    const stepping = from === undefined && !$('.mx-sheet').hidden;
    const stepDir = stepping && sheetIndex >= 0 ? Math.sign(i - sheetIndex) : 0;
    sheetIndex = i;
    const sc = scoreOf(s), hasScore = sc !== null;
    const wish = s.pronoun === 'he' ? 'Wish He Performed' : s.pronoun === 'she' ? 'Wish She Performed' : "Wish I'd Heard";
    const sets = [];
    if (s.highlights) sets.push(`<div><dt>The highlights</dt><dd>${esc(asText(s.highlights))}</dd></div>`);
    if (s.wishlist) sets.push(`<div><dt>${wish}</dt><dd>${esc(asText(s.wishlist))}</dd></div>`);
    if (s.review) sets.push(`<div><dt>Review</dt><dd>${String(s.review).split('\n').filter(l => l.trim()).map(l => `<p>${esc(l)}</p>`).join('')}</dd></div>`);
    if (s.notes) sets.push(`<div><dt>Notes</dt><dd>${esc(s.notes)}</dd></div>`);
    const prevShow = i > 0 ? D.past[i - 1] : null;
    const nextShow = i < D.past.length - 1 ? D.past[i + 1] : null;
    const sh = $('.mx-sheet');
    sh.innerHTML = `<div class="mx-grab" aria-hidden="true"></div>
      <div class="mx-pin"><button type="button" class="mx-x" aria-label="Close">✕</button></div>
      <div class="mx-sh-grid">
        <div class="mx-sh-media">
          ${art('mx-shcov', s.artist, initials(s.artist), s.photo, s.artist)}
        </div>
        <div class="mx-sh-body">
          ${s.genre ? `<p class="mx-kick">${esc(s.genre)}</p>` : ''}
          <h3 class="mx-shtitle">${esc(s.artist)}</h3>
          <span class="mx-meta">${[[s.venue, s.city].filter(Boolean).join(', '), when(s)].filter(Boolean).map(esc).join(' · ')}</span>
          <div class="mx-shscore${hasScore ? holeCls(sc) : ''}"><b>${hasScore ? sc : '–'}</b><span>/10</span></div>
          ${story(s) ? `<p class="mx-said">${story(s)}</p>` : ''}
          ${sets.length ? `<dl class="mx-sets">${sets.join('')}</dl>` : ''}
        </div>
      </div>
      ${D.past.length > 1 ? `<div class="mx-sh-nav">
        <button type="button" class="mx-sh-step" data-sheet-nav="${i - 1}"${prevShow ? '' : ' disabled'}><span aria-hidden="true">‹</span><span>${prevShow ? esc(prevShow.artist) : 'newest'}</span></button>
        <span class="mx-sh-pos">${i + 1} / ${D.past.length}</span>
        <button type="button" class="mx-sh-step is-next" data-sheet-nav="${i + 1}"${nextShow ? '' : ' disabled'}><span>${nextShow ? esc(nextShow.artist) : 'oldest'}</span><span aria-hidden="true">›</span></button>
      </div>` : ''}`;
    recolor(sh);
    // the blurred copy behind the picture; a full address, since a url() in a variable resolves against the stylesheet's folder
    if (s.photo) {
      const cov = $('.mx-shcov', sh);
      cov.style.setProperty('--ph', `url(${JSON.stringify(new URL(s.photo, document.baseURI).href)})`);
      // and under that, the picture's average colour at the blur's brightness, so a gap in the blur matches it
      const im = $('img', cov), tint = () => {
        try {
          const n = 12, cv = document.createElement('canvas'); cv.width = cv.height = n;
          const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, n, n);
          const d = cx.getImageData(0, 0, n, n).data, t = [0, 0, 0];
          for (let k = 0; k < d.length; k += 4) { t[0] += d[k]; t[1] += d[k + 1]; t[2] += d[k + 2]; }
          cov.style.setProperty('--phc', `rgb(${t.map(v => Math.round(v / (n * n) * .55)).join(',')})`);
        } catch (_) { /* keep the dark fallback */ }
      };
      if (im) { if (im.complete && im.naturalWidth) tint(); else im.addEventListener('load', tint, { once: true }); }
    }
    $$('.mx-past.is-active').forEach(el => el.classList.remove('is-active'));
    const activeRow = from || $(`.mx-past[data-i="${i}"]`);
    if (activeRow && activeRow.classList) activeRow.classList.add('is-active');
    if (from !== undefined) sheetFrom = from || null;
    sh.setAttribute('aria-modal', String(modalScreen.matches));
    sh.hidden = false; sh.scrollTop = stepping ? sh.scrollHeight : 0;
    const bd = $('.mx-backdrop'); if (bd) bd.hidden = false;
    root.classList.add('has-sheet');
    document.documentElement.classList.add('modal-open');
    holdPage(true); syncStep();
    if (from !== undefined) $('.mx-x', sh).focus({ preventScroll: true });
    // the step button that was pressed is rebuilt above; give its replacement the focus so the page doesn't move, or the
    // show itself when that button is out of shows
    else if (stepping) { const b = $(stepDir < 0 ? '.mx-sh-step:not(.is-next)' : '.mx-sh-step.is-next', sh); (b.disabled ? sh : b).focus({ preventScroll: true }); }
  }
  function closeSheet(restore = true) {
    const sh = $('.mx-sheet');
    if (sh.hidden) return;
    sh.hidden = true;
    sheetIndex = -1;
    sh.setAttribute('aria-modal', 'false');
    const bd = $('.mx-backdrop'); if (bd) bd.hidden = true;
    root.classList.remove('has-sheet');
    document.documentElement.classList.remove('modal-open');
    holdPage(false); syncStep();
    $$('.mx-past.is-active').forEach(el => el.classList.remove('is-active'));
    if (restore && sheetFrom && root.contains(sheetFrom)) sheetFrom.focus({ preventScroll: true });
    sheetFrom = null;
  }
  // the page behind an open show is out of reach for Tab and screen readers too, until the show closes
  const holdPage = on => $$('.pl-bar, .pl-side').forEach(el => { el.inert = on; });
  // an open show is a step of its own in the browser's history, so a phone's back button closes it instead of leaving the
  // page. The step is only there while a show is open: closing it any other way steps back out of it
  const steps = window.history, onStep = () => Boolean(steps.state && steps.state.show);
  let steppingOut = false;
  function syncStep() {
    const open = !$('.mx-sheet').hidden;
    if (steppingOut || open === onStep()) return;
    if (open) {
      // a phone can scroll the page behind a show; without this, the browser would scroll it back as the step goes
      steps.scrollRestoration = 'manual';
      steps.pushState({ show: true, y: window.scrollY }, '');
      steps.scrollRestoration = 'auto'; // but coming back from another page with the show open does keep its place
    } else { steppingOut = true; steps.back(); }
  }
  window.addEventListener('popstate', () => {
    if (steppingOut) steppingOut = false; else if (!onStep()) closeSheet();
    syncStep();
    setTimeout(() => { if (!onStep()) steps.scrollRestoration = 'auto'; }); // the page's place is the browser's to keep again
  });

  /* ---------- side B ---------- */
  let sortBy = 'az', searchQuery = '';
  function pinned(list, key) {
    const seenN = list.artists.filter(a => a.seen).length;
    return `<div class="pl-pin mx-${key}" data-pin="${key}">
      <button class="pl-pin-main" type="button" aria-expanded="false" aria-controls="pin-${key}">
        <span class="pl-pin-art pl-cv" data-seed="pinned-${key}">${key === 'die' ? STAR : NOTE}</span>
        <span><span class="pl-t">${esc(list.title)}</span>
          <span class="pl-pin-sub">${list.artists.length} artists${key === 'die' ? ` · <i>${seenN} seen</i>` : ''}</span></span>
        <span class="pl-caret" aria-hidden="true">›</span>
      </button>
      <ul class="pl-pin-list" id="pin-${key}" hidden>${list.artists.map(a => `<li class="${a.seen ? 'is-seen' : ''}">${art('mx-av', a.name, initials(a.name), a.photo, a.name, true)}${key === 'die' ? `<span class="mx-nm">${esc(a.typed.replace(/\s*✅️?/g, ''))}</span>${a.seen ? '<span class="vh"> (seen)</span>' : ''}` : `<span>${esc(a.typed)}</span>`}</li>`).join('')}</ul>
    </div>`;
  }
  const holeCls = n => Number(n) === 10 ? ' is-10' : Number(n) === 9 ? ' is-9' : '';
  function punch(p) {
    if (!p) return '<span class="pl-hole" role="img" aria-label="a performance"></span>';
    const label = ['a performance', p.year, p.score != null ? p.score + ' out of 10' : '', p.place].filter(Boolean).join(', ');
    return `<span class="pl-punch" role="img" aria-label="${esc(label)}"><i class="pl-yr" aria-hidden="true">${esc(p.year || '')}</i><span class="pl-hole${holeCls(p.score)}" aria-hidden="true">${p.score == null ? '' : esc(p.score)}</span><i class="pl-pl" aria-hidden="true">${esc(p.place || '')}</i></span>`;
  }
  // scores out of 10 on an artist's performances; artists with none sort last
  const scoresOf = a => a.punches.map(p => p && scoreOf(p)).filter(n => n != null);
  const topScore = a => scoresOf(a).length ? Math.max(...scoresOf(a)) : -1;
  const avgScore = a => scoresOf(a).length ? scoresOf(a).reduce((x, y) => x + y, 0) / scoresOf(a).length : -1;
  const fmtAvg = n => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');
  function artistRows() {
    const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
    const sorts = {
      az: byName,
      most: (a, b) => b.count - a.count || byName(a, b),
      top: (a, b) => topScore(b) - topScore(a) || avgScore(b) - avgScore(a) || b.count - a.count || byName(a, b),
      avg: (a, b) => avgScore(b) - avgScore(a) || topScore(b) - topScore(a) || b.count - a.count || byName(a, b)
    };
    // names also match without their accents, punctuation and spaces: "Aminé" finds Amine, "D-Banj" D’Banj and "Ne-Yo" NeYo
    const plain = v => fold(v).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const q = searchQuery.trim().toLowerCase(), key = plain(q), apart = new RegExp(`(^| )${[...key.replace(/ /g, '')].join(' ?')}`, 'u');
    const hit = v => v && (String(v).toLowerCase().includes(q) || (key && (plain(v).includes(key) || apart.test(plain(v)))));
    const list = (q ? D.seen.filter(a => [a.name, a.note, ...a.punches.flatMap(p => p ? [p.place, p.year] : [])].some(hit))
      : D.seen.slice()).sort(sorts[sortBy] || byName);
    if (!list.length) return '<li class="empty pl-search-empty">No matching artists.</li>';
    return list.map(a => `<li class="pl-artist${a.punches.some(p => p && p.year) ? ' has-yr' : ''}${a.punches.some(p => p && p.place) ? ' has-pl' : ''}">
      ${art('pl-ava', a.name, [...a.name][0] || '', a.photo, a.name, true)}
      <span class="pl-an">${esc(a.name)}${a.note ? ` <small>${esc(a.note)}</small>` : ''}</span>
      <span class="pl-ac">${sortBy === 'avg' && scoresOf(a).length ? `${fmtAvg(avgScore(a))} avg` : `×${a.count}`}</span>
      <span class="pl-holes" aria-label="${a.count} ${a.count === 1 ? 'performance' : 'performances'}">${a.punches.map(punch).join('')}</span>
    </li>`).join('');
  }
  function sideB() {
    return `<div class="pl-b-band pl-tint"><div class="pl-wrap">
        <div class="pl-b-head"><h2><span class="pl-lt">all-time</span></h2><p>${D.totals.artists} artists · ${D.totals.performances} performances</p></div>
        <div class="mx-chips" role="group" aria-label="Show">
          <button class="mx-fchip" type="button" data-filter="all" aria-pressed="true">all</button>
          <button class="mx-fchip" type="button" data-filter="die" aria-pressed="false">need to see</button>
          <button class="mx-fchip" type="button" data-filter="tag" aria-pressed="false">tag along</button>
          <button class="mx-fchip" type="button" data-filter="seen" aria-pressed="false">seen</button>
        </div>
      </div></div>
      <div class="pl-wrap">
        <div class="mx-pins" data-filter="all">
          ${pinned(D.dieList, 'die')}
          ${pinned(D.tagAlong, 'tag')}
        </div>
        <div class="mx-seenwrap">
          <div class="pl-sort"><h3><span class="pl-lt">artists i've seen</span></h3>
            <label class="pl-search">${SEARCH}<input class="pl-search-in" type="search" placeholder="search artists…" aria-label="Search artists I've seen" autocomplete="off" /><button class="pl-search-x" type="button" aria-label="Clear search" hidden>×</button></label>
            <div class="pl-sort-btns">
              <button class="pl-sortbtn" type="button" data-sort="az" aria-pressed="true">A–Z</button>
              <button class="pl-sortbtn" type="button" data-sort="most" aria-pressed="false">Most seen</button>
              <button class="pl-sortbtn" type="button" data-sort="top" aria-pressed="false" aria-label="Highest rating">Highest</button>
              <button class="pl-sortbtn" type="button" data-sort="avg" aria-pressed="false" aria-label="Highest average rating">Highest avg</button>
            </div>
          </div>
          <ul class="pl-artists">${artistRows()}</ul>
        </div>
        ${D.credits ? `<p class="pl-credits">${esc(D.credits)}</p>` : ''}
        ${shout()}
      </div>`;
  }
  function setPin(key, open) {
    const pin = $(`.mx-${key}`);
    $('.pl-pin-main', pin).setAttribute('aria-expanded', String(open));
    $(`#pin-${key}`).hidden = !open;
    pin.classList.toggle('is-open', open);
  }
  function applyFilter(f) {
    $$('.mx-fchip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === f)));
    const pins = $('.mx-pins');
    if (pins) { pins.dataset.filter = f; pins.hidden = f === 'seen'; }
    $('.mx-die').hidden = !(f === 'all' || f === 'die');
    $('.mx-tag').hidden = !(f === 'all' || f === 'tag');
    $('.mx-seenwrap').hidden = !(f === 'all' || f === 'seen');
    if (f === 'die') setPin('die', true);
    if (f === 'tag') setPin('tag', true);
  }

  /* ---------- about: the intro, fav artists and fav concerts ---------- */
  const favArtistRows = () => D.favArtists.map((a, i) => `<li class="pl-fav">
      <span class="pl-fav-n">${i + 1}</span>
      ${art('pl-fav-ava', a.name, [...a.name][0] || '', a.photo, a.name, true)}
      <span class="pl-fav-main"><b>${esc(a.name)}</b></span>
    </li>`).join('');
  const favAlso = () => D.favArtistsAlso.length ? `<ul class="pl-favs-also" aria-label="more fav artists">${D.favArtistsAlso.map(a => `<li>
      ${art('pl-fav-ava', a.name, [...a.name][0] || '', a.photo, a.name, true)}
      <small>${esc(a.name)}</small>
    </li>`).join('')}</ul>` : '';
  // a fav concert opens to its short review, word for word; one open at a time keeps the view on one screen
  const favConcertRows = () => D.favConcerts.map((c, i) => `<li>
      <button class="pl-fav pl-fav-btn" type="button" aria-expanded="false" aria-controls="fc-${i}"${c.review ? '' : ' disabled'}>
        <span class="pl-fav-n">${esc(c.rank != null ? c.rank : i + 1)}</span>
        ${art('pl-fav-ava', c.name, [...c.name][0] || '', c.photo, c.name, true)}
        <span class="pl-fav-main"><b>${esc(c.name)}</b><small>${esc(c.place)} · ${esc(c.year)}</small></span>
        ${c.score != null ? `<span class="pl-hole${holeCls(c.score)}" role="img" aria-label="${esc(c.score)} out of 10">${esc(c.score)}</span>` : '<span></span>'}
        ${c.review ? '<span class="pl-caret" aria-hidden="true">›</span>' : ''}
      </button>
      ${c.review ? `<div class="pl-fav-rev" id="fc-${i}" hidden>${String(c.review).split('\n').map(l => `<p>${esc(l)}</p>`).join('')}</div>` : ''}
    </li>`).join('');
  function aboutHtml() {
    const lately = seenLately();
    return `<div class="pl-about-in">
        <button class="pl-about-close" type="button" aria-label="Close about"><b aria-hidden="true">×</b> close</button>
        <div class="pl-about-head">
          ${D.me ? `<span class="pl-me ph has-photo">${photo(D.me, '')}</span>` : ''}
          <div><h2 tabindex="-1">about</h2>
          <p class="pl-about-sub">${D.up.length} upcoming · ${lately.n} ${lately.label} · ${D.totals.artists} artists all-time</p></div>
        </div>
        <div class="pl-ab-tabs" role="tablist" aria-label="About">
          <button class="pl-ab-tab" type="button" role="tab" aria-selected="true" aria-controls="ab-intro" data-panel="intro">about</button>
          ${D.favArtists.length ? '<button class="pl-ab-tab" type="button" role="tab" aria-selected="false" aria-controls="ab-artists" data-panel="artists">fav artists</button>' : ''}
          ${D.favConcerts.length ? '<button class="pl-ab-tab" type="button" role="tab" aria-selected="false" aria-controls="ab-concerts" data-panel="concerts">fav concerts</button>' : ''}
        </div>
        <div class="pl-about-grid">
          <div class="pl-desc" id="ab-intro" role="tabpanel" data-panel="intro">${introHtml()}</div>
          ${D.favArtists.length ? `<div id="ab-artists" role="tabpanel" aria-label="fav artists" data-panel="artists" hidden><h3 class="pl-ab-sec-h">fav artists</h3><ol class="pl-favs">${favArtistRows()}</ol>${favAlso()}</div>` : ''}
          ${D.favConcerts.length ? `<div id="ab-concerts" role="tabpanel" aria-label="fav concerts" data-panel="concerts" hidden><h3 class="pl-ab-sec-h">fav concerts</h3><ol class="pl-favs">${favConcertRows()}</ol></div>` : ''}
        </div>
      </div>`;
  }
  function toggleFavReview(btn) {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    $$('#ab-concerts .pl-fav-btn').forEach(b => {
      const on = b === btn && open, rev = document.getElementById(b.getAttribute('aria-controls'));
      b.setAttribute('aria-expanded', String(on)); if (rev) rev.hidden = !on;
    });
  }
  let aboutTab = 'intro';
  const wideAbout = window.matchMedia('(min-width: 960px)');
  function syncAboutLayout() {
    if (wideAbout.matches) {
      $$('.pl-about [role="tabpanel"]').forEach(el => { el.hidden = false; });
      root.classList.remove('is-tight', 'is-tighter');
      return;
    }
    $$('.pl-ab-tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.panel === aboutTab)));
    $$('.pl-about [role="tabpanel"]').forEach(el => { el.hidden = el.dataset.panel !== aboutTab; });
    fitAbout();
  }
  function showAboutPanel(name) {
    aboutTab = name;
    syncAboutLayout();
  }
  // the intro should fit one screen: if it runs past the bottom, the text steps down a size (twice at most).
  // The screen is measured with the browser's bars showing (100svh), and the size is picked again only when the width
  // changes: picking it on every height change made it flip back and forth in Instagram's browser, whose top bar slides
  // in and out as the page changes height, which changed the size again.
  function screenHeight() {
    const probe = document.createElement('div');
    probe.style.cssText = 'height: 100svh; left: 0; pointer-events: none; position: fixed; top: 0; visibility: hidden;';
    document.body.append(probe);
    const h = probe.offsetHeight || window.innerHeight;
    probe.remove();
    return h;
  }
  let fitWidth = 0;
  function fitAbout() {
    root.classList.remove('is-tight', 'is-tighter');
    if (wideAbout.matches || window.innerWidth >= 680) return;
    const intro = $('#ab-intro'), foot = intro && intro.lastElementChild;
    if (!intro || intro.hidden || !foot) return;
    fitWidth = window.innerWidth;
    const about = $('.pl-about'), before = foot.previousElementSibling, h = screenHeight();
    // about is a screen tall at least and pushes the footnote to its bottom; the text fits if it would without that push
    const push = () => Math.max(0, foot.offsetTop - (before ? before.offsetTop + before.offsetHeight + (parseFloat(getComputedStyle(intro).rowGap) || 0) : intro.offsetTop));
    const over = () => about.offsetHeight - push() > h + 1;
    if (over()) root.classList.add('is-tight');
    if (over()) root.classList.add('is-tighter');
  }
  let aboutOpener = null, aboutScroll = 0;
  const aboutOpen = () => !$('.pl-about').hidden;
  function openAbout(opener) {
    closeSheet(false);
    aboutOpener = opener || null;
    aboutScroll = window.scrollY;
    $('.pl-a').hidden = true; $('.pl-b').hidden = true; $('.pl-about').hidden = false;
    root.classList.add('is-about'); $('.pl-who').setAttribute('aria-expanded', 'true');
    window.scrollTo(0, 0); syncAboutLayout();
    $('.pl-about-close').focus({ preventScroll: true });
  }
  function closeAbout(restore = true) {
    if (!aboutOpen()) return;
    $('.pl-about').hidden = true;
    $('.pl-a').hidden = root.dataset.side !== 'a'; $('.pl-b').hidden = root.dataset.side !== 'b';
    root.classList.remove('is-about'); $('.pl-who').setAttribute('aria-expanded', 'false');
    if (restore) { window.scrollTo(0, aboutScroll); if (aboutOpener) aboutOpener.focus({ preventScroll: true }); }
    aboutOpener = null;
  }

  // the intro's "click here" goes to side B with a back button, which reopens about over the side it was opened from;
  // flipping the record any other way drops it
  let backTo = null;
  function flipFromAbout() {
    const from = { side: root.dataset.side, opener: aboutOpener, scroll: aboutScroll };
    flip('b');
    backTo = from; root.classList.add('has-back');
  }
  function goBack() {
    const from = backTo;
    if (!from) return;
    flip(from.side);
    openAbout(from.opener);
    aboutScroll = from.scroll;
  }

  // the record's "flip to B" / "flip to A" label is a one-time hint per side: once the record has been used to flip
  // to a side, the label for that direction never shows again (remembered across visits)
  const LEARNED_KEY = 'concerts.flipLearned';
  const learned = new Set();
  try { (localStorage.getItem(LEARNED_KEY) || '').split('').forEach(s => { if (s === 'a' || s === 'b') learned.add(s); }); } catch (e) {}
  function recHint() {
    const rec = $('.pl-rec'), lbl = rec && $('.pl-rec-lbl', rec);
    if (!lbl) return;
    const next = root.dataset.side === 'a' ? 'b' : 'a';
    lbl.textContent = `flip to ${next.toUpperCase()}`;
    rec.classList.toggle('is-learned', learned.has(next));
  }
  function learnFlip(side) {
    if (learned.has(side)) return;
    learned.add(side);
    try { localStorage.setItem(LEARNED_KEY, [...learned].join('')); } catch (e) {}
  }
  recHint();

  function flip(to) {
    backTo = null; root.classList.remove('has-back');
    closeAbout(false); closeSheet(false);
    const side = to || (root.dataset.side === 'a' ? 'b' : 'a');
    if (!to) learnFlip(side); // only a flip made with the record itself counts as learning it
    root.dataset.side = side;
    $('.pl-a').hidden = side !== 'a';
    $('.pl-b').hidden = side !== 'b';
    const rec = $('.pl-rec'), disc = $('.pl-rec-disc', rec) || rec;
    disc.classList.remove('is-turning'); void disc.offsetWidth; disc.classList.add('is-turning');
    setTimeout(() => { disc.querySelector('span').textContent = side.toUpperCase(); }, 200);
    setTimeout(() => disc.classList.remove('is-turning'), 520);
    recHint();
    rec.setAttribute('aria-label', side === 'a' ? 'Flip to side B' : 'Flip to side A');
    window.scrollTo(0, 0);
  }

  /* ---------- the player: the bar at the bottom is the only one ---------- */
  // It plays Spotify's own 30-second clip of each song (the song's `preview` link) in the page, so nothing else ever
  // shows up to play it (docs/adr/0002). A song without a clip opens on Spotify instead.
  let queue = [], cur = null;
  const history = [];
  const audio = new Audio();
  audio.preload = 'none';
  let loaded = null; // the id of the song in the audio element
  const ready = () => Boolean(cur) && loaded === cur.id; // it's the song in the player
  function randomSong() {
    const others = queue.filter(s => !cur || s.id !== cur.id);
    return others[Math.floor(Math.random() * others.length)] || queue[0];
  }
  // the next song is picked, and its album art fetched, ahead of time, so a skip fades straight to its colour
  let upNext = null;
  function pickNext() { upNext = randomSong(); if (upNext) new Image().src = songArt(upNext.id); }
  function mini() {
    return `<div class="pl-mini-swipe" aria-roledescription="swipe to change song" tabindex="0"><span class="pl-mini-cover"></span><div style="min-width:0"><div class="pl-mini-t"></div><div class="pl-mini-a"></div></div></div>
      <a class="pl-icon pl-mini-ext" target="_blank" rel="noopener" aria-label="Open on Spotify" title="Open on Spotify">${EXT}</a>
      <button class="pl-icon pl-mini-prev" type="button" aria-label="Previous song" disabled>${PREV}</button>
      <button class="pl-icon pl-mini-next" type="button" aria-label="Next song">${NEXT}</button>
      <button class="pl-mini-play" type="button">${PLAY}</button>
      <div class="pl-mini-bar" role="slider" aria-label="Seek preview" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0"><i></i></div>`;
  }
  const songFor = key => {
    if (key === 'hollup') return D.hollup;
    const s = /^up-\d+$/.test(key || '') ? D.up[Number(key.slice(3))] : null;
    return s && s.songId ? { title: s.song || '', artists: s.artist || '', id: s.songId, preview: s.preview, length: s.length } : null;
  };
  function showState() {
    if (!cur) return;
    const on = ready() && !audio.paused;
    const btn = $('.pl-mini-play');
    btn.innerHTML = on ? PAUSE : PLAY;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${cur.title} by ${cur.artists}`);
    const prevBtn = $('.pl-mini-prev');
    if (prevBtn) prevBtn.disabled = history.length === 0;
    // the play buttons in the page: on upcoming shows, and the intro's "Hollup"
    $$('[data-song]').forEach(b => {
      const s = songFor(b.dataset.song), mine = Boolean(on && s && s.id === cur.id), icon = $('i', b);
      b.classList.toggle('is-on', mine);
      if (s) b.setAttribute('aria-label', `${mine ? 'Pause' : 'Play'} ${s.title}`);
      if (icon) icon.innerHTML = mine ? PAUSE : PLAY;
    });
  }
  // a song's album art lives at static/img/songs/<Spotify track id>.jpg
  const songArt = id => `static/img/songs/${encodeURIComponent(id)}.jpg`;
  function paintSong() {
    if (!cur) return;
    const id = cur.id;
    $('.pl-mini-cover').innerHTML = art('pl-cover', id, [...cur.title][0] || '', songArt(id), '', true);
    paint($('.pl-mini-cover [data-seed]'));
    $('.pl-mini-t').textContent = cur.title;
    $('.pl-mini-a').textContent = cur.artists;
    const ext = $('.pl-mini-ext');
    if (ext) { ext.href = track(id); ext.setAttribute('aria-label', `Open ${cur.title} on Spotify`); }
    bar();
    // the song's colour tints the header, side B, the about page and the player, fading from the last song's (see --hc in main.css).
    // It's the album art's own colour, so it waits for the art; only a song without art gets a made-up one.
    // The art is loaded apart from the player's cover, which the browser skips while about hides the player
    const pic = new Image();
    pic.src = songArt(id);
    pic.decode().then(() => artColour(pic), () => null)
      .then(c => { if (cur.id === id) $$('.pl-tint').forEach(el => el.style.setProperty('--hc', c || look(id).c)); });
    pickNext(); showState();
  }
  // keeps the colour's hue but lifts dull or very dark ones, so the header reads like Spotify's (greys stay grey)
  function lively(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l0 = (max + min) / 2, d = max - min;
    let h = 0, s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0;
    if (d) {
      h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      if (h < 0) h += 6;
    }
    const s = s0 < 0.08 ? s0 : Math.max(s0, 0.45), l = Math.min(Math.max(l0, 0.34), 0.58);
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h % 2 + 2) % 2 - 1)), m = l - c / 2;
    const [R, G, B] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
    const hex = v => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return `#${hex(R)}${hex(G)}${hex(B)}`;
  }
  // the album art's main colour: an average that leans on its most colourful, mid-bright pixels
  function artColour(img) {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 24;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0, 24, 24);
      const px = cx.getImageData(0, 0, 24, 24).data;
      let r = 0, g = 0, b = 0, w = 0;
      for (let i = 0; i < px.length; i += 4) {
        const R = px[i], G = px[i + 1], B = px[i + 2], max = Math.max(R, G, B), min = Math.min(R, G, B);
        const sat = max ? (max - min) / max : 0, lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
        const k = 0.02 + sat * sat * (lum > 0.12 && lum < 0.9 ? 1 : 0.15);
        r += R * k; g += G * k; b += B * k; w += k;
      }
      return lively(r / w, g / w, b / w);
    } catch (err) {
      return null;
    }
  }
  function setSong(s, record = true) {
    if (!s || (cur && s.id === cur.id)) return;
    if (record && cur) history.push(cur);
    const keepPlaying = !audio.paused;
    cur = s; paintSong();
    if (keepPlaying) play(); else audio.pause();
  }
  const nextSong = () => setSong(upNext);
  const prevSong = () => { if (history.length) setSong(history.pop(), false); };

  // play() runs inside the tap itself, which is what lets phones start the sound
  function play() {
    if (!cur) return;
    if (!cur.preview) { audio.pause(); window.open(track(cur.id), '_blank', 'noopener'); return; }
    if (loaded !== cur.id) { audio.src = cur.preview; loaded = cur.id; }
    $('.pl-mini-play').classList.add('is-loading');
    audio.play().catch(() => $('.pl-mini-play').classList.remove('is-loading'));
  }
  function togglePlay() {
    if (ready() && !audio.paused) audio.pause(); else play();
  }
  function playSong(s) {
    if (!s || !s.id) return;
    if (cur && s.id === cur.id) return togglePlay();
    if (cur) history.push(cur);
    cur = s; paintSong();
    play();
  }
  const bar = () => {
    const d = ready() ? audio.duration : 0, pct = d ? audio.currentTime / d * 100 : 0;
    $('.pl-mini-bar i').style.setProperty('--pct', `${pct}%`);
    $('.pl-mini-bar').setAttribute('aria-valuenow', String(Math.round(pct)));
  };
  audio.addEventListener('timeupdate', bar);
  audio.addEventListener('playing', () => { $('.pl-mini-play').classList.remove('is-loading'); showState(); });
  audio.addEventListener('waiting', () => $('.pl-mini-play').classList.add('is-loading'));
  audio.addEventListener('pause', () => { if (audio.paused) $('.pl-mini-play').classList.remove('is-loading'); showState(); });
  audio.addEventListener('ended', () => { audio.currentTime = 0; bar(); showState(); });
  window.addEventListener('pagehide', () => audio.pause()); // or Safari shows it as playing when you come back to a silent page
  // a clip that failed is forgotten, so the next tap on play loads it again
  audio.addEventListener('error', () => { loaded = null; $('.pl-mini-play').classList.remove('is-loading'); showState(); });

  function wireSwipe() {
    // the song follows a finger going sideways. A finger scrolling the page often starts here too, and can drift far to
    // the side before the browser takes over and cancels the swipe: that one must not skip the song, so once it goes more up or
    // down than sideways, the song is back in its place. Only the first finger on the screen counts, or the mouse's main button
    const sw = $('.pl-mini-swipe');
    let from = null, dx = 0;
    const slide = x => { dx = x; sw.style.transform = x ? `translateX(${x}px)` : ''; sw.style.opacity = x ? String(1 - Math.min(Math.abs(x) / 220, .6)) : ''; };
    sw.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button || e.ctrlKey) return; from = [e.clientX, e.clientY]; sw.classList.add('is-drag'); sw.setPointerCapture(e.pointerId); });
    sw.addEventListener('pointermove', e => {
      if (!from || !e.isPrimary) return;
      const x = e.clientX - from[0], y = e.clientY - from[1];
      slide(Math.abs(x) > 8 && Math.abs(x) > Math.abs(y) ? x : 0);
    });
    const end = e => {
      if (!from || !e.isPrimary) return;
      const went = e.type === 'pointerup' ? dx : 0;
      from = null; sw.classList.remove('is-drag'); slide(0);
      if (went < -48) nextSong(); else if (went > 48) prevSong();
    };
    sw.addEventListener('pointerup', end);
    sw.addEventListener('pointercancel', end);
    sw.addEventListener('dragstart', e => e.preventDefault()); // a mouse in Safari would pick up the title or the cover instead
    sw.addEventListener('keydown', e => { if (modified(e)) return; if (e.key === 'ArrowRight') nextSong(); if (e.key === 'ArrowLeft') prevSong(); });

    const prog = $('.pl-mini-bar');
    const seek = e => {
      if (!cur || !cur.preview) return;
      const r = prog.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      if (ready() && audio.duration) {
        audio.currentTime = ratio * audio.duration;
        bar();
      } else {
        const id = cur.id; // the song may have changed by the time a clip has loaded
        play();
        audio.addEventListener('loadedmetadata', () => { if (loaded === id && audio.duration) { audio.currentTime = ratio * audio.duration; bar(); } }, { once: true });
      }
    };
    prog.addEventListener('click', seek);
    prog.addEventListener('keydown', e => {
      if (!ready() || !audio.duration || modified(e)) return;
      if (e.key === 'ArrowRight') { audio.currentTime = Math.min(audio.duration, audio.currentTime + 3); bar(); }
      if (e.key === 'ArrowLeft') { audio.currentTime = Math.max(0, audio.currentTime - 3); bar(); }
    });
  }

  /* ---------- events ---------- */
  function refreshArtists() {
    $('.pl-artists').innerHTML = artistRows();
    recolor($('.pl-artists'));
  }
  root.addEventListener('input', e => {
    const inp = e.target.closest('.pl-search-in');
    if (!inp || !D) return;
    searchQuery = inp.value;
    const clr = $('.pl-search-x');
    if (clr) clr.hidden = !searchQuery;
    refreshArtists();
  });
  root.addEventListener('click', e => {
    const t = e.target;
    if (!D) return;
    if (t.closest('.pl-rec')) return flip();
    if (t.closest('[data-flip="b"]')) return aboutOpen() ? flipFromAbout() : flip('b');
    if (t.closest('.pl-back')) return goBack();
    if (t.closest('[data-song]')) return playSong(songFor(t.closest('[data-song]').dataset.song));
    if (t.closest('.pl-who')) return openAbout(t.closest('.pl-who'));
    if (t.closest('.pl-about-close')) return closeAbout();
    const favBtn = t.closest('.pl-fav-btn');
    if (favBtn) return toggleFavReview(favBtn);
    const abTab = t.closest('.pl-ab-tab');
    if (abTab) return showAboutPanel(abTab.dataset.panel);
    const mosaicBtn = t.closest('.pl-mosaic');
    if (mosaicBtn) {
      // restart the swing, and swap sides (the CSS does the swap halfway through each tile's swing)
      mosaicBtn.classList.remove('is-flipping'); void mosaicBtn.offsetWidth; mosaicBtn.classList.add('is-flipping');
      const turned = mosaicBtn.classList.toggle('is-turned');
      mosaicBtn.setAttribute('aria-pressed', String(turned));
      return;
    }
    if (t.closest('.mx-x') || t.closest('.mx-backdrop')) return closeSheet();
    const step = t.closest('[data-sheet-nav]');
    if (step && !step.disabled) return openSheet(Number(step.dataset.sheetNav));
    const row = t.closest('.mx-past');
    if (row) return openSheet(Number(row.dataset.i), row);
    if (t.closest('.pl-mini-prev')) return prevSong();
    if (t.closest('.pl-mini-next')) return nextSong();
    if (t.closest('.pl-mini-play')) return togglePlay();
    const chip = t.closest('.mx-fchip');
    if (chip) return applyFilter(chip.dataset.filter);
    const pin = t.closest('.pl-pin-main');
    if (pin) return setPin(pin.parentElement.dataset.pin, pin.getAttribute('aria-expanded') !== 'true');
    if (t.closest('.pl-search-x')) {
      searchQuery = '';
      const inp = $('.pl-search-in');
      if (inp) { inp.value = ''; inp.focus(); }
      $('.pl-search-x').hidden = true;
      return refreshArtists();
    }
    const sb = t.closest('.pl-sortbtn');
    if (sb) {
      sortBy = sb.dataset.sort;
      $$('.pl-sortbtn').forEach(b => b.setAttribute('aria-pressed', String(b === sb)));
      refreshArtists();
    }
  });
  // an arrow with Alt, Ctrl, Cmd or Shift is the browser's own shortcut, e.g. Alt+Left to go back
  const modified = e => e.altKey || e.ctrlKey || e.metaKey || e.shiftKey;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!$('.mx-sheet').hidden) { e.preventDefault(); closeSheet(); }
      else if (aboutOpen()) { e.preventDefault(); closeAbout(); }
      return;
    }
    if (!$('.mx-sheet').hidden && !modified(e) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.closest('.pl-mini-in'))) return;
      const nextIdx = e.key === 'ArrowRight' ? sheetIndex + 1 : sheetIndex - 1;
      if (nextIdx >= 0 && nextIdx < D.past.length) { e.preventDefault(); openSheet(nextIdx); }
    }
  });
  wideAbout.addEventListener('change', () => { if (D && aboutOpen()) syncAboutLayout(); });
  window.addEventListener('resize', () => { if (D && aboutOpen() && window.innerWidth !== fitWidth) fitAbout(); });

  /* ---------- load ---------- */
  // a preview can hand the files over in window.CONCERTS_FILES instead of the page fetching them
  const load = path => (window.CONCERTS_FILES && path in window.CONCERTS_FILES ? Promise.resolve(window.CONCERTS_FILES[path])
    : fetch(path).then(r => { if (!r.ok) throw new Error(`${path} could not be fetched (${r.status})`); return r.text(); })).then(t => {
      try { return jsyaml.load(t, { schema: jsyaml.FAILSAFE_SCHEMA.extend({ implicit: [jsyaml.types.null] }) }) || {}; } // as typed: 25.50 and 007 stay that way
      catch (e) { throw new Error(e.mark ? `there's a typo in ${path}, on line ${e.mark.line + 1} or somewhere above it, often a missing dash, a missing " or a missing space after a colon (${e.reason})` : `${path}: ${e.message}`); }
    });
  Promise.all([load('contents/concerts.yml'), load('contents/artists.yml'), load('contents/intro.yml'),
    load('contents/playlist.yml').then(p => list(p.songs, 'songs in contents/playlist.yml')).catch(e => { console.error(e); return []; })])
    .then(([shows, lists, intro, songs]) => {
      D = build(shows, lists, intro, songs);
      if (D.me) $('.pl-who-face').innerHTML = `<img src="${esc(D.me)}" alt="">`;
      $('.pl-a').innerHTML = sideA();
      $('.pl-b').innerHTML = sideB();
      $('.pl-about').innerHTML = aboutHtml();
      $('.pl-mini-in').innerHTML = mini();
      queue = D.songs.length ? D.songs : [D.hollup, ...D.up.map((s, i) => songFor('up-' + i))].filter(s => s && s.id);
      cur = queue[Math.floor(Math.random() * queue.length)] || null;
      if (!cur) $('.pl-mini-in').hidden = true;
      recolor(); paintSong(); wireSwipe();
      // reloading with a show open leaves its step behind: back to where it was opened
      if (onStep()) window.scrollTo(0, steps.state.y); else steps.scrollRestoration = 'auto';
      syncStep();
    })
    .catch(e => {
      console.error(e);
      $('.pl-a').innerHTML = `<p class="empty" style="padding: 80px 16px">The concert list could not be loaded: ${esc(e.message)}.</p>`;
    });
})();

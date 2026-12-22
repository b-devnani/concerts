// Checks the files in contents/ for slips: a typo, a date that doesn't exist, a photo that isn't there.
//
// Run it from the repository folder after editing:  node tools/check.js
// GitHub runs it on every push too (.github/workflows/check.yml) and emails when it finds a problem.
const fs = require('fs');
const yaml = require('../static/js/js-yaml.min.js');

// the headings in each file, of which it can't do without the first
const HEADINGS = {
  concerts: ['concerts'],
  artists: ['seen', 'need_to_see', 'tag_along', 'fav_artists', 'fav_artists_also', 'fav_concerts', 'punch_details'],
  intro: ['intro', 'hollup', 'photo', 'credits', 'shoutout', 'shoutout_name', 'shoutout_link'],
  playlist: ['songs']
};
// the fields of a show, a song, a performance and a fav concert
const SHOW = `artist date end_date time venue city country genre place status rating price companions hook seen_as photo
  highlights wishlist review notes link pronoun song spotify preview length`.split(/\s+/);
const SONG = ['title', 'artists', 'spotify', 'preview', 'length'];
const PERFORMANCE = ['year', 'score', 'place', 'note'];
const FAV_CONCERT = ['artist', 'rank', 'year', 'place', 'venue', 'review'];

let problems = 0;
const tell = (kind, file, line, text) => console.log(process.env.GITHUB_ACTIONS ? `::${kind} file=${file},line=${line}::${text}`
  : `${kind === 'warning' ? 'Note: ' : ''}${file}, line ${line}: ${text}`);

// one of the files, with ways to go through it and to say something about a line in it: a problem fails the check, a note doesn't
function read(name) {
  const file = `contents/${name}.yml`, starts = new Map(), open = [];
  const say = (line, text) => { problems++; tell('error', file, line, text); };
  let text, doc, ran = [];
  try {
    text = fs.readFileSync(file, 'utf8');
    doc = yaml.load(text, {
      schema: yaml.FAILSAFE_SCHEMA.extend({ implicit: [yaml.types.null] }), // every value as typed, like on the page
      // every value comes by here, with its line. Some slips still load, but not as they were meant: a lost quote, a # in a text
      listener(event, state) {
        if (event === 'open') return open.push([state.line, state.input.slice(state.position)]);
        const [line, from] = open.pop(), value = state.result, again = starts.get(value) === line;
        starts.set(value, line);
        if (value instanceof Object || again) return; // (a name in a list comes by twice)
        const first = value === null ? null : from.trimStart()[0], bare = first && !`"'|>`.includes(first);
        if (first === '"' && state.line > line) ran = [line, state.line]; // a quote that only closes on a line further down
        if (bare && /^[^"]*"$/.test(value) && !/\d['’]\s*\d+"$/.test(value)) { // (5'2" is fine)
          if (ran[1] === line) say(ran[0] + 1, 'this is missing its closing "');
          else say(line + 1, `this ends with a " but doesn't start with one (if it belongs there, put the text on a line of its own under |-, like the reviews)`);
        }
        if (/^ *#[^#\s]/.test(bare ? state.input.slice(state.position) : value === null ? from : '')) say(line + 1, `everything from the # on is left out (put quotes around the text if it belongs there, or a space after the # if it's a remark)`);
      }
    }) || {};
  } catch (e) {
    if (e.mark) say(e.mark.line + 1, `there's a typo on this line or somewhere above it, often a missing dash, a missing " or a missing space after a colon (${e.reason})`);
    else if (text) say(text.split('\n').findLastIndex(l => /^(---|\.\.\.)/.test(l)) + 1, `take this line out: the page can't read a file with a line of --- or ... in it`);
    else say(1, 'this file is missing');
    return {};
  }
  const lines = text.split('\n'), words = lines.map(l => l.replace(/^[\s-]*["']?/, ''));
  const deep = n => n < 0 ? null : lines[n].search(/[^\s-]/); // how far in a line starts, behind its dash
  // the line of a field in a show, a song or the whole file: as far in as its first field. Without that field, the line the show or song starts on
  const at = (item, field) => {
    const from = starts.get(item) || 0, has = (key, n) => n >= from && words[n].startsWith(key) && /^["']?\s*:/.test(words[n].slice(key.length));
    if (!(item instanceof Object && field in item)) return from + 1;
    const first = words.findIndex((w, n) => has(Object.keys(item)[0], n));
    return Math.max(from, words.findIndex((w, n) => has(field, n) && deep(n) === deep(first))) + 1;
  };
  const problem = (item, field, text) => say(at(item, field), text);
  const others = (item, known) => item instanceof Object && !Array.isArray(item) ? Object.keys(item).filter(k => !known.includes(k)) : [];
  const fields = (item, known, name) => others(item, known).forEach(k => problem(item, k, `${name}: ${k} isn't a field the page knows`));

  const headings = HEADINGS[name], strange = others(doc, headings);
  strange.forEach(k => problem(doc, k, `${k} isn't a heading the page knows (${headings.join(', ')})`));
  if (!strange.length && !doc[headings[0]]) say(1, `the heading ${headings[0]}: is missing, or has nothing under it`);

  return {
    doc, problem, fields,
    note: (item, field, text) => tell('warning', file, at(item, field), text),
    // what's in a list, leaving out what can't be right. Shows, songs and performances have fields (`known`), other lists hold names
    list(parent, key, known) {
      const value = parent && parent[key];
      if (value == null) return [];
      if (!Array.isArray(value)) { problem(parent, key, `${key} should be a list, with a dash in front of each entry`); return []; }
      let from = starts.get(value);
      return value.filter(entry => {
        if (entry instanceof Object) {
          from = starts.get(entry) ?? from; // (in a list on one line it has none)
          if (!known) { say(from + 1, 'this name needs quotes around it, because of the colon in it'); return false; }
          const who = entry.artist || entry.title || key;
          fields(entry, known, who);
          known.filter(k => [entry[k]].flat().some(v => v instanceof Object)).forEach(k => problem(entry, k, `${who}: ${k} needs quotes around its text, because of the colon or brackets in it`));
          return true;
        }
        if (entry !== null && !known) return true;
        // a bare dash, or a bare name where there should be fields: its line is the first like it after the entry before
        const n = lines.findIndex((l, n) => n >= from && (entry === null ? /^\s*-\s*(#.*)?$/.test(l) : /^\s*-/.test(l) && words[n].startsWith(entry)));
        if (n >= 0) from = n;
        say(from + 1, entry === null ? 'this entry is empty: a dash with nothing after it' : `"${entry}" is only a name here; it needs its fields, like the other entries`);
        from++;
        return false;
      });
    }
  };
}
const concerts = read('concerts'), artists = read('artists'), intro = read('intro'), playlist = read('playlist');
if (problems) process.exit(1); // the files refer to each other, so without one of them everything else would look wrong

// "2027-4-3" → "2027-04-03", or null for anything that isn't a day in the calendar
const date = v => {
  const [, y, m, d] = String(v).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/) || [], day = new Date(Date.UTC(y, m - 1, d));
  return y && day.getUTCMonth() === m - 1 && day.getUTCDate() === Number(d) ? day.toISOString().slice(0, 10) : null;
};
const today = date(new Date().toLocaleDateString('sv', { timeZone: 'America/New_York' }));
const trackId = url => (String(url || '').match(/track\/([A-Za-z0-9]+)/) || [])[1];
const slug = name => String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// a song the player plays needs its link; its clip and its album art are nice to have
function song(from, item, name) {
  const id = trackId(item.spotify);
  if (!id) return from.problem(item, 'spotify', `${name}: spotify should be the link to a song (https://open.spotify.com/track/...)`);
  if (!item.preview) from.note(item, 'spotify', `${name} has no clip yet, so play opens Spotify instead; python3 tools/clips.py adds it`);
  if (!fs.existsSync(`static/img/songs/${id}.jpg`)) from.note(item, 'spotify', `${name} has no album art yet, so the player shows a coloured cover; it goes in static/img/songs/${id}.jpg`);
}
// a score out of 10, or nothing while there isn't one
function score(from, item, field, name) {
  if (item[field] != null && !(Number(item[field]) >= 0 && Number(item[field]) <= 10)) from.problem(item, field, `${name}: ${field} is ${item[field]}, but it should be a number from 0 to 10`);
}
// a picture in the repository, or a web address
function photo(from, item, name) {
  if (item.photo && !/^https?:/.test(item.photo) && !fs.existsSync(item.photo)) from.problem(item, 'photo', `${name}: there's no picture at ${item.photo}`);
}

const seen = artists.list(artists.doc, 'seen').map(v => v.replace(/\s*\(.*\)\s*$/, '').trim()); // "Rema (x5)" is Rema
const brackets = name => /\)\s*$/.test(name) ? '; leave out the brackets' : '';
const performances = []; // "artist's slug, year, place" of every one the page knows
const shows = concerts.list(concerts.doc, 'concerts', SHOW);
shows.forEach(c => {
  const name = c.artist || 'This show', status = String(c.status || '').trim().toLowerCase();
  const wrong = (field, text) => concerts.problem(c, field, `${name}: ${text}`);
  const day = date(c.date), tba = /^tb[ad]$/i.test(String(c.date).trim()), over = day && (date(c.end_date) || day) < today;
  const upcoming = status !== 'attended' && !over, went = !upcoming && status !== 'maybe';
  if (!c.artist) wrong('artist', 'artist is missing');
  if (!day && !(tba && status !== 'attended')) wrong('date', c.date == null ? 'date is missing' : `date is ${c.date}, but it should be a real day like 2027-04-13${status === 'attended' ? '' : ', or TBA'}`);
  if (status === 'attended' && day > today) wrong('date', `date is ${c.date}, but a show marked Attended can't be in the future`);
  if (c.end_date != null && !date(c.end_date)) wrong('end_date', `end_date is ${c.end_date}, but it should be a real day like 2027-04-13`);
  else if (c.end_date != null && day && date(c.end_date) < day) wrong('end_date', `end_date is ${c.end_date}, before the show starts`);
  if (!['', 'maybe', 'attended'].includes(status)) wrong('status', `status is ${c.status}, but it should be Maybe or Attended, or left out`);
  score(concerts, c, 'rating', name);
  // an upcoming show plays its song and has a Tickets button; a photo and seen_as only count once it has been
  if (upcoming && c.spotify) song(concerts, c, c.song || name);
  if (upcoming && c.link && !/^https?:\/\/|^\s*tb[ad]\s*$/i.test(c.link)) wrong('link', `link is ${c.link}, but without https:// in front there's no Tickets button`);
  if (went) photo(concerts, c, name);
  if (went && c.seen_as && !seen.includes(String(c.seen_as))) wrong('seen_as', `seen_as is ${c.seen_as}, who isn't under seen in contents/artists.yml, spelled like that${brackets(c.seen_as)}`);
  if (status === 'maybe' && over) concerts.note(c, 'status', `${name}: this Maybe has passed, so the page leaves it out; mark it Attended if you went`);
  if (went && c.seen_as && day) performances.push(`${slug(c.seen_as)}, ${day.slice(0, 4)}, ${c.place || ''}`);
});

const details = artists.doc.punch_details || {};
Object.keys(details).forEach(name => {
  if (!seen.includes(name)) artists.problem(details, name, `${name} isn't under seen, spelled like that, so these performances don't show${brackets(name)}`);
  artists.list(details, name, PERFORMANCE).forEach(p => {
    score(artists, p, 'score', name);
    if (p.year && (p.year < 1950 || p.year > Number(today.slice(0, 4)))) artists.problem(p, 'year', `${name}: year is ${p.year}, but it should be the year you saw them`);
    performances.push(`${slug(name)}, ${p.year || ''}, ${p.place || ''}`);
  });
});
artists.list(artists.doc, 'fav_concerts', FAV_CONCERT).forEach(f => {
  if (!performances.includes(`${slug(f.artist)}, ${f.year || ''}, ${f.place || ''}`)) artists.problem(f, 'artist', `${['artist', 'year', 'place'].map(k => f[k] || `no ${k}`).join(', ')}: this fav concert isn't one of the artist's performances, so it shows without a score`);
});
['fav_artists', 'fav_artists_also'].forEach(key => artists.list(artists.doc, key));
['need_to_see', 'tag_along'].forEach(key => { artists.fields(artists.doc[key], ['title', 'artists'], key); artists.list(artists.doc[key], 'artists'); });

const songs = playlist.list(playlist.doc, 'songs', SONG);
songs.forEach(s => song(playlist, s, s.title || 'This song'));
if (intro.doc.hollup) { intro.fields(intro.doc.hollup, SONG, 'hollup'); song(intro, intro.doc.hollup, 'hollup'); }
photo(intro, intro.doc, 'photo');

if (problems) process.exitCode = 1;
else console.log(`No problems: ${shows.length} shows, ${seen.length} artists seen, ${songs.length} songs.`);

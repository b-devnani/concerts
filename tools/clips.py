"""Adds Spotify's 30-second clip link (`preview:`) to every song in contents/ that has a `spotify:` link but no clip yet.

Run it from the repository folder after adding a song:  python3 tools/clips.py
"""
import http.client
import re
import urllib.request

FILES = {'contents/playlist.yml': '    ', 'contents/concerts.yml': '    ', 'contents/intro.yml': '  '}
UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
LINK = r'''spotify: *["']?https://open\.spotify\.com/(?:intl-[\w-]+/)?track/([A-Za-z0-9]+)'''  # links copied abroad have an /intl-de/ in them


def clip(track_id):
    request = urllib.request.Request(f'https://open.spotify.com/embed/track/{track_id}', headers={'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9'})
    html = urllib.request.urlopen(request, timeout=30).read().decode('utf-8', 'replace')
    found = re.search(r'https://p\.scdn\.co/mp3-preview/[A-Za-z0-9]+', html)
    return found.group(0) if found else None


def add_clips(path, indent):
    songs = re.split(r'\n(?=  - )', open(path, encoding='utf-8').read())
    for i, song in enumerate(songs):
        song = re.sub(rf'''\n{indent}preview:[ \t]*(?:""|\'\'|null|~)?[ \t]*(?=\n(?!{indent} )|$)''', '', song)  # one that was left empty gets filled in
        link = re.search(rf'^(?:{indent}|  - ){LINK}.*$', song, re.M)
        if not link or re.search(rf'^(?:{indent}|  - )preview:', song, re.M):
            continue
        try:
            found = clip(link.group(1))
        except (OSError, http.client.HTTPException) as error:  # a dead link or a lost connection: on to the next song
            print(f'{path}: {link.group(1)} -> no clip, {error}')
            continue
        print(f'{path}: {link.group(1)} -> {found or "no clip found"}')
        if found:
            songs[i] = f'{song[:link.end()]}\n{indent}preview: "{found}"{song[link.end():]}'
            open(path, 'w', encoding='utf-8').write('\n'.join(songs))


if __name__ == '__main__':
    for path, indent in FILES.items():
        add_clips(path, indent)

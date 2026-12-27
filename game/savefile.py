"""Safe save files (QA B8). Pure Python, no UPBGE: tested by game/test_savefile.py.

write() puts the text in a new file first and then swaps it in, so a crash in the middle
never leaves half a save. It keeps the last KEEP saves: save.json, save.1.json, save.2.json.
read() gives the newest save that parse() accepts, so one damaged file does not stop the game."""
import os

KEEP = 3


def _old(path, i):
    """save.json -> save.<i>.json (i = 0 is the file itself)."""
    if i == 0:
        return path
    base, ext = os.path.splitext(path)
    return '%s.%d%s' % (base, i, ext)


def write(path, text):
    """Write text to path through a temp file; move older saves down one place."""
    tmp = path + '.tmp'
    try:
        with open(tmp, 'w', encoding='utf8') as f:
            f.write(text)
            f.flush()
            os.fsync(f.fileno())
    except BaseException:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise
    for i in range(KEEP - 1, 0, -1):
        if os.path.exists(_old(path, i - 1)):
            os.replace(_old(path, i - 1), _old(path, i))
    os.replace(tmp, path)


def read(path, parse):
    """(parse(text), file used) for the newest save that parses, or None."""
    for i in range(KEEP):
        p = _old(path, i)
        if not os.path.exists(p):
            continue
        try:
            with open(p, encoding='utf8') as f:
                return parse(f.read()), p
        except Exception as e:  # damaged: try the older one
            print('Last Light: save %s is damaged (%s), trying an older one' % (os.path.basename(p), e), flush=True)
    return None

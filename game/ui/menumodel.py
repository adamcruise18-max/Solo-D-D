"""Pause menu, quit question and death screen (QA B5/B6/B7). Pure Python, no UPBGE:
tested by game/test_menu.py, drawn by game/ui/menu.py, used by game/main.py.

key(name) takes 'esc', 'enter' or a letter and gives the action for main.py to do:
None, 'resume', 'save', 'save_quit', 'quit', 'new' or 'load'."""

TITLE, TEXT, KEY = 'title', 'text', 'key'


class Menu:
    def __init__(self):
        self.state = None   # None, 'pause', 'quit', 'new' or 'dead'
        self.dead = None

    def is_open(self):
        return self.state is not None

    def update(self, dead):
        """Each frame with view()['dead']: a death opens the death screen; a new life closes it."""
        self.dead = dead
        if dead and self.state != 'dead':
            self.state = 'dead'
        elif not dead and self.state == 'dead':
            self.state = None

    def key(self, k):
        s = self.state
        if s is None:
            if k == 'esc':
                self.state = 'pause'
            return None
        if s == 'pause':
            if k in ('esc', 'enter'):
                self.state = None
                return 'resume'
            if k == 's':
                return 'save'
            if k == 'q':
                self.state = 'quit'
            if k == 'n':
                self.state = 'new'
            return None
        if s == 'new':
            if k == 'y':
                self.state = None
                return 'new'
            if k in ('n', 'esc'):
                self.state = 'pause'
            return None
        if s == 'quit':
            if k == 'y':
                return 'save_quit'
            if k in ('n', 'esc'):
                self.state = 'pause'
            return None
        if s == 'dead':
            return {'n': 'new', 'l': 'load', 'q': 'quit'}.get(k)
        return None

    def lines(self):
        """[(text, kind)] from the top, kind TITLE, TEXT or KEY."""
        if self.state == 'pause':
            return [('Paused', TITLE), ('Time stops while this is open.', TEXT),
                    ('Esc  Back to the game', KEY), ('S  Save now', KEY), ('N  New game', KEY), ('Q  Quit', KEY)]
        if self.state == 'new':
            return [('Start a new game?', TITLE), ('This game ends. Your saves stay on disk.', TEXT),
                    ('Y  New game', KEY), ('N  Back', KEY)]
        if self.state == 'quit':
            return [('Quit the game?', TITLE), ('The game saves before it closes.', TEXT),
                    ('Y  Save and quit', KEY), ('N  Back', KEY)]
        if self.state == 'dead':
            d = self.dead or {}
            return [('You died', TITLE),
                    ('Cause: %s, on day %s.' % (d.get('cause', 'unknown'), d.get('days', '?')), TEXT),
                    ('N  New game', KEY), ('L  Load the last save', KEY), ('Q  Quit', KEY)]
        return []

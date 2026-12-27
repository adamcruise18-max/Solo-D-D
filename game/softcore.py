"""Loads the C part of the soft body solver (game/native/softcore.c). lib is None when this computer
cannot load it: then game/softmath.py uses its slower numpy code."""
import ctypes
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
F = np.ctypeslib.ndpointer(np.float32, flags='C_CONTIGUOUS')
I = np.ctypeslib.ndpointer(np.int32, flags='C_CONTIGUOUS')
B = np.ctypeslib.ndpointer(np.uint8, flags='C_CONTIGUOUS')
n, f = ctypes.c_int, ctypes.c_float


def load():
    if os.environ.get('LL_SOFTCORE') == 'off':
        return None
    try:
        so = ctypes.CDLL(os.path.join(HERE, 'native', 'softcore.dll' if sys.platform == 'win32' else 'softcore.so'))
        if so.ll_version() != 1:
            raise OSError('wrong version')
    except OSError as e:
        print('soft body solver: no C part, the slower one runs:', e, flush=True)
        return None
    so.ll_links.argtypes = [F, F, n, I, I, F, F, F]; so.ll_links.restype = None
    so.ll_near.argtypes = [F, F, I, n, I, n, I, n, f, f, I, I, n, I]; so.ll_near.restype = n
    so.ll_layers.argtypes = [F, F, F, I, n, I, n, f, f, f]; so.ll_layers.restype = None
    so.ll_solid.argtypes = [n, F, I, F, F, F, F, F, F, f, n, n, F, F, F, F, F, F, I, n, I, n, f, F, B]; so.ll_solid.restype = None
    so.ll_match.argtypes = [F, F, F, n, f, F]; so.ll_match.restype = None
    return so


lib = load()

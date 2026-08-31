"""Narrow compatibility aliases for unmodified upstream benchmark code."""

import numpy as np

if not hasattr(np, "Inf"):
    np.Inf = np.inf

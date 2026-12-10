#!/usr/bin/env python3
"""brighten.py in.png out.png [gain=4] - preview helper only (the real screen stays dim)."""
import sys, numpy as np
from PIL import Image
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)/255
g = float(sys.argv[3]) if len(sys.argv)>3 else 4
out = np.clip(im*g,0,1)**0.7
Image.fromarray((out*255).astype('uint8')).save(sys.argv[2])

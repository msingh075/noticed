#!/usr/bin/env python3
"""Build the Noticed site into one file.

    python3 build.py

Reads shell.html, site.css and site.js from this folder and writes
index.html next to them, which is the file GitHub Pages serves. No
dependencies beyond the Python standard library.
"""
import pathlib

here = pathlib.Path(__file__).resolve().parent
shell = (here / 'shell.html').read_text(encoding='utf-8')
css = (here / 'site.css').read_text(encoding='utf-8')
js = (here / 'site.js').read_text(encoding='utf-8')

out = here / 'index.html'
out.write_text(shell.replace('{{CSS}}', css).replace('{{JS}}', js), encoding='utf-8')
print('wrote', out, out.stat().st_size, 'bytes')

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


def block(name):
    """A style or script block: on its own lines, blank line before the close.

    Newlines at the edges of the source file are ignored, so an editor that
    trims them does not change the built file.
    """
    body = (here / name).read_text(encoding='utf-8').strip('\n')
    return '\n' + body + '\n\n'


out = here / 'index.html'
out.write_text(
    shell.replace('{{CSS}}', block('site.css')).replace('{{JS}}', block('site.js')),
    encoding='utf-8',
)
print('wrote', out, out.stat().st_size, 'bytes')

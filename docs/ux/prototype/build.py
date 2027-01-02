"""Inline tokens, styles and scripts into one self-contained prototype file: python3 build.py"""
from pathlib import Path
here = Path(__file__).parent
src = here / 'src'
html = (src / 'shell.html').read_text()
html = html.replace('/*TOKENS*/', (here.parent / 'design-tokens' / 'tokens.css').read_text())
html = html.replace('/*APPCSS*/', (src / 'app.css').read_text())
html = html.replace('/*DATA*/', (src / 'data.js').read_text())
html = html.replace('/*APP*/', (src / 'app.js').read_text())
html = html.replace('/*PHASE7*/', (src / 'phase7.js').read_text())
html = html.replace('/*PHASE8*/', (src / 'phase8.js').read_text())
html = html.replace('/*PAGES*/', (src / 'pages.js').read_text())
(here / 'index.html').write_text(html)
print('built', here / 'index.html', len(html), 'bytes')

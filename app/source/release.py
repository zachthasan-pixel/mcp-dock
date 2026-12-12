from pathlib import Path
import zipfile, hashlib, re, base64, os, sys, tempfile

# Explicit checks, not assert: they must hold under `python -O` too.
class ReleaseError(Exception):
    pass

def require(ok, message):
    if not ok:
        raise ReleaseError(message)

def main():
    root = Path(__file__).resolve().parent
    page = root/'dist/index.html'
    require(page.is_file(), 'dist/index.html is missing. Run npm run build first.')
    app = page.read_bytes()
    scripts = re.findall(b'<script>(.*?)</script>', app, re.S)
    require(len(scripts) == 1, 'Expected exactly one inline application script, found %d.' % len(scripts))
    require(len(scripts[0].strip()) > 0, 'The application script is empty.')
    digest = b'sha256-' + base64.b64encode(hashlib.sha256(scripts[0]).digest())
    require(digest in app, 'The Content-Security-Policy hash does not match the application script.')
    out = root/'dist/MCP-Dock.zip'
    files = {'MCP-Dock.html': app, 'README.md': (root/'README.md').read_bytes()}
    for d in ('src', 'assets', 'tests'):
        for p in sorted((root/d).rglob('*')):
            if p.is_file() and not p.is_symlink() and not p.name.startswith('.'):
                files['source/'+p.relative_to(root).as_posix()] = p.read_bytes()
    for f in ['package.json', 'package-lock.json', 'build.js', 'release.py', 'README.md']:
        files['source/'+f] = (root/f).read_bytes()
    # Build into a temporary file and publish it only after every comparison passes.
    fd, tmp = tempfile.mkstemp(prefix='.MCP-Dock-', suffix='.zip', dir=out.parent)
    os.close(fd)
    try:
        with zipfile.ZipFile(tmp, 'w') as z:
            for name, data in files.items():
                info = zipfile.ZipInfo(name, date_time=(2026, 12, 12, 0, 0, 0))
                info.external_attr = 0o100644 << 16
                z.writestr(info, data, zipfile.ZIP_DEFLATED, compresslevel=9)
        with zipfile.ZipFile(tmp, 'r') as z:
            require(z.testzip() is None, 'The ZIP failed its integrity test.')
            require(sorted(z.namelist()) == sorted(files), 'The ZIP contents do not match the file list.')
            for name, data in files.items():
                require(z.read(name) == data, 'ZIP entry differs from source: ' + name)
        os.replace(tmp, out)
    except BaseException:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise
    print('Verified', len(files), 'files,', out.stat().st_size, 'bytes.')

if __name__ == '__main__':
    try:
        main()
    except ReleaseError as e:
        print('Release check failed:', e, file=sys.stderr)
        sys.exit(1)

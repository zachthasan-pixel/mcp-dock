"""Inspect the current ZIP, and test release checks on a disposable copy.
Only run this on your own trusted MCP Dock v1 source. Requires Python 3.10+.
Pass the extracted source directory and the corresponding HTML app.
"""
import pathlib,subprocess,sys,tempfile,shutil,zipfile,json,hashlib
src=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'source').resolve()
web=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else 'MCP-Dock.html').resolve()
out={}
with tempfile.TemporaryDirectory() as tmp:
    work=pathlib.Path(tmp)
    for sub in ('src','assets','tests'):
        shutil.copytree(src/sub,work/sub)
    for f in ['README.md','package-lock.json','package.json','release.py','build.js']:
        shutil.copy(src/f,work/f)
    (work/'dist').mkdir()
    page=work/'dist/index.html'
    shutil.copy(web,page)
    def package(key, *args):
        z=work/'dist/MCP-Dock.zip'
        z.unlink(missing_ok=True)
        result=subprocess.run([sys.executable,*args,'release.py'],cwd=work,text=True,capture_output=True)
        out[key]={'exit':result.returncode,'printed':result.stdout.strip(),'archive_created':z.exists()}
        if z.exists():
            out[key]['sha256']=hashlib.sha256(z.read_bytes()).hexdigest()
            with zipfile.ZipFile(z) as bundle:
                out[key]['file_count']=len(bundle.namelist())
                out[key]['zip_integrity']=bundle.testzip() is None
    package('clean')
    page.write_text('<html><p>Audit fixture without an application script</p></html>')
    package('invalid_normal')
    package('invalid_optimized','-O')
print(json.dumps(out,indent=2))


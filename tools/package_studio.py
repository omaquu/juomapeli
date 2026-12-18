from pathlib import Path
import zipfile,hashlib
root=Path(__file__).resolve().parents[1]
cmd='@echo off\r\ncd /d "%~dp0"\r\nwhere node >nul 2>nul || (echo Asenna Node.js 24 LTS ensin. & pause & exit /b 1)\r\nnode tools\\serve.mjs --open\r\nif errorlevel 1 pause\r\n'
for kind in ['peli','lahdekoodi']:
 dest=root.parent/f'Suomi-kesaolympialaiset-Huippu-4.9-{kind}.zip'
 dirs=['dist'] if kind=='peli' else ['src','tools','docs','public','vendor']
 names=['README.md','tools/serve.mjs','docs/PARANNUKSET.md'] if kind=='peli' else ['README.md','package.json','package-lock.json','tsconfig.json','Pelaa.cmd','vite.config.ts','.gitignore']
 members={root/p for p in names}
 if kind!='peli':
  members.update(root.glob('*.html'))
  members.add(root/'refs'/'base3'/'Girl_Base_GLB.glb')
  members.update((root/'qa').glob('*.html'))
 for folder in dirs:
  members.update(f for f in (root/folder).rglob('*') if f.is_file() and not any(p in ['.git','node_modules','__pycache__'] for p in f.parts))
 with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as out:
  for f in sorted(members):out.write(f,f.relative_to(root))
  if kind=='peli':out.writestr('Pelaa.cmd',cmd)
 with zipfile.ZipFile(dest) as z:
  assert z.testzip() is None
  assert 'Pelaa.cmd' in z.namelist()
  for f in members:assert z.read(f.relative_to(root).as_posix())==f.read_bytes()
  print(dest,len(z.namelist()),dest.stat().st_size,hashlib.sha256(dest.read_bytes()).hexdigest())
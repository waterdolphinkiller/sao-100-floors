"""Run from repository root with python floors/floor-074/tools/world/city_check.py [--photos path].
Probe a limited set of actual WebGL frames. This is not an FPS benchmark.
"""
import argparse
import base64
import json
from pathlib import Path
from browser import serve, launch, sync_playwright, BASE

parser = argparse.ArgumentParser()
parser.add_argument('--photos', type=Path)
parser.add_argument('--tiers', nargs='+', default=['high', 'low'])
args = parser.parse_args()
if args.photos:
    args.photos.mkdir(parents=True,exist_ok=True)
cfg = json.loads((WORLD/'tests/acceptance.json').read_text('utf8'))
s,root=serve()
with sync_playwright() as pw:
    b=launch(pw)
    for tier in args.tiers:
        phone=tier=='low'
        device='phone' if phone else 'desktop'
        errors=[]
        pg=b.new_page(viewport=dict(width=844,height=390) if phone else dict(width=1280,height=720),
                      has_touch=phone, is_mobile=phone)
        pg.on('pageerror',lambda e: errors.append(str(e)))
        pg.on('console',lambda m:errors.append(m.text[:350]) if m.type=='error' else None)
        pg.on('response',lambda r: errors.append(r.url) if r.status>=400 else None)
        pg.goto(f'{root}{BASE}?dev=1&loop=0&mute=1&dynres=0&quality={tier}&time=afternoon')
        pg.wait_for_function('!!window.__demo',timeout=240000)
        state=pg.evaluate('''async()=>{const d=__demo;await d.late;d.start();d.step(.033,8);
          const a=d.people.crowd.cast;
          return [d.world.version,d.people.list.length,a.length,a.filter(o=>o.person.leader).length,
            a.every(o=>o.mesh.isInstancedMesh&&o.mesh.userData.trimVertices>0),d.tier,d.loadMs]}''')
        print(device,state,flush=True)
        assert state[:3]==['0.4.0-alpha.2',10,17 if phone else 34] and state[3]>0 and state[4]
        for v in cfg['views']:
            if v['name'] not in {'gate','avenue','plaza','bell-tower','flower-stairs','west-arcade'}:
                continue
            snap=args.photos is not None and not phone
            info=pg.evaluate('''([v,photo])=>{
              const d=__demo,[x,y,z]=v.camera.position;
              d.warp({x,y,z}); d.setView(v);
              d.people.update(.03,d.player.p,d.camera); d.render(0);
              return [d.stats.calls,d.stats.triangles,d.people.crowd.cast.filter(a=>a.visible).length,
                      d.renderer.getContext().getError(),photo?d.renderer.domElement.toDataURL('image/jpeg',.91):null];
            }''',[v,snap])
            print(tier,v['name'],info[:4],flush=True)
            if snap:
                (args.photos/(v['name']+'.jpg')).write_bytes(base64.b64decode(info[4].split(',')[1]))
            if not all(isinstance(n,(int,float)) and 0<n<float("inf") for n in info[:2]) or info[3] or info[0]>cfg['budgets'][device]['draw_calls'] or info[1]>cfg['budgets'][device]['triangles']:
                errors.append('GL or budget: '+v['name'])
        pg.close()
        print('errors',errors,flush=True)
        assert not errors
    b.close()
s.shutdown()

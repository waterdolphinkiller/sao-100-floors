"""Exercise held keys and touch sticks for exactly 60 simulation ticks.
WebGL remains enabled. This measures input behaviour, not real-time frame rate.
"""
from browser import serve, launch, sync_playwright, BASE
s,root=serve()
with sync_playwright() as pw:
    b=launch(pw)
    for phone in [False,True]:
        ctx=b.new_context(viewport=dict(width=844,height=390),has_touch=phone,is_mobile=phone)
        p=ctx.new_page()
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(root+BASE+'?quality=low&loop=0&dynres=0&mute=1')
        p.wait_for_function('!!window.__demo',timeout=240000)
        p.evaluate('async()=>{const d=__demo;await d.late;d.start();d.step(.033,3);d.drawHud()}')
        state=lambda:p.evaluate('__demo.state()')
        tick=lambda:p.evaluate('__demo.step(1/60,60)')
        before=state()
        if phone:
            pad=p.locator('#stick').bounding_box()
            x,y=pad['x']+pad['width']/2,pad['y']+pad['height']/2
            dev=ctx.new_cdp_session(p)
            def touch(kind,x=0,y=0):
                dev.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':[] if kind=='End' else [dict(x=x,y=y,id=1)]})
            touch('Start',x,y);touch('Move',x,y-44)
            tick();touch('End')
        else:
            p.keyboard.down('w');tick();p.keyboard.up('w')
        after=state()
        if phone:
            touch('Start',400,174);touch('Move',445,174);touch('Move',520,174);touch('End')
        else:
            p.mouse.move(400,174);p.mouse.down();p.mouse.move(520,174,steps=3);p.mouse.up()
        tick()
        end=state()
        print('touch' if phone else 'keyboard',before,after,end,errors,flush=True)
        assert before['z']-after['z']>2 and abs(end['yaw']-after['yaw'])>.1
        assert abs(end['z']-after['z'])<.8 and not errors
        ctx.close()
    b.close()
s.shutdown()

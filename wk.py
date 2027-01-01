from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat
with sync_playwright() as p:
  for eng in('webkit','chromium'):
    b=getattr(p,eng).launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if eng=='chromium' else []);print(eng,b.version)
    for sch in('dark','light'):
        g=b.new_context(viewport={'width':390,'height':844},device_scale_factor=3,color_scheme=sch,is_mobile=True,has_touch=True).new_page();g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:print('CON',m.text[:800]))
        g.goto('http://127.0.0.1:8123/simtest.html');g.wait_for_timeout(1500);r=g.evaluate("(()=>{const r=document.querySelector('#tabs').getBoundingClientRect();return [r.left,r.top+24,r.width/4]})()");X=lambda f:r[0]+r[2]*f
        L=lambda:g.evaluate("(()=>{const l=document.querySelector('#lens').getBoundingClientRect();return [Math.round(l.left+l.width/2),Math.round(l.height),document.querySelector('#glass').className,cur]})()")
        n=[0]
        def shot(): g.screenshot(path=f'out/{eng}-{sch}{n[0]}.png',clip={'x':0,'y':740,'width':390,'height':104});n[0]+=1
        print(sch,'webgl',g.evaluate("!!document.createElement('canvas').getContext('webgl')"),'optics',g.evaluate("document.querySelectorAll('#optics').length"),'ERR',g.evaluate('ERR'),L());shot()
        g.mouse.move(X(.5),r[1]);g.mouse.down();g.wait_for_timeout(900);print('hold',L());shot()
        for f in(1.05,1.5,2.5): g.mouse.move(X(f),r[1],steps=5);g.wait_for_timeout(700);print(f,round(X(f)),L());shot()
        g.mouse.up();g.wait_for_timeout(1500);print('let go',L());shot()
        g.evaluate('LOG.length=0');g.touchscreen.tap(X(.5),r[1]);g.wait_for_timeout(1500);l=g.evaluate('LOG');print('tap',L(),'max h',max(x[2] for x in l),'frames',sum(x[3] for x in l),[x[1:3] for x in l if x[3]][::4])
    b.close()

  for sch in('dark','light'):
    for i in range(6):
        a,c=[Image.open(f'out/{e}-{sch}{i}.png').convert('RGB') for e in('webkit','chromium')];d=ImageChops.difference(a,c).convert('L');m=d.resize((39,10),Image.BOX)
        print(sch,i,a.size,c.size,'mean difference',round(ImageStat.Stat(d).mean[0],2),'largest block',max(m.getdata()))
        if max(m.getdata())>18: [print('   ',''.join(' .:-=+*#%@'[min(9,m.getpixel((x,y))//8)] for x in range(39))) for y in range(10)]

  # the names outside the lens must not jump when the lens starts to move
  for e in('webkit','chromium'):
    for sch in('dark','light'):
        a,c=[Image.open(f'out/{e}-{sch}{i}.png').convert('L').crop((860,60,1080,200)) for i in(0,1)]
        best=min((ImageStat.Stat(ImageChops.difference(a.crop((9,9,210,130)),c.crop((9+x,9+y,210+x,130+y)))).mean[0],x,y) for x in range(-6,7) for y in range(-6,7));print('JUMP',e,sch,'as is',round(ImageStat.Stat(ImageChops.difference(a,c)).mean[0],2),'best (diff, x, y in 1/3 pt)',best)

import json,os,time,subprocess,urllib.request as u
D=os.environ['UDID']
def rq(m,p,b=None):
    r=u.Request('http://127.0.0.1:4455'+p,method=m,data=None if b is None else json.dumps(b).encode(),headers={'Content-Type':'application/json'})
    try: return json.loads(u.urlopen(r,timeout=240).read())['value']
    except u.HTTPError as e: print('HTTP',p,e.code,e.read()[:600]);raise
for attempt in range(4):
  try:
    v=rq('POST','/session',{'capabilities':{'alwaysMatch':{'browserName':'safari','platformName':'iOS','safari:useSimulator':True,'safari:deviceUDID':D}}});S='/session/'+v['sessionId'];print(v['capabilities']);break
  except Exception as e: print('again',e);time.sleep(20)
js=lambda s:rq('POST',S+'/execute/sync',{'script':'return '+s,'args':[]})
def shot(n): subprocess.run(['xcrun','simctl','io',D,'screenshot',f'out/{n}.png'],capture_output=True)
rq('POST',S+'/url',{'url':'http://127.0.0.1:8123/simtest.html'});time.sleep(5)
print('UA',js('navigator.userAgent'),'ERR',js('ERR'),'dpr',js('devicePixelRatio'),'calm',js("matchMedia('(prefers-reduced-motion: reduce)').matches"),'canvas',js("[...document.querySelectorAll('#optics')].map(c=>[c.width,c.height])"))
r=js("(()=>{const r=document.querySelector('#tabs').getBoundingClientRect();return [r.left,r.top,r.width]})()");w=r[2]/4;y=int(r[1]+24);X=lambda f:int(r[0]+w*f)
def look(n):
    try:
        from PIL import Image
        m=Image.open(f'out/{n}.png').convert('L');W,H=m.size;k=W/js('innerWidth');m=m.crop((0,int(H*.885),W,int(H*.965))).resize((130,17));print(n,m.size,W,H);[print('   ',''.join(' .:-=+*#%@'[min(9,m.getpixel((x,yy))//26)] for x in range(130))) for yy in range(17)]
    except Exception as e: print('look',e)
import threading
def during(n,wait): threading.Timer(wait,shot,[n]).start()
def act(a): rq('POST',S+'/actions',{'actions':[{'type':'pointer','id':'f1','parameters':{'pointerType':'touch'},'actions':a}]})
mv=lambda f,d:{'type':'pointerMove','duration':d,'x':X(f),'y':y,'origin':'viewport'};dn={'type':'pointerDown','button':0};up={'type':'pointerUp','button':0};ps=lambda d:{'type':'pause','duration':d}
def rep(n):
    L=js('LOG');g=[x for x in L if x[3]];dt=sorted(x[0] for x in g) or [0];print(n,'| tab',js('cur'),'| live frames',len(g),'max h',max([x[2] for x in L]),'ms per frame med',dt[len(dt)//2],'worst',dt[-3:],'| ERR',js('ERR'));print('  EV',js('EV')[:60]);print('  path',[x[1:3] for x in g[::max(1,len(g)//30)]])
    js('(LOG.length=0,EV.length=0,1)')
shot('rest');look('rest');rep('start')
rec=subprocess.Popen(['xcrun','simctl','io',D,'recordVideo','--codec','h264','-f','out/v.mp4']);time.sleep(3)
during('hold',3);act([mv(.5,0),dn,ps(4500),mv(1.5,500),ps(600),mv(2.1,300),ps(700),mv(3.5,250),ps(600),up]);time.sleep(1.5);time.sleep(1);look('hold');rep('drag')
act([mv(.5,0),dn,ps(60),up]);time.sleep(1.5);rep('tap')
act([mv(2.5,0),dn,ps(60),up]);time.sleep(1.5);rep('tap2')
js("(document.querySelector('#optics').getContext('webgl').getExtension('WEBGL_lose_context')?.loseContext(),1)");time.sleep(1);act([mv(2.5,0),dn,ps(500),mv(1.5,400),ps(500),up]);time.sleep(1.5);rep('after loss')
import signal;rec.send_signal(signal.SIGINT);rec.wait(30);shot('end')

"""Da una foto + profondità a una ripresa: la telecamera si muove nella scena, le luci si accendono."""
import numpy as np, cv2, subprocess, sys
from multiprocessing import get_context
cv2.setNumThreads(1); FPS=30
rm=lambda a,x,y,*r,**k:cv2.remap(a.astype('f4'),x.astype('f4'),y.astype('f4'),*r,**k)
def carica(n):
    im=cv2.imread(f'src/{n}.jpg').astype('f4')/255; im=im[6:-8,4:-4]; d=np.load(f'out/{n}.npy')[6:-8,4:-4]
    return im**2.2,d
def lampade(im,d,ls):
    """mappa di luce per ogni lampada: caduta con la distanza vera, inclinazione della superficie, alone"""
    h,w=d.shape; Z=1/(d*.92+.08); f=w*.8; yy,xx=np.mgrid[0:h,0:w].astype('f4'); X=(xx-w/2)*Z/f; Y=(yy-h/2)*Z/f
    ds=cv2.GaussianBlur(Z,(0,0),3); P=np.dstack([(xx-w/2)*ds/f,(yy-h/2)*ds/f,ds]); N=np.cross(cv2.Sobel(P,-1,1,0,ksize=5),cv2.Sobel(P,-1,0,1,ksize=5)); N/=np.linalg.norm(N,axis=2,keepdims=True)+1e-9
    out=[]
    for x,y,r,forza in ls:
        x*=w;y*=h; z=float(np.median(Z[int(y)-3:int(y)+4,int(x)-3:int(x)+4]))*.97; L=np.dstack([(x-w/2)*z/f-X,(y-h/2)*z/f-Y-.05,z-Z]); q=np.linalg.norm(L,axis=2); dif=np.abs((N*L).sum(2)/(q+1e-6))*.8+.2
        luce=forza*dif/(1+(q/.55)**2); tinta=np.array([1.,.20,.03],'f4'); m=luce[...,None]*tinta*(im*3.2+.012)
        rr=np.hypot(xx-x,(yy-y)*1.0)/w; alone=1.6*np.exp(-(rr/(r*.6))**2)+.42*np.exp(-rr/(r*2.2))+.045*np.exp(-rr/(r*8))+.30*np.exp(-np.abs(yy-y)/(w*.0011))*np.exp(-np.abs(xx-x)/(w*.055)); m+=alone[...,None]*np.array([1.,.34,.12],'f4')*forza*.9
        out.append(m.astype('f4'))
    return out
G={}
def prepara(n,W,H,centro,luci,gamma,zoom):
    im,d=carica(n); im=(im**gamma).astype('f4'); h,w=d.shape; lm=lampade(im,d,luci) if luci else []
    k=max(3,int(w/500)|1); dm=cv2.GaussianBlur(cv2.dilate(d,np.ones((k,k))),(0,0),k*.35).astype('f4')
    s=min(w/W,h/H)/zoom; cx=np.clip(centro[0]*w,W*s/2,w-W*s/2); cy=np.clip(centro[1]*h,H*s/2,h-H*s/2)
    yy,xx=np.mgrid[0:H,0:W].astype('f4'); vig=(1-.32*((xx/W-.5)**2+(yy/H-.5)**2)).astype('f4')[...,None]
    y2,x2=np.mgrid[0:H//2,0:W//2].astype('f4')
    return dict(im=im,lm=lm,dm=dm,px=(x2*2+.5-W/2)*s+cx,py=(y2*2+.5-H/2)*s+cy,vig=vig,w=w,vx=centro[0]*w,vy=centro[1]*h,W=W,H=H,rum=np.random.default_rng(1).normal(0,.0035,(H+64,W+64,1)).astype('f4'))
def quadro(a):
    (tx,ty,dz),amp,i=a; g=G; tx*=g['w'];ty*=g['w']; px,py,dm,vx,vy=g['px'],g['py'],g['dm'],g['vx'],g['vy']
    dd=rm(dm,px,py,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    for _ in range(7):
        q=1-dz*dd; sx=(px-vx-tx*(dd-.35))*q+vx; sy=(py-vy-ty*(dd-.35))*q+vy
        dd=.5*dd+.5*rm(dm,sx,sy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    sx,sy=(cv2.resize(m,(g['W'],g['H']),interpolation=cv2.INTER_LINEAR) for m in (sx,sy))
    f=rm(g['im'],sx,sy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
    for x,m in zip(amp,g['lm']):
        if x>.01: f=f+x*rm(m,sx,sy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    f=np.clip(f,0,None); f=np.where(f>.7,.7+.3*(1-np.exp(-(f-.7)/.3)),f)*g['vig']
    o,u=(i*37)%64,(i*23)%64; f=f**(1/2.2)+g['rum'][o:o+g['H'],u:u+g['W']]
    return (np.clip(f,0,1)*255+.5).astype('u1').tobytes()
def gira(n,uscita,W,H,sec,cam,centro=(.5,.5),luci=(),ritmo=None,gamma=1.,crf=18,zoom=1.):
    G.clear(); G.update(prepara(n,W,H,centro,luci,gamma,zoom)); N=int(sec*FPS)
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf',str(crf),'-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',uscita],stdin=subprocess.PIPE)
    with get_context('fork').Pool(4) as pool:
        for b in pool.imap(quadro,[(cam(i/N),ritmo(i/FPS) if ritmo else (),i) for i in range(N)],chunksize=2): p.stdin.write(b)
    p.stdin.close(); p.wait(); print(uscita,flush=True)
su=lambda t:t*t*(3-2*t)
giro=lambda t:.5-.5*np.cos(2*np.pi*t)
faro=lambda T,sf:(lambda t:max(0.,np.cos(2*np.pi*(t/T+sf)))**4)
NOTTE=[(.632,.6365,.013,1.9),(.690,.632,.013,1.9),(.4475,.599,.013,1.7),(.052,.627,.015,1.7)]
RN=[faro(1.2,0),faro(1.2,.5),faro(1.2,.28),faro(1.2,.75)]
GIORNO=[(.469,.638,.010,.55),(.216,.646,.012,.55),(.611,.60,.008,.5)]
RG=[faro(1.2,0),faro(1.2,.4),faro(1.2,.7)]
batte=lambda r:(lambda t:[x(t) for x in r])

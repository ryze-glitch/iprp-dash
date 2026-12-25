import onnxruntime as ort, numpy as np, cv2, glob, os
s=ort.InferenceSession('modello/d.onnx'); inp=s.get_inputs()[0].name
def guida(I,p,r,e):
    b=lambda x:cv2.boxFilter(x,-1,(r,r)); mi,mp=b(I),b(p); a=(b(I*p)-mi*mp)/(b(I*I)-mi*mi+e); return b(a)*I+b(mp-a*mi)
for f in sorted(glob.glob('src/*.jpg')):
    im=cv2.imread(f); h,w=im.shape[:2]; W=1036; H=round(W*h/w/14)*14
    x=cv2.cvtColor(cv2.resize(im,(W,H),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype('f4')/255
    x=((x-[.485,.456,.406])/[.229,.224,.225]).astype('f4').transpose(2,0,1)[None]
    d=s.run(None,{inp:x})[0].squeeze(); d=(d-d.min())/(d.max()-d.min())
    d=cv2.resize(d.astype('f4'),(w,h),interpolation=cv2.INTER_CUBIC)
    g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype('f4')/255
    d=np.clip(cv2.GaussianBlur(cv2.medianBlur(d,5),(0,0),w/1600),0,1); n=os.path.basename(f)[:-4]; np.save(f'out/{n}.npy',d); cv2.imwrite(f'out/{n}-d.png',(d*255).astype('u1')); print(n,im.shape,d.min(),d.max())

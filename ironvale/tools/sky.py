import io,re,numpy as np,os
from fetch import raw
from PIL import Image
def hdr(b):
    i=b.index(b'\n\n')+2;j=b.index(b'\n',i);h,w=map(int,re.findall(rb'\d+',b[i:j]));p=j+1;out=np.zeros((h,w,4),np.uint8);d=np.frombuffer(b,np.uint8)
    for y in range(h):
        p+=4
        for c in range(4):
            x=0
            while x<w:
                n=d[p];p+=1
                if n>128: n=int(n)-128;out[y,x:x+n,c]=d[p];p+=1
                else: n=int(n);out[y,x:x+n,c]=d[p:p+n];p+=n
                x+=n
    e=out[...,3].astype(np.float32);return out[...,:3].astype(np.float32)*np.exp2(e-136)[...,None]
R='polyhaven-hdris-pure-skies';meta={}
for name,n in {'day':'kloofendal_48d_partly_cloudy_puresky','dusk':'belfast_sunset_puresky','night':'qwantani_night_puresky','grey':'kloofendal_overcast_puresky'}.items():
    im=hdr(raw(R,f'{n}/{n}_2k.hdr'));h,w,_=im.shape;lum=im.mean(2);top=lum[:h//2]
    k=Image.fromarray(lum).resize((256,128),Image.BOX);a=np.array(k)[:66];y,x=np.unravel_index(a.argmax(),a.shape)
    base=np.percentile(top,60);s=0.42/base;im=np.roll(im,int(w/2-x/256*w),1)*s # brightest point turned to the middle
    v=np.clip(im/4,0,1)**0.45;j=Image.fromarray((v[:int(h*0.56)]*255).astype(np.uint8));j.save(f'out/tex/sky_{name}.webp',quality=92,method=6)
    meta[name]=dict(elev=round(90-y/128*180,1),avg=[round(float(q),3) for q in im[:h//2].mean((0,1))],low=[round(float(q),3) for q in im[int(h*.47):h//2].mean((0,1))],size=os.path.getsize(f'out/tex/sky_{name}.webp')//1024)
print(meta)

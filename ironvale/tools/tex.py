import io,os,json
from fetch import many
from PIL import Image,ImageOps
import numpy as np
PH='polyhaven-textures-';AM='ambientcg-materials-'
ph=lambda r,n:{'c':(PH+r,f'{n}/1k/{n}_diff_1k.jpg'),'n':(PH+r,f'{n}/1k/{n}_nor_gl_1k.jpg'),'a':(PH+r,f'{n}/1k/{n}_arm_1k.jpg')}
am=lambda r,n:{'c':(AM+r,f'{n}/1K-JPG/{n}_1K-JPG_Color.jpg'),'n':(AM+r,f'{n}/1K-JPG/{n}_1K-JPG_NormalGL.jpg'),'r':(AM+r,f'{n}/1K-JPG/{n}_1K-JPG_Roughness.jpg')}
T={'grass':am('grass','Grass004'),'forest':ph('ground-and-terrain-2','forrest_ground_01'),'cobble':ph('stone','cobblestone_floor_08'),'sand':ph('ground-and-terrain','aerial_beach_01'),'rock':ph('stone','aerial_rocks_02'),'dirt':ph('ground-and-terrain-2','grass_path_2'),'flag':ph('brick-and-block-3','pavement_02'),'asphalt':am('road','Road012A'),
'brick':ph('brick-and-block','brick_wall_001'),'plaster':ph('concrete-3','plastered_wall'),'siding':ph('concrete-2','exterior_wall_cladding_03'),'clay':ph('ceramic','clay_roof_tiles_03'),'slate':ph('ceramic','grey_roof_01'),'concrete':ph('concrete','concrete_wall_006'),'paving':ph('brick-and-block-2','concrete_pavement'),'planks':ph('wood','brown_planks_03'),'stone':ph('stone-4','stone_wall'),'bark':ph('wood','bark_brown_02')}
for n in (18,19,20,21,22,24):
    b=f'Facade{n:03d}';T[f'f{n}']={**am('facade',b+'A'),'e':(AM+'facade',f'{b}B/1K-JPG/{b}B_1K-JPG_Emission.jpg')}
F={'leather':ph('textiles-and-leather','brown_leather'),'denim':ph('textiles-and-leather','denim_fabric'),'cotton':ph('textiles-and-leather','cotton_jersey'),'wool':ph('textiles-and-leather','caban')}
T['brick']['c']=(PH+'brick-and-block','brick_wall_001/1k/brick_wall_001_diffuse_1k.jpg')
items=[(k,m,p) for k,v in T.items() for m,p in v.items()]+[(k,'n',v['n']) for k,v in F.items()]
T['brick']['c']=(PH+'brick-and-block','brick_wall_001/1k/brick_wall_001_diffuse_1k.jpg')
data=many([p for _,_,p in items]);tot=0
G={}
for (k,m,p),b in zip(items,data):
    if not b: continue
    G[(k,m)]=Image.open(io.BytesIO(b))
big=set(['grass','forest','cobble','sand','rock','dirt','flag','asphalt'])
for (k,m),im in G.items():
    im=im.convert('RGB') if im.mode!='I;16' else im.convert('L').convert('RGB')
    s={'c':1024,'n':512,'a':512,'r':512,'e':512}[m]; q={'c':80,'n':88,'a':68,'r':68,'e':78}[m]
    if k in F: s=256;q=85
    if k in ('dirt','concrete','plaster','sand','paving') and m=='c': s=768
    im=im.resize((s,s),Image.LANCZOS)
    if m=='r': # pack like the others: AO, roughness, metal
        g=im.split()[0];im=Image.merge('RGB',(Image.new('L',g.size,255),g,Image.new('L',g.size,0)))
    f=f"out/tex/{k}_{'a' if m=='r' else m}.webp";im.save(f,quality=q,method=6);tot+=os.path.getsize(f)
print('textures',len(G),tot//1024,'KB'); print({k:tuple(int(v) for v in np.array(G[(k,'c')].convert('RGB').resize((32,32))).reshape(-1,3).mean(0)) for k in T})

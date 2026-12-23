"""Laedt Sentinel-2-Bild und Hoehenmodell (Copernicus GLO-30) nach d/."""
import rasterio, rasterio.vrt, numpy as np
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from pyproj import Transformer
from concurrent.futures import ThreadPoolExecutor
import os
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='4')
T=Transformer.from_crs(4326,32632,always_xy=True)
cx,cy=T.transform(9.19,48.770); cx,cy=round(cx/10)*10,round(cy/10)*10; print('center',cx,cy)
H=10240; FAR=40960
near=(from_origin(cx-H,cy+H,10,10),2048); far=(from_origin(cx-FAR,cy+FAR,20,20),4096)
sc='S2B_32{}_20260813_0_L2A'
def img(a):
    band,(tr,n),name=a; nb=3 if band=='TCI' else 1
    out=np.zeros((nb,n,n),np.uint16)
    for t in ['UNV','UNU','UMV','UMU']:
        s=sc.format(t); u=f'/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/32/U/{t[1:]}/2026/8/{s}/{band}.tif'
        with rasterio.open(u) as r:
            o=np.zeros_like(out)
            with rasterio.vrt.WarpedVRT(r,crs='EPSG:32632',transform=tr,width=n,height=n,resampling=Resampling.cubic if n==2048 else Resampling.average,src_nodata=0,nodata=0) as v: o=v.read().astype(np.uint16)
            m=out.max(0)==0; out[:,m]=o[:,m]
    np.save(f'd/{name}.npy',out); print(name,out.mean((1,2)),(out.max(0)==0).mean(),flush=True)
def dem(a):
    src,(tr,n),name=a; tr2=tr; 
    if n==4096: tr2=from_origin(cx-FAR,cy+FAR,80,80); n=1024
    out=np.zeros((n,n),np.float32)
    for la in (48,49):
        for lo in (8,9):
            k=f'Copernicus_DSM_COG_10_N{la}_00_E00{lo}_00_DEM'
            with rasterio.open(f'/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{k}/{k}.tif') as r:
                o=np.zeros_like(out); reproject(rasterio.band(r,1),o,dst_transform=tr2,dst_crs='EPSG:32632',resampling=Resampling.cubic if n==2048 else Resampling.average)
                m=out==0; out[m]=o[m]
    np.save(f'd/{name}.npy',out); print(name,out.min(),out.max(),flush=True)
with ThreadPoolExecutor(6) as ex:
    fs=[ex.submit(img,a) for a in [('TCI',near,'rgb'),('B08',near,'nir'),('B04',near,'red'),('TCI',far,'rgbfar')]]+[ex.submit(dem,a) for a in [('cop',near,'dcop'),('cop',far,'dfar')]]
    for f in fs: f.result()

"""Laedt Overture-Maps-Daten (OpenStreetMap u. a.) fuer den Ausschnitt nach d/."""
import os; os.makedirs('d',exist_ok=True)
import pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq, os,time,sys
from concurrent.futures import ThreadPoolExecutor
f=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE'))
W,S,E,N=9.035,48.665,9.345,48.937
flt=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
def go(t):
    th,ty=t; t0=time.time()
    d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={th}/type={ty}/',filesystem=f,format='parquet')
    tb=d.to_table(filter=flt); pq.write_table(tb,f'd/{ty}.parquet'); print(ty,tb.num_rows,round(time.time()-t0),flush=True)
with ThreadPoolExecutor(9) as x: list(x.map(go,[('buildings','building'),('buildings','building_part'),('transportation','segment'),('base','water'),('base','land_use'),('base','land'),('base','infrastructure'),("divisions","division")]))

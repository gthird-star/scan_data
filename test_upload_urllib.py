import urllib.request
import json

data = b'no,nama,negara,jabatan,nptka,paspor,visa,kitas,exp,ket\n1,TEST USER,CHINA,MANAGER,,G123456,211,S123,2026-01-01,test'
boundary = 'Boundary7MA4YWxkTrZu0gW'
body = (
    f'--{boundary}\r\n'
    f'Content-Disposition: form-data; name="file"; filename="test.csv"\r\n'
    f'Content-Type: text/csv\r\n\r\n'
).encode() + data + f'\r\n--{boundary}--\r\n'.encode()

req = urllib.request.Request('http://127.0.0.1:8000/extract-to-sql', data=body)
req.add_header('Content-Type', f'multipart/form-data; boundary={boundary}')
req.add_header('Authorization', 'Bearer your_worker_secret_key')

try:
    with urllib.request.urlopen(req) as f:
        print(f.read().decode())
except Exception as e:
    print(f"Error: {e}")
    if hasattr(e, 'read'):
        print(e.read().decode())

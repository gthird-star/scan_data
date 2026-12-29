import requests

url = "http://127.0.0.1:8000/extract-to-sql"
# Create a dummy excel-like bytes (or just try sending a small file if exists)
# Let's try sending a simple text file but naming it .csv to trigger logic
files = {'file': ('test.csv', 'no,nama,negara,jabatan,nptka,paspor,visa,kitas,exp,ket\n1,TEST USER,CHINA,MANAGER,,G123456,211,S123,2026-01-01,test', 'text/csv')}
headers = {'Authorization': 'Bearer your_worker_secret_key'}

try:
    response = requests.post(url, files=files, headers=headers)
    print(f"Status: {response.status_code}")
    print(f"Body: {response.text}")
except Exception as e:
    print(f"Error: {e}")

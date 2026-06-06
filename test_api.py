import urllib.request
import json

try:
    response = urllib.request.urlopen('http://localhost:8000/api/orders', timeout=5)
    data = json.loads(response.read().decode('utf-8'))
    print('SUCCESS: API is working! Orders from database:')
    for order in data:
        print(f"  [{order['status']}] {order['name']} - {order['product']}")
    print(f"Total: {len(data)} orders returned from SQLite.")
except Exception as e:
    print(f'ERROR: {e}')

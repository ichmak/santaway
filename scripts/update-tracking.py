import json
import os
from datetime import date
from pathlib import Path
from urllib.request import Request, urlopen

path = Path('data/tracking.json')
mapping = {
    'InTransit_Departure': 'ocean',
    'InTransit_CustomsProcessing': 'customs',
    'InTransit_CustomsRequiringInformation': 'customs',
    'InTransit_CustomsReleased': 'cleared',
    'OutForDelivery': 'local',
    'AvailableForPickup': 'local',
    'Delivered': 'delivered',
    'DeliveryFailure': 'delay',
    'Exception_Delayed': 'delay',
}


def query():
    item = {'number': os.environ['TRACK_NUMBER']}
    if os.getenv('TRACK_CARRIER'):
        item['carrier'] = int(os.environ['TRACK_CARRIER'])
    request = Request('https://api.17track.net/track/v2.4/gettrackinfo',
                      json.dumps([item]).encode(),
                      {'17token': os.environ['TRACK_TOKEN'], 'Content-Type': 'application/json'})
    with urlopen(request, timeout=25) as response:
        payload = json.load(response)
    if payload['code'] != 0:
        raise ValueError()
    record, = payload['data']['accepted']
    if record['number'] != item['number']:
        raise ValueError()
    return record['track_info']


def update(data, info):
    status = info['latest_status']
    stage = mapping.get(status.get('sub_status')) or mapping.get(status['status'])
    history = data['history']
    if stage and history[-1:] != [stage]:
        history.append(stage)
    estimate = (info.get('time_metrics') or {}).get('estimated_delivery_date') or {}
    eta = estimate.get('to') or estimate.get('from')
    if eta:
        data['eta'] = date.fromisoformat(eta[:10]).isoformat()


if __name__ == '__main__' and os.getenv('TRACK_MODE') == '17track':
    data = json.loads(path.read_text())
    try:
        update(data, query())
    except Exception:
        print('::warning::Tracking unavailable. Keeping previous snapshot.')
    else:
        temp = path.with_suffix('.tmp')
        temp.write_text(json.dumps(data, separators=(',', ':')) + '\n')
        temp.replace(path)

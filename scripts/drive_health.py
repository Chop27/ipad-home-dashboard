# Publishes sensor.external_drive (SMART health and space of the USB drive) for the iPad dashboard.
# Home Assistant cannot read the drive itself: the Samba NAS app mounts it, so it is read through that container.
# Started by the SSH app's init_commands. Runs every 15 minutes and does not wake a sleeping drive.
import json, subprocess, time, datetime, urllib.request

TOKEN = open('/run/s6/container_environment/SUPERVISOR_TOKEN').read().strip()
MOUNT = '/mnt/YOUR_DRIVE_LABEL'
smart = {}

def samba(*cmd):
    return subprocess.run(['docker', 'exec', 'app_1a32f091_sambanas', *cmd], capture_output=True, text=True, timeout=90).stdout

def read():
    part, total, used, free = samba('df', '-Pk', MOUNT).strip().splitlines()[-1].split()[:4]
    if not part.startswith('/dev/sd'):
        raise RuntimeError('drive not mounted')
    attrs = {'used_pct': round(int(used) * 100 / (int(used) + int(free))), 'free_gb': round(int(free) * 1024 / 1e9), 'total_gb': round(int(total) * 1024 / 1e9)}
    out = json.loads(samba('smartctl', '-j', '-n', 'standby', '-d', 'sat', '-H', '-A', part.rstrip('0123456789')) or '{}')
    if 'smart_status' in out:
        table = {a['id']: a['raw']['value'] for a in out.get('ata_smart_attributes', {}).get('table', [])}
        smart.update(health='OK' if out['smart_status']['passed'] else 'FAILING', temperature=out.get('temperature', {}).get('current'),
                     reallocated=table.get(5, 0), pending=table.get(197, 0), hours=out.get('power_on_time', {}).get('hours'))
    attrs.update(smart)
    state = smart.get('health', 'unknown')
    if state == 'OK' and (smart['reallocated'] or smart['pending']):
        state = 'WARNING'
    return state, attrs

while True:
    try:
        state, attrs = read()
    except Exception as e:
        state, attrs = 'unavailable', {'error': str(e)[:200]}
    attrs.update(friendly_name='External drive', icon='mdi:harddisk', updated=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'))
    try:
        urllib.request.urlopen(urllib.request.Request('http://supervisor/core/api/states/sensor.external_drive',
            data=json.dumps({'state': state, 'attributes': attrs}).encode(),
            headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json'}), timeout=30)
        wait = 900
    except Exception:
        wait = 60  # Home Assistant is restarting
    time.sleep(wait)

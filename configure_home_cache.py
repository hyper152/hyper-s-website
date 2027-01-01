"""Run locally with a hyp.asia Zone Read + Cache Rules Edit token."""
import getpass
import json
import os
import urllib.request
import urllib.error


def main():
    for host in ('hyp.asia', 'www.hyp.asia'):
        with urllib.request.urlopen(f'https://{host}/home/', timeout=15) as response:
            if (response.status != 200 or response.headers.get('Set-Cookie')
                    or b'/_shared/visit.js?v=1' not in response.read()):
                raise SystemExit(f'{host} 首页尚未就绪，未更改缓存')
    token = os.getenv('CLOUDFLARE_API_TOKEN') or getpass.getpass('Cloudflare API token: ')

    def api(path, payload=None):
        request = urllib.request.Request(
            'https://api.cloudflare.com/client/v4/zones' + path,
            data=json.dumps(payload).encode() if payload else None,
            headers={'Authorization': 'Bearer ' + token.strip(), 'Content-Type': 'application/json'})
        with urllib.request.urlopen(request, timeout=20) as response:
            result = json.load(response)
        if not result['success']:
            raise SystemExit(result['errors'])
        return result['result']

    zones = api('?name=hyp.asia')
    if len(zones) != 1 or zones[0]['name'] != 'hyp.asia':
        raise SystemExit('请检查 hyp.asia 区域读取权限')
    base = '/' + zones[0]['id'] + '/rulesets'
    phase = 'http_request_cache_settings'
    entry = base + '/phases/' + phase + '/entrypoint'
    rule = dict(ref='hyp_home_pv1', description='Public homepage only',
                expression='(http.host in {"hyp.asia" "www.hyp.asia"} and http.request.method in {"GET" "HEAD"} and http.request.uri.path eq "/home/" and http.request.uri.query eq "")',
                action='set_cache_settings',
                action_parameters=dict(cache=True, edge_ttl=dict(mode='override_origin', default=7200,
                    status_code_ttl=[{'status_code_range': {'from': 400, 'to': 599}, 'value': -1}])))
    try:
        existing = api(entry)
    except urllib.error.HTTPError as exc:
        if exc.code != 404:
            raise
        api(base, dict(name='Cache rules', kind='zone', phase=phase, rules=[rule]))
    else:
        if not any(r.get('ref') == rule['ref'] for r in existing.get('rules', [])):
            api(base + '/' + existing['id'] + '/rules', rule)
    if not any(r.get('ref') == rule['ref'] and r.get('enabled', True)
               and r['expression'] == rule['expression'] for r in api(entry)['rules']):
        raise SystemExit('未验证到启用的首页规则')
    for _ in range(2):
        with urllib.request.urlopen('https://www.hyp.asia/home/', timeout=15) as page:
            print(page.status, page.headers.get('CF-Cache-Status'))


if __name__ == '__main__':
    main()

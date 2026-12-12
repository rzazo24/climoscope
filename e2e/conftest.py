"""Serves the app as it is in the repo and fakes every external API, so the
browser tests need no network and give the same result every time."""
import datetime
import functools
import http.server
import json
import os
import threading
import zoneinfo

import pytest
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BROWSERS = os.environ.get('BROWSERS', 'chromium,webkit').split(',')
TZ = zoneinfo.ZoneInfo('Europe/Madrid')


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@pytest.fixture(scope='session')
def base_url():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f'http://localhost:{server.server_port}/'
    server.shutdown()


def forecast():
    """A forecast for today and the next 6 days, in Madrid time: sunny,
    daylight 8:00-17:59, rain from 30 minutes from now and fog in 2 hours."""
    now = datetime.datetime.now(TZ)
    days = [str(now.date() + datetime.timedelta(d)) for d in range(7)]
    hours = [f'{d}T{h:02}:00' for d in days for h in range(24)]
    n = len(hours)
    quarter = now.replace(minute=now.minute // 15 * 15, second=0, microsecond=0)
    quarters = [(quarter + datetime.timedelta(minutes=15 * (i - 1))).strftime('%Y-%m-%dT%H:%M') for i in range(14)]
    seven = lambda v: [v] * 7
    return {
        'timezone': 'Europe/Madrid',
        'current': dict(temperature_2m=9, weathercode=0, is_day=1, relative_humidity_2m=50, wind_speed_10m=5,
                        wind_direction_10m=90, wind_gusts_10m=9, pressure_msl=1015, apparent_temperature=8),
        'minutely_15': dict(time=quarters, precipitation=[0, 0, 0, 0, 0.3, 0.9, 1.2, 0.4, 0, 0, 0, 0, 0, 0], snowfall=[0] * 14),
        'hourly': dict(time=hours, temperature_2m=[10 + i % 24 / 3 for i in range(n)], weathercode=[0] * n,
                       precipitation_probability=[0] * n, uv_index=[1] * n, is_day=[int(8 <= i % 24 < 18) for i in range(n)],
                       visibility=[400 if i == now.hour + 2 else 20000 for i in range(n)]),
        'daily': dict(time=days, temperature_2m_max=seven(15), temperature_2m_min=seven(5), weathercode=seven(0),
                      sunrise=[d + 'T08:20' for d in days], sunset=[d + 'T17:50' for d in days],
                      precipitation_probability_max=seven(0), precipitation_sum=seven(0), rain_sum=seven(0),
                      showers_sum=seven(0), snowfall_sum=seven(0), precipitation_hours=seven(0),
                      daylight_duration=[33150 - 25 * d for d in range(7)]),
    }


class FakeApis:
    """Answers the external requests. Set `offline` to make them all fail."""

    def __init__(self, base_url):
        self.base_url = base_url
        self.offline = False
        self.requests = []

    def __call__(self, route):
        url = route.request.url
        self.requests.append(url)
        if url.startswith(self.base_url):
            return route.fallback()

        def reply(body):
            route.fulfill(status=200, content_type='application/json',
                          headers={'access-control-allow-origin': '*'}, body=json.dumps(body))

        if self.offline:
            return route.abort('internetdisconnected')
        if 'api.open-meteo.com/v1/forecast' in url:
            return reply(forecast())
        if 'archive-api' in url:  # historical highs: 11° every day, so today's 15° is 4° warmer
            params = dict(p.split('=') for p in url.split('?')[1].split('&'))
            first = datetime.date.fromisoformat(params['start_date'])
            days = (datetime.date.fromisoformat(params['end_date']) - first).days + 1
            time = [str(first + datetime.timedelta(d)) for d in range(days)]
            return reply({'daily': {'time': time, 'temperature_2m_max': [11] * days}})
        if 'marine-api' in url:  # sea right next to Donostia (43.32 N); anywhere else, 1° away
            params = dict(p.split('=') for p in url.split('?')[1].split('&'))
            lat, lon = float(params['latitude']), float(params['longitude'])
            offset = 0.04 if abs(lat - 43.32) < 0.05 else 1.0
            return reply({'latitude': lat + offset, 'longitude': lon,
                          'current': {'wave_height': 1.8, 'wave_period': 11.2, 'sea_surface_temperature': 14.3}})
        if 'ensemble-api' in url:  # 40 members that disagree more each day: ±0 today up to about ±5 on day 7
            now = datetime.datetime.now(TZ)
            days = [str(now.date() + datetime.timedelta(d)) for d in range(7)]
            daily = {'time': days, 'temperature_2m_max': [15] * 7}
            for k in range(1, 40):
                daily[f'temperature_2m_max_member{k:02}'] = [15 + k * d * 0.05 for d in range(7)]
            return reply({'daily': daily})
        if 'air-quality' in url:
            return reply({'current': {'european_aqi': 25, 'us_aqi': 30}})
        if 'geocoding-api' in url:
            query = url.split('name=')[1].split('&')[0]
            return reply({'results': [{'name': f'{query}{k}', 'country': 'X', 'latitude': 10 + k, 'longitude': 2.5} for k in range(3)]})
        if 'nominatim' in url:
            return reply({'name': 'Bilbao', 'address': {'country': 'Spain'}})
        route.abort()  # photos, robots and anything else: not needed


@pytest.fixture(scope='session', params=BROWSERS)
def browser(request):
    with sync_playwright() as p:
        b = getattr(p, request.param).launch()
        yield b
        b.close()


@pytest.fixture
def app(browser, base_url):
    """Opens the app; returns a function so each test picks its options."""
    contexts = []

    def open_app(locale='en-US', storage=None, path='', **options):
        # No service worker: in WebKit, the requests of a page it controls skip
        # Playwright's routing, and would reach the real APIs instead of the fakes.
        context = browser.new_context(viewport={'width': 390, 'height': 844}, locale=locale,
                                      timezone_id='Europe/Madrid', service_workers='block', **options)
        contexts.append(context)
        apis = FakeApis(base_url)
        context.route('**/*', apis)
        if storage:
            context.add_init_script(f'Object.entries({json.dumps(storage)}).forEach(([k, v]) => localStorage.getItem(k) ?? localStorage.setItem(k, v))')
        page = context.new_page()
        page.errors = []
        page.on('pageerror', lambda e: page.errors.append(str(e)))
        page.apis = apis
        page.goto(base_url + path)
        page.wait_for_selector('.hour-col')
        return page

    yield open_app
    for c in contexts:
        c.close()

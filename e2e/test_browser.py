"""The app in real browsers: Chromium, and WebKit (the engine behind Safari).
See conftest.py for the fake APIs and the forecast they return."""
import json

from playwright.sync_api import expect

FAVORITES = json.dumps([{'name': n, 'country': 'C', 'lat': i, 'lon': i} for i, n in enumerate(['London', 'Paris', 'Tokyo'])])


def place(page):
    return page.locator('.place-name-row')


def test_renders_the_forecast_with_local_fonts(app):
    page = app()
    expect(place(page)).to_contain_text('Madrid')
    expect(page.locator('#hourlyScroll [data-icon=sun]')).to_have_count(10)
    expect(page.locator('#hourlyScroll [data-icon=moon]')).to_have_count(14)
    expect(page.locator('.day-row')).to_have_count(7)
    assert page.evaluate("document.fonts.ready.then(() => document.fonts.check('600 20px Fraunces') && document.fonts.check('500 12px \"IBM Plex Mono\"'))")
    assert not [u for u in page.apis.requests if 'google' in u]
    assert not page.errors


def test_seven_day_rows_line_up(app):
    page = app()
    distinct_lefts = page.evaluate("""['.d-icon svg', '.bar-track'].map(sel =>
        new Set([...document.querySelectorAll(sel)].map(e => Math.round(e.getBoundingClientRect().left))).size)""")
    assert distinct_lefts == [1, 1]


def test_rain_in_the_next_two_hours(app):
    page = app()
    expect(page.locator('.nowcast', has_text='Rain')).to_contain_text('Rain expected around')


def test_fog_notice_and_daylight(app):
    page = app(locale='es-ES')
    fog = page.locator('.nowcast', has_text='Niebla')
    expect(fog).to_contain_text('Niebla hacia las')
    expect(fog).to_contain_text('visibilidad de 400 m')
    expect(page.locator('.sun-row')).to_contain_text('9h 13m')
    expect(page.locator('.sun-row')).to_contain_text('mañana −25 s')


def test_compared_with_normal(app):
    page = app(locale='es-ES')
    expect(page.locator('.vs-normal')).to_have_text('4° sobre lo normal')


def test_header_fits_an_iphone_width(app):
    # 390 px is an iPhone 13; a long name and the comparison used to push the temperature out
    page = app(locale='es-ES', path='?lat=40.4168&lon=-3.7038&name=San%20Sebasti%C3%A1n%20de%20los%20Reyes&country=Spain')
    expect(page.locator('.vs-normal')).to_be_visible()
    overflow = page.evaluate("""() => {
        const panel = document.getElementById('mainPanel');
        const limit = panel.getBoundingClientRect().right - parseFloat(getComputedStyle(panel).paddingRight);
        return Math.max(...[...panel.querySelectorAll('.primary *')].map(e => e.getBoundingClientRect().right)) - limit;
    }""")
    assert overflow <= 0.5, f'{overflow:.1f} px outside the panel'


def test_sea_only_on_the_coast(app):
    coast = app(locale='es-ES', path='?lat=43.32&lon=-1.98&name=Donostia&country=Spain')
    sea = coast.locator('.sea-row')
    expect(sea).to_contain_text('1.8 m')
    expect(sea).to_contain_text('11 s')
    expect(sea).to_contain_text('14°')
    inland = app(locale='es-ES')
    expect(inland.locator('.sun-row').first).to_be_visible()
    inland.wait_for_timeout(300)
    expect(inland.locator('.sea-row')).to_have_count(0)


def test_forecast_spread(app):
    page = app(locale='es-ES')
    spreads = page.locator('.d-spread')
    expect(spreads).to_have_count(7)
    expect(spreads.nth(6)).to_have_text('±5')
    expect(spreads.first).to_have_text('')
    expect(page.locator('#dailyNote')).to_contain_text('40 escenarios')


def test_page_is_not_wider_than_an_iphone(app):
    # Wider content makes iOS shrink the whole page (it happened in 1.7.0-1.12.0)
    page = app(locale='es-ES', path='?lat=43.32&lon=-1.98&name=Donostia&country=Spain')
    expect(page.locator('.sea-row')).to_be_visible()
    expect(page.locator('#dailyNote')).not_to_be_empty()
    assert page.evaluate('document.documentElement.scrollWidth') <= 390


def test_last_metric_is_centered_on_a_phone(app):
    page = app()
    centers = page.evaluate("""() => {
        const c = (r) => r.left + r.width / 2;
        const grid = document.querySelector('.metrics').getBoundingClientRect();
        const value = document.querySelector('.metrics > :last-child .val').getBoundingClientRect();
        return [c(grid), c(value)];
    }""")
    assert abs(centers[0] - centers[1]) < 2, centers


def test_language_follows_the_device_until_one_is_picked(app):
    expect(app(locale='es-ES').locator('#cityInput')).to_have_attribute('placeholder', 'Buscar ciudad...')
    expect(app(locale='en-GB').locator('#cityInput')).to_have_attribute('placeholder', 'Search city...')
    picked = app(locale='es-ES', storage={'climoscope:lang': 'en'})
    expect(picked.locator('#cityInput')).to_have_attribute('placeholder', 'Search city...')


def test_search_with_the_keyboard(app):
    page = app()
    page.focus('#cityInput')
    page.keyboard.type('Par')
    expect(page.locator('#suggestion-2')).to_be_visible()
    page.keyboard.press('ArrowDown')
    page.keyboard.press('ArrowDown')
    expect(page.locator('#suggestion-1')).to_have_class('suggestion-item active')
    page.keyboard.press('Enter')
    expect(place(page)).to_contain_text('Par1')
    expect(page.locator('#suggestions')).to_be_hidden()


def test_enter_ignores_suggestions_from_the_previous_search(app):
    page = app()
    page.fill('#cityInput', 'Paris')
    expect(page.locator('#suggestion-0')).to_be_visible()
    page.fill('#cityInput', 'London')
    page.press('#cityInput', 'Enter')
    expect(place(page)).to_contain_text('Madrid')
    expect(page.locator('#suggestion-0')).to_contain_text('London0')
    page.press('#cityInput', 'Enter')
    expect(place(page)).to_contain_text('London0')


def test_favorites_with_keyboard_and_touch(app):
    page = app(storage={'climoscope:favorites': FAVORITES})
    page.focus('#favoritesBtn')
    page.keyboard.press('Enter')
    expect(page.locator('.fav-item-info').first).to_be_focused()
    down = page.locator('#favoritesMenu .suggestion-item').first.locator('.reorder-btn[data-dir="1"]')
    down.focus()
    page.keyboard.press('Enter')
    expect(page.locator('#favoritesMenu .fav-item-info').nth(1)).to_contain_text('London')
    page.keyboard.press('Escape')
    expect(page.locator('#favoritesMenu')).to_be_hidden()
    expect(page.locator('#favoritesBtn')).to_be_focused()

    page.click('#favoritesBtn')
    page.locator('#favoritesMenu .fav-item-info').nth(2).click()
    expect(place(page)).to_contain_text('Tokyo')


def test_escape_closes_a_modal_after_tapping_its_text(app):
    page = app()
    page.click('.aqi-val')
    expect(page.locator('#aqiModal')).to_be_visible()
    page.locator('#aqiModalBody .detail-label').first.click()
    page.keyboard.press('Escape')
    expect(page.locator('#aqiModal')).to_be_hidden()


def test_my_location_is_rounded(app):
    page = app(geolocation={'latitude': 43.2630126, 'longitude': -2.9349852}, permissions=['geolocation'])
    page.click('#geoBtn')
    expect(place(page)).to_contain_text('Bilbao')
    assert 'lat=43.26&lon=-2.93&' in page.url


def test_without_connection_the_last_forecast_is_shown(app):
    page = app(path='?lat=40.4168&lon=-3.7038&name=Madrid&country=Spain')
    page.apis.offline = True
    page.reload()
    expect(page.locator('.offline-note')).to_contain_text('Offline')
    expect(place(page)).to_contain_text('Madrid')
    page.apis.offline = False
    page.evaluate("window.dispatchEvent(new Event('online'))")
    expect(page.locator('.offline-note')).to_have_count(0)

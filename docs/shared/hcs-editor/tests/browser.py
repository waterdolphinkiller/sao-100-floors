"""Local browser regression for the prototype. Requires Python Playwright and Chromium."""
import functools
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript'}

    def log_message(self, *args):
        pass


def trial(browser, base, width, height):
    mobile = width < 1000
    context = browser.new_context(viewport=dict(width=width, height=height), has_touch=mobile)
    errors = []
    page = context.new_page()
    page.set_default_timeout(12000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

    def intercept(route):
        if route.request.url.startswith((base, 'blob:', 'data:')):
            route.continue_()
        else:
            errors.append(route.request.url)
            route.abort()

    context.route('**/*', intercept)

    def ready():
        page.locator('#studio:not([inert])').wait_for()
        assert page.locator('#err').count() == 0

    def click(selector):
        element = page.locator(selector)
        if mobile:
            element.tap()
        else:
            element.click()

    def look(garment, hat=0):
        page.locator(f'[data-w="{garment}"][aria-pressed=true]').wait_for()
        page.locator(f'[data-h="{hat}"][aria-pressed=true]').wait_for()

    try:
        page.goto(base + 'shared/hcs-editor/')
        ready()
        look('底裝')
        assert page.evaluate('document.body.scrollWidth <= innerWidth && document.body.scrollHeight <= innerHeight')
        assert page.evaluate("""() => [...document.querySelectorAll('button')].every(
            b => !b.offsetWidth || (b.offsetWidth >= 44 && b.offsetHeight >= 44))""")
        click('#help')
        click('#buttons button')
        click('[data-w=長衣]')
        look('長衣')
        for view in ['側面', '背面', '正面']:
            click(f'#views [data-view={view}]')
        # Check both pointer cancellation and releasing outside the compare button.
        box = page.locator('#compare').bounding_box()
        for lose_focus in (False, True):
            page.mouse.move(box['x'] + 15, box['y'] + 15)
            page.mouse.down()
            look('底裝')
            if lose_focus:
                page.evaluate("window.dispatchEvent(new Event('blur'))")
            else:
                page.mouse.move(2, 2)
            page.mouse.up()
            look('長衣')
        click('#lock')
        assert page.locator('[data-w=底裝]').is_disabled()
        click('#discardWear')
        look('底裝')
        assert page.locator('[data-w=底裝]').is_enabled()
        click('[data-h="1"]')
        click('[data-w=披風]')
        look('披風', 1)
        click('#discardWear')
        look('底裝', 1)
        click('#undo')
        look('披風', 1)
        click('#cancel')
        click('#buttons .primary')
        click('#buttons button')
        look('底裝')
        click('#tabs [data-go=臉髮]')
        click('[data-pane=臉髮] [data-go=穿搭]')
        click('#tabs [data-go=表現]')
        assert page.locator('#moves button').count() == 6
        click('#moves button:nth-child(2)')
        click('[data-pane=表現] [data-go=穿搭]')
        click('[data-w=長衣]')
        look('長衣')
        assert page.locator('#motion').inner_text() == '走'
        if mobile:
            click('#fold')
            click('#closer')
            click('#center')
            click('#switch')
            page.set_viewport_size(dict(width=height, height=width))
            page.locator('#portrait').wait_for()
            page.set_viewport_size(dict(width=width, height=height))
            ready()
            look('長衣')
        click('#confirm')
        click('#buttons .primary')
        look('長衣')
        assert page.locator('#confirm').is_disabled()
        page.reload()
        ready()
        look('長衣')
        click('[data-w=底裝]')
        look('底裝')
        click('#cancel')
        click('#buttons .primary')
        click('#buttons button')
        look('長衣')
        assert page.evaluate("document.querySelector('canvas').getContext('webgl2').getError()") == 0
        assert not errors, errors
        print(f'{width}x{height} OK', flush=True)
    finally:
        context.close()


def main():
    docs = Path(__file__).resolve().parents[3]
    serve = functools.partial(Handler, directory=str(docs))
    with ThreadingHTTPServer(('127.0.0.1', 0), serve) as http, sync_playwright() as p:
        thread = threading.Thread(target=http.serve_forever, daemon=True)
        thread.start()
        try:
            browser = p.chromium.launch(executable_path=os.environ.get('CHROME_BIN'))
            try:
                for w, h in [(1440, 900), (1280, 720), (844, 390), (667, 375)]:
                    trial(browser, f'http://127.0.0.1:{http.server_port}/', w, h)
            finally:
                browser.close()
        finally:
            http.shutdown()
            thread.join()


if __name__ == '__main__':
    main()

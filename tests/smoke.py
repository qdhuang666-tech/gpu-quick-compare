"""Run from the repository root with python -m tests.smoke."""
import json
import shutil
import tempfile
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from server.main import ROOT, DATA, create_server

IMAGES = ROOT / 'docs' / 'images'


def exercise(page, path):
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.set_default_timeout(5000)
    expect(page.locator('h1')).to_contain_text('5090')
    page.screenshot(path=IMAGES / 'preview.png')
    page.click('#join')
    page.locator('.box').nth(1).click()
    expect(page.locator('.line').filter(has_text='L2 缓存')).to_contain_text('96 MB64 MB')
    expect(page.locator('.line').filter(has_text='FP4 算力')).to_contain_text('1,676')
    page.screenshot(path=IMAGES / 'comparison.png', full_page=True)
    page.click('#swap')
    page.click('#home')
    page.fill('#q', 'Atlas 350')
    expect(page.locator('.precision tr').filter(has_text='MXFP6')).to_contain_text('804')
    expect(page.locator('.metrics')).to_contain_text('1,400')
    page.fill('#q', 'h200')
    assert 'H200 SXM' in page.inner_text('article')
    page.set_viewport_size({'width': 375, 'height': 812})
    page.fill('#q', '5090')
    page.screenshot(path=IMAGES / 'mobile.png', full_page=True)
    assert page.evaluate('document.body.scrollWidth') == 375
    page.fill('#q', '4090')
    assert '1,008' in page.inner_text('article')
    page.select_option('#category', label='笔记本')
    assert 'Laptop' in page.inner_text('h1')
    page.set_viewport_size({'width': 1366, 'height': 850})
    page.select_option('#category', '')
    for query, model in [('PPU', 'M890P'), ('MetaX C588', 'C588'), ('昆仑芯 R200-8F', 'R200-8F'), ('华为 300I A2 64GB', '300I A2')]:
        page.fill('#q', query)
        expect(page.locator('h1')).to_contain_text(model)
    expect(page.locator('.metrics')).to_contain_text('FP16')
    page.reload()
    page.goto(page.url + '#q=950DT')
    expect(page.locator('.item')).to_have_count(3)
    expect(page.locator('.metrics')).to_contain_text('128 MB')
    expect(page.locator('.precision tr').filter(has_text='MXFP4')).to_contain_text('2,007')
    expect(page.locator('.precision tr').filter(has_text='FP32')).to_contain_text('30')
    page.screenshot(path=IMAGES / 'ascend.png', full_page=True)
    page.click('#join')
    page.evaluate("history.replaceState(null, '', location.pathname)")
    page.fill('#q', '950PR 84GB')
    expect(page.locator('.item')).to_have_count(2)
    page.locator('.box').first.click()
    expect(page.locator('.line').filter(has_text='L2 缓存')).to_contain_text('128 / 112 MB')
    expect(page.locator('.line').filter(has_text='Cube MXFP4')).to_contain_text('1,730')
    page.reload()
    page.fill('#q', 'MLU370-X8')
    page.click('#join')
    page.fill('#q', 'RG800')
    page.locator('.box').first.click()
    expect(page.locator('.line').filter(has_text='FP16')).to_contain_text(['96 TFLOPS128 TFLOPS'])
    expect(page.locator('.line').filter(has_text='INT8')).to_contain_text('256 TOPS')
    page.click('#add')
    page.fill('[name=vendor]', 'AMD')
    page.fill('[name=name]', 'Demo')
    page.click('#form .primary')
    expect(page.locator('#modal')).not_to_be_visible()
    page.reload()
    expect(page.locator('h1')).to_have_text('Demo')
    page.click('#edit')
    page.fill('[name=bw]', '789')
    page.fill('[name=l2]', '64')
    page.get_by_text('其他精度算力').click()
    page.fill('[name=bf16]', '234')
    page.click('#form .primary')
    expect(page.locator('#modal')).not_to_be_visible()
    assert json.loads(path.read_bytes())[0]['bw'] == 789
    page.reload()
    expect(page.locator('article')).to_contain_text('789')
    expect(page.locator('.precision')).to_contain_text('234')
    expect(page.locator('.metrics')).to_contain_text('64 MB')
    page.click('#manage')
    before = path.read_bytes()
    csv = 'vendor,name,cat,mem\nAMD,Demo,桌面显卡,32\nIntel,Test,工作站,8'
    page.set_input_files('#upload', dict(name='test.csv', mimeType='text/csv', buffer=csv.encode()))
    expect(page.locator('#summary')).to_contain_text('新增 1 条，更新 1 条')
    assert before == path.read_bytes()
    page.click('#apply')
    expect(page.locator('#manager')).not_to_be_visible()
    rows = json.loads(path.read_bytes())
    assert rows[0]['vendor'] == 'Intel' and rows[1]['bw'] == 789 and rows[1]['mem'] == 32
    page.click('#manage')
    with page.expect_download() as download:
        page.click('#export')
    assert json.loads(download.value.path().read_bytes()) == rows
    rows[0]['mem'] = 64
    page.set_input_files('#upload', dict(name='test.json', mimeType='application/json', buffer=json.dumps(rows).encode()))
    expect(page.locator('#summary')).to_contain_text('新增 0 条，更新 1 条')
    page.click('#apply')
    expect(page.locator('#manager')).not_to_be_visible()
    assert json.loads(path.read_bytes()) == rows
    page.click('#manage')
    page.set_input_files('#upload', dict(name='test.csv', mimeType='text/csv', buffer=csv.replace('32', '-1').encode()))
    expect(page.locator('#summary')).to_contain_text('无法导入')
    assert page.is_disabled('#apply') and json.loads(path.read_bytes()) == rows
    page.click('#close-data')
    page.click('#edit')
    path.write_bytes(path.read_bytes() + b'\n')
    messages = []
    page.on('dialog', lambda d: (messages.append(d.message), d.accept()))
    with page.expect_response('**/api/gpus') as response:
        page.click('#form .primary')
    assert response.value.status == 409
    expect(page.locator('#form .primary')).to_be_enabled()
    assert '已变化' in messages[0]
    assert not errors, errors


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
        path = Path(folder) / 'gpus.json'
        shutil.copyfile(DATA, path)
        with create_server(0, path) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            browser = p.chromium.launch(channel='chrome')
            page = browser.new_page(viewport={'width': 1366, 'height': 850})
            page.goto('http://' + server.host + '/')
            exercise(page, path)
            browser.close()
            server.shutdown()
    print('PASS')

import csv
import hashlib
import io
import json
import math
import os
import re
import tempfile
import uuid
from pathlib import Path

REQUIRED = ('vendor', 'name', 'cat')
NUMBERS = {'mem', 'bw', 'fp', 'fp16', 'int8', 'ai', 'cores', 'bus', 'power', 'base', 'boost'}
NUMBERS.update({
    'l2', 'cubeCores', 'vectorCores', 'fp64', 'tf32',
    'bf16', 'fp4', 'fp6', 'mxfp6', 'fp8', 'hif8', 'mxfp8', 'mxfp4',
    'int4', 'int16', 'int32', 'int64', 'cubeMxfp4',
    'cubeHif8', 'cubeMxfp8', 'cubeFp8', 'cubeInt8', 'cubeBf16',
    'cubeFp16', 'cubeTf32', 'vectorFp16', 'vectorBf16', 'vectorFp',
    'vectorInt8', 'vectorInt16', 'vectorInt32', 'vectorInt64',
})
FIELDS = NUMBERS | {'memOptions', 'bwOptions', 'l2Options'} | set(REQUIRED) | {'id', 'arch', 'kind', 'note', 'url', 'rateUrl'}


def identity(row):
    return tuple(row[k].casefold() for k in REQUIRED)


def clean(raw):
    if not isinstance(raw, dict) or not raw:
        raise ValueError('每条记录必须是对象')
    row = {}
    for key, value in raw.items():
        if key not in FIELDS:
            raise ValueError(f'未知字段 {key}')
        if isinstance(value, str):
            value = value.strip()
        if key in NUMBERS:
            if value in (None, ''):
                value = None
            else:
                if isinstance(value, bool) or not isinstance(value, (int, float, str)):
                    raise ValueError(f'{key} 必须为非负数字')
                value = float(value) if isinstance(value, str) else value
                if not math.isfinite(value) or value < 0:
                    raise ValueError(f'{key} 必须为非负数字')
        elif value is None:
            value = ''
        elif not isinstance(value, str):
            raise ValueError(f'{key} 必须为文本')
        if key == 'id' and value and not re.fullmatch(r'[A-Za-z0-9_-]{1,80}', value):
            raise ValueError('id 格式错误')
        if key in ('url', 'rateUrl') and value and not re.match(r'^https?://\S+$', value, re.I):
            raise ValueError(f'{key} 请填写 http 或 https 链接')
        row[key] = value
    if not all(row.get(k) for k in REQUIRED):
        raise ValueError('请填写 vendor、name、cat')
    return row


def check_options(row):
    for key in ('mem', 'bw', 'l2'):
        options = row.get(key + 'Options')
        if options:
            values = [float(n) for n in options.split('/')]
            if not all(math.isfinite(n) and n > 0 for n in values) or max(values) != row.get(key):
                raise ValueError(f'{key} 应填写各档选项中的最大值')


def read_catalog(path):
    data = path.read_bytes()
    rows = json.loads(data.decode('utf-8-sig'))
    if not isinstance(rows, list):
        raise ValueError('数据文件应为 JSON 数组')
    ids, names = set(), set()
    for i, raw in enumerate(rows):
        row = clean(raw)
        check_options(row)
        if not row.get('id') or row['id'] in ids or identity(row) in names:
            raise ValueError(f'第 {i+1} 条的 id 缺失或记录重复')
        ids.add(row['id'])
        names.add(identity(row))
        rows[i] = row
    return rows, hashlib.sha256(data).hexdigest()


def parse_upload(text, fmt):
    text = text.lstrip('\ufeff')
    if fmt == 'json':
        return json.loads(text)
    if fmt != 'csv':
        raise ValueError('请选择 JSON 或 CSV 文件')
    reader = csv.DictReader(io.StringIO(text), strict=True)
    keys = reader.fieldnames or []
    if len(set(keys)) != len(keys):
        raise ValueError('CSV 表头重复')
    rows = []
    for row in reader:
        if None in row or None in row.values():
            raise ValueError(f'CSV 第 {reader.line_num} 行列数不匹配')
        rows.append({k: v for k, v in row.items() if v.strip()})
    return rows


def merge(rows, incoming, mode):
    if not isinstance(incoming, list) or not incoming:
        raise ValueError('请提供非空记录数组')
    indexed = {r['id']: r for r in rows}
    names = {identity(r): r['id'] for r in rows}
    seen, added, changed = set(), [], 0
    for i, raw in enumerate(incoming, 1):
        try:
            item = clean(raw)
            name = identity(item)
            key = item.get('id') or names.get(name) or 'u' + uuid.uuid4().hex
            if key in seen or names.get(name, key) != key:
                raise ValueError('重复记录或型号与 id 冲突')
            seen.add(key)
            old = indexed.get(key)
            if mode == 'create' and old:
                raise ValueError('该显卡已存在，请在详情页编辑')
            if mode == 'edit' and not old:
                raise ValueError('找不到要编辑的显卡')
            item['id'] = key
            if old:
                del names[identity(old)]
                item = {**old, **item}
                if old.get('rateUrl') and any(item.get(k) != old.get(k) for k in ('bw', 'bus')):
                    item.pop('rateUrl', None)
                    item['note'] = re.sub('带宽按(?:华硕|微星)[^。]+。', '', item.get('note', ''))
                if old.get('note', '').startswith('FP32 估算') and item.get('note') == old['note']:
                    if item.get('fp') != old.get('fp'):
                        item['note'] = item['note'].partition('。')[2]
                    elif any(item.get(k) != old.get(k) for k in ('cores', 'boost')):
                        item['fp'] = round(item['cores'] * item['boost'] / 500, 2) if item.get('cores') and item.get('boost') else None
                changed += int(item != old)
            else:
                added.append(item)
            check_options(item)
            names[name] = key
            indexed[key] = item
        except (ValueError, OverflowError) as exc:
            raise ValueError(f'第 {i} 条记录有误，{exc}') from exc
    return added + [indexed[r['id']] for r in rows], len(added), changed, key


def write_catalog(path, rows):
    content = json.dumps(rows, ensure_ascii=False, allow_nan=False, indent=2) + '\n'
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False, suffix='.tmp') as f:
        tmp = Path(f.name)
    try:
        tmp.write_bytes(content.encode('utf-8'))
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)

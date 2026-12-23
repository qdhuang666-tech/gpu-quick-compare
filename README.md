# GPU Atlas

本地显卡规格查询、编辑与双卡对比工具。内置 183 条配置，覆盖 NVIDIA、华为、昆仑芯、平头哥真武 PPU、沐曦和寒武纪。各型号的公开资料和供货说明见详情页。

## 启动

Windows 双击 **GPU-Atlas.cmd**。需要 Python 3.10 或更高版本，运行应用仅使用标准库。保持服务窗口打开，按 Ctrl+C 停止。也可以在项目根目录运行以下命令。

```sh
python -m server.main --open
```

本地地址为 [GPU Atlas](http://127.0.0.1:17865/)，服务只监听本机。根目录的 [index.html](index.html) 用于从旧版迁移数据。若曾在旧版修改记录，请用原浏览器和原用户配置打开该文件，导出修改，再在新版导入。

![显卡库](docs/images/preview.png)

## 使用

- 按 / 搜索型号、架构、显存或厂商，可叠加类型和厂商筛选。勾选两张显卡进入[双卡对比](docs/images/comparison.png)。
- 在「添加显卡」或详情页「编辑」保存，页面会写入 [data/gpus.json](data/gpus.json)。刷新页面重新加载磁盘内容，搜索和对比在浏览器内完成。
- 「数据管理」支持导出全部 JSON、下载 CSV 模板、预览和确认导入。详见[字段及合并规则](docs/data.md)。
- 编辑会改变 Git 跟踪的数据文件。提交前可以用 git diff -- data/gpus.json 检查变动。应用不会自动提交或上传。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| data/ | 唯一显卡数据文件 gpus.json |
| web/ | 页面、样式、交互脚本、图标和导入模板 |
| server/ | 本地 HTTP 服务、数据校验、合并与写入 |
| tests/ | 使用临时数据副本的浏览器测试 |
| docs/ | 数据说明和界面截图 |

## 测试

测试额外需要已安装的 Google Chrome 和 Python Playwright。测试会更新 docs/images 中的截图。

```sh
python -m pip install playwright
python -m tests.smoke
```

## 推送到空的远程仓库

将下方占位符替换为实际仓库地址。若远端已有提交，先获取并检查历史。

```sh
git remote add origin "<远程仓库地址>"
git push -u origin main
```

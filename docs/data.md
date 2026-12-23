# 数据文件与导入规则

应用从 [gpus.json](../data/gpus.json) 加载 UTF-8 JSON 数组。每条记录对应一种显卡配置。编辑或导入时会先校验所有记录，再通过同目录临时文件整体替换。页面打开后如数据文件发生变化，保存会被拒绝，需刷新并重新操作。

## 导入

建议先在「数据管理」导出备份。支持 UTF-8 JSON 数组和逗号分隔的 [CSV 模板](../web/template.csv)。文件在本机处理，确认前仅预览数量。上传请求上限为 16 MiB，含传输时的 JSON 转义。

- 每行必须填写 vendor、name、cat。提供 id 时优先按 id 匹配，未提供时按厂商、型号、类型匹配，忽略大小写。新记录自动生成唯一 id。修改名称时请保留原 id。
- 更新时未提供的字段保持原值。CSV 中的空白单元格会跳过，JSON 可用 null 清空可选值。未包含在导入文件中的记录会保留。
- 重复记录、未知字段、无效数值或冲突的标识会导致整批拒绝。请明确区分同名的不同容量和硬件版本。
- 直接编辑磁盘文件时，所有条目均须有唯一 id。请保持数组格式并在保存后刷新页面。

## 字段

| 字段 | 含义 |
| --- | --- |
| id | 1 至 80 位字母、数字、短横线或下划线 |
| vendor、name、cat | 厂商、型号、产品类型，必填 |
| arch、kind | GPU 架构、显存类型 |
| mem、bw、bus | 显存容量 GB、带宽 GB/s、位宽 bit |
| fp、fp16 | FP32、FP16 浮点算力，单位 TFLOPS |
| int8、ai | INT8 整数算力、厂商口径 AI 算力，单位 TOPS |
| cores、power | 计算核心数、最大功耗 W |
| base、boost | 基础频率、加速频率 GHz |
| note、url、rateUrl | 备注、参考链接、显存速率来源链接 |

数值字段填写非负数字，不带千分位和单位。缺失值显示为 —。

## 分精度算力与 L2 缓存

2026 年 12 月 23 日新增 [昇腾 950DT](https://www.hiascend.com/hardware/processor?tag=950dt) 三档和 [950PR](https://www.hiascend.com/hardware/processor?tag=950pr) 两档单芯片配置，按 Cube 核心数区分。与已有的 Atlas 350 整卡分开记录。950PR 的 84 GB 选项来自产品页。各档算力以产品规格表为准。

- l2 为 AI 计算单元共享的 L2 缓存容量（MB）。多档规格在 memOptions、bwOptions、l2Options 填入用 / 分隔的数值，mem、bw、l2 记录各项上限。上限属于系列，不能据此推断每一款的实配。对比时多档项目不绘制倍率条。
- fp64、fp（FP32）、tf32、bf16、fp16、fp8、fp6、fp4、mxfp8、hif8、mxfp6、mxfp4 用 TFLOPS。int4、int8、int16、int32、int64 用 TOPS。ai 仍保留厂商口径。
- cubeCores 和 vectorCores 分别表示矩阵和向量单元数量。按 [CSV 表头](../web/template.csv) 填写分项，例如 cubeFp16、vectorFp16 和 vectorFp（向量 FP32）。总计与分项独立记录，未给出总计时保留空白。

[查看昇腾详情页示例](images/ascend.png)

## 国产加速卡资料范围

2026 年 12 月 22 日补充 43 条配置。每条记录的 url 指向参考资料，备注标记资料类型。官网列示、产品发布、适配清单与项目部署均不能保证当前有现货，实际采购需向供应商询价。云端商用指可购买算力，未确认单卡零售。未披露的单卡数值留空。

| 厂商 | 配置数 | 资料和计量说明 |
| --- | ---: | --- |
| 华为 | 10 | Atlas 企业产品页和发布资料、两所高校的昇腾平台文档。910C 容量为两个独立显存区的合计。 |
| 昆仑芯 | 9 | 昆仑芯产品表与百度智能云部署资料。R100 分功耗档，P800 容量按虚拟卡规格推算。 |
| 平头哥 | 3 | 阿里云真武 PPU 云服务和 ACS 规格，按单卡记录。 |
| 沐曦 | 12 | 官网加速卡目录，含 PCIe 卡和 OAM 模组。MetaXLink 互联速率仅写入备注。 |
| 寒武纪 | 9 | 官网板卡规格，另有 CNToolkit 列明的 MLU590-H8、M9，后两款仅核实适配信息。 |

详情优先显示 FP32，未提供时按 FP16、INT8 顺序显示可用算力。对比时各精度单列，缺失不按零处理。带宽采用十进制 GB/s，1 TB/s 等于 1000 GB/s。

## NVIDIA 初始数据范围

2026 年 12 月 22 日整理。含桌面显卡、笔记本、工作站、移动工作站、嵌入式和数据中心产品。主要参考 NVIDIA 美国及中国区产品页、系列对比表和产品规格书。记录中附有参考链接，涵盖部分历史型号，未逐一核实实时库存。插图为统一示意图。

部分 GeForce 的 FP32 按 CUDA 核心数 × 加速频率（GHz）× 2 ÷ 1000 估算，频率取整会影响结果。部分 GeForce 桌面显卡按华硕或微星同型号显存速率计算理论带宽。不同版本、功耗限制和散热设计会影响实际性能。AI TOPS 涉及不同精度和稀疏性条件，不宜直接推断实测性能。

## 2026 年 12 月 23 日规格补录

- [华为 Atlas 350](https://www.hiascend.com/hardware/accelerator-card) 采用板卡表的 112 GB HBM、1400 GB/s 和各精度理论值。未套用处理器系列的 L2 档位。FP4、MXFP4 和 MXFP6 各自独立，支持某种精度但没有峰值时该项留空。
- 昆仑芯 R、K 系列及 RG800 和寒武纪 MLU370、MLU270 的整数峰值取各记录产品表。MLU270 沿用厂商的 1024 GOPS 换算口径。真武的云实例说明只列支持精度，沐曦的互联带宽不计入显存带宽。
- GeForce 型号对照表见 [Blackwell 附录 A–C](https://images.nvidia.com/aem-dam/Solutions/geforce/blackwell/nvidia-rtx-blackwell-gpu-architecture.pdf)、[Ada 附录 A–D](https://images.nvidia.com/aem-dam/Solutions/geforce/ada/nvidia-ada-gpu-architecture.pdf)、[Ampere GA102](https://www.nvidia.com/content/dam/en-zz/Solutions/geforce/ampere/pdf/NVIDIA-ampere-GA102-GPU-Architecture-Whitepaper-V1.pdf)、[Turing 附录 B](https://images.nvidia.com/aem-dam/en-zz/Solutions/design-visualization/technologies/turing-architecture/NVIDIA-Turing-Architecture-Whitepaper.pdf) 和 [RTX 4060 Ti 缓存说明](https://www.nvidia.com/en-us/geforce/news/rtx-40-series-vram-video-memory-explained/)。按具体型号取 L2，1024 KB 计 1 MB。GeForce 张量算力取稠密值，FP8、FP16 使用 FP16 累加，BF16、FP4 使用 FP32 累加。INT32 为非张量算力。AI TOPS 单独保留。
- H100 SXM 的核心数、位宽和 L2 见 [Hopper 表 3](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/)，A100 缓存见 [Ampere 架构说明](https://developer.nvidia.com/blog/nvidia-ampere-architecture-in-depth/)。H100 和 H200 的张量峰值由产品页带稀疏加速的数字除以 2 估算，存在取整差异。B200、B300 的 HGX 八卡数据按 8 等分，其中仅列稀疏值的项目再除以 2。Rubin 采用单 GPU 稠密训练规格。L40、L4 采用 Ada 白皮书稠密列。各记录 url 指向产品页，rateUrl 指向换算带宽时使用的板卡资料。
- 工作站显存位宽来自 NVIDIA 产品页所附规格书，按下表核查。

| 型号 | 规格书 |
| --- | --- |
| RTX PRO 6000 Blackwell | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/data-center/rtx-pro-6000-blackwell-workstation-edition/workstation-blackwell-rtx-pro-6000-workstation-edition-nvidia-us-3519208-web.pdf) |
| RTX PRO 6000 Blackwell Max-Q | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/professional-desktop-gpus/rtx-pro-6000-max-q/workstation-datasheet-blackwell-rtx-pro-6000-max-q-nvidia-us-5349650-web.pdf) |
| RTX PRO 5500 Blackwell | [PDF](https://www.nvidia.com/content/dam/en-zz/nvidiaweb/products/workstations/professional-desktop-gpus/rtx-pro-5500/workstation-datasheet-rtx-pro-5500-we-nvidia-us-6044073-web.pdf) |
| RTX PRO 5000 Blackwell 48GB / 72GB | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/professional-desktop-gpus/rtx-pro-5000-blackwell/workstation-datasheet-blackwell-rtx-pro-5000-5488550-nvidia.pdf) |
| RTX PRO 4500 Blackwell | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/data-center/rtx-pro-4500-blackwell/workstation-datasheet-blackwell-rtx-pro-4500-we-nvidia-us-5108623-web.pdf) |
| RTX PRO 4000 Blackwell | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/professional-desktop-gpus/rtx-pro-4000/workstation-datasheet-rtx-pro-4000-nvidia-us-web.pdf) |
| RTX PRO 4000 Blackwell SFF Edition | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/professional-desktop-gpus/rtx-pro-4000-sff/workstation-datasheet-blackwell-rtx-pro-4000-sff-nvidia-us-4016700.pdf) |
| RTX PRO 2000 Blackwell | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/professional-desktop-gpus/rtx-pro-2000/workstation-datasheet-blackwell-rtx-pro-2000-nvidia-us-4016661.pdf) |
| RTX 4500 Ada | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-4500-datasheet.pdf) |
| RTX 4000 Ada | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-4000-datasheet.pdf) |
| RTX 4000 SFF Ada | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-4000-sff-datasheet.pdf) |
| A800 40GB Active | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-a800-40gb-active-datasheet.pdf) |
| RTX A6000 | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-a6000-datasheet.pdf) |
| RTX A5500 | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-a5500-datasheet.pdf) |
| RTX A5000 | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-a5000-datasheet.pdf) |
| RTX A4500 | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-a4500-datasheet.pdf) |
| RTX A4000 | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-a4000-datasheet.pdf) |
| RTX A2000 6GB / 12GB | [PDF](https://www.nvidia.com/content/dam/en-zz/Solutions/products/workstations/nvidia-rtx-a2000-12gb-datasheet.pdf) |
| RTX A1000 | [PDF](https://dam-cdn.nvd.orangelogic.com/AssetLink/3go5lvr2vupn73or2e662t7h6g1b36l1.pdf) |
| RTX A400 | [PDF](https://dam-cdn.nvd.orangelogic.com/AssetLink/k28c3b6382sbi8n8jxl686l4ka3816p8.pdf) |

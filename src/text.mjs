export const labels = {
  offline: ["仅在本机处理", "Runs offline"],
  help: ["使用说明", "Guide"],
  close: ["关闭", "Close"],
  kicker: [
    "SNAPMAKER U1  /  切片文件检查",
    "SNAPMAKER U1  /  SLICED FILE REVIEW",
  ],
  title: ["切片后，二维码还能读出来吗？", "Did the QR code survive slicing?"],
  subtitle: [
    "从模型的实际挤出路径还原码面，分别检查配色、线宽和读取内容。",
    "Rebuild the visible face from extrusion paths. Compare spool colours, line widths and decoded text.",
  ],
  load: ["导入切片", "Open sliced file"],
  demo: ["试用样例", "Example"],
  plate: ["打印板", "Plate"],
  clear: ["清除文件", "Clear file"],
  top: ["顶面", "Top"],
  bottom: ["翻看底面", "Underside"],
  layer: ["视图", "View"],
  all: ["完整表面", "Surface"],
  current: ["当前配色", "Spool colours"],
  proof: ["明暗对照", "Contrast test"],
  plain: ["喷头分布", "Tool map"],
  uncrop: ["还原全图", "Full view"],
  palette: ["喷头与耗材", "Tools & spools"],
  reset: ["还原配色", "Reset colours"],
  expected: ["核对目标文本（选填）", "Expected text (optional)"],
  placeholder: ["留空只检查能否读取", "Leave empty to check readability"],
  samples: ["读取结果", "Decode results"],
  six: ["同一码面 · 6 种分辨率", "One face · six resolutions"],
  width: ["改变线宽再试", "Line width sensitivity"],
  widthNote: [
    "按标称线宽的 90%、100%、110% 重画，显示 jsQR 在六种尺寸下的读取次数。",
    "The number of resolutions read by jsQR when nominal strokes are redrawn at 90%, 100% and 110% width.",
  ],
  evidence: ["数据来源与边界", "Evidence & limits"],
  export: ["导出核验记录", "Export evidence"],
  legal: [
    "独立开源工具预研 · 不连接打印机，不生成打印指令。屏幕读取结果不能保证实物可扫。",
    "Independent prototype. No printer connection or machine output. A digital read does not guarantee a physical scan.",
  ],
  libraries: ["第三方许可", "Notices"],
  drop: ["松开以读取一份本地切片", "Drop one sliced file here"],
  upload: ["我的切片", "My file"],
  choose: ["请选择一块打印板", "Select a plate"],
  idle: [
    "选择一个样例或导入本地切片。",
    "Select an example or open a sliced file.",
  ],
  loading: [
    "正在还原码面并交叉核对两个解码器…",
    "Reconstructing the face and comparing both readers…",
  ],
  slider: [
    "点击色块可试换耗材。右侧百分比是当前表面上各喷头留下的面积占比。",
    "Select a swatch to simulate a different spool. Percentages show visible deposited area.",
  ],
  decodeLabel: ["读取内容已隐藏", "Decoded text hidden"],
  candidateLabel: ["对照结果已隐藏", "Contrast result hidden"],
  show: ["查看文本", "Reveal"],
  hide: ["隐藏文本", "Hide"],
  shown: ["读取内容", "Decoded text"],
  altShown: ["明暗对照读出的内容", "Contrast test text"],
  spec: ["根据文件配色", "File palette"],
  manual: ["正在模拟配色", "Simulated colours"],
  guess: ["含假设颜色", "Includes defaults"],
  probe: [
    "指向路径看行号。在左图拖框可单独检查一个标签。",
    "Point to trace a path. Drag on the left to isolate one tag.",
  ],
  noMark: ["此处无模型路径", "No model path here"],
  line: ["源文件行", "Source line"],
  plateDim: ["检查范围", "View size"],
  layers: ["模型层数", "Model layers"],
  heads: ["可见喷头", "Visible tools"],
  paths: ["模型线段", "Model segments"],
  paletteMissing: [
    "文件未提供部分颜色。请先按实际耗材设置色块。",
    "Some colours are missing. Set them to the intended spools before interpreting the results.",
  ],
  uncertain: [
    "输入含未覆盖的细节，请复核下面的限制。",
    "Some input details could not be reconstructed. Review the limits below.",
  ],
  onefile: ["一次请只打开一个文件。", "Choose one file at a time."],
  unknownModel: ["未标注机型", "Unspecified printer"],
  source: ["本地样例", "Local example"],
  openFile: ["本地文件", "Local file"],
  resetView: [
    "只显示模型的平面挤出路径，灰色区域没有记录到材料。",
    "Only planar model extrusion is shown. Grey means no deposited material was recorded.",
  ],
  notDetected: ["未恢复二维码", "No QR recovered"],
  quiet: ["没有可用的明暗分组。", "No readable split found."],
  tray: ["载入样例", "Choose an example"],
  read: ["读出", "Read"],
  miss: ["未读出", "No read"],
};
export const cases = [
  [
    "lost",
    "三喷头 · 两卷同色",
    "Three tools · two matching spools",
    "U1-BIN-042",
    "top",
  ],
  [
    "duo160",
    "双色标签 · 清晰对照",
    "Two tools · clear baseline",
    "U1-BIN-042",
    "top",
  ],
  [
    "split4",
    "四色标签 · 仅一个解码器读出",
    "Four tools · one reader succeeds",
    "AISLE-6/BIN-127",
    "top",
  ],
  [
    "reverse",
    "反面标签 · 翻到底面",
    "Bed-facing label · underside",
    "U1-BIN-042",
    "bottom",
  ],
  [
    "tiny",
    "小尺寸标签 · 细节丢失",
    "Tiny label · lost detail",
    "U1-BIN-042",
    "top",
  ],
  [
    "sample",
    "三色标签 · 颜色已还原",
    "Three tools · colours restored",
    "U1-BIN-042",
    "top",
  ],
  [
    "inverted",
    "反色标签 · 浅色图案",
    "Inverted label · light pattern",
    "SPARE-108",
    "top",
  ],
  ["blank", "空白底板 · 阴性对照", "Blank plate · negative control", "", "top"],
];
export const responses = {
  match: [
    [
      "模拟码面上，两者都读出了目标文本",
      "Both readers found the target in the projection",
    ],
    [
      "请继续检查不同尺寸的读取结果。小尺寸、反光和实物表面都可能改变结果。",
      "Check the resolution results below. Size, glare and the actual surface can change readability.",
    ],
    "ok",
  ],
  read: [
    [
      "两个解码器从模拟码面读出相同内容",
      "Both readers agree on the digital projection",
    ],
    [
      "可以填写目标文本核对内容。不会自动打开读出的链接。",
      "Enter the expected text to verify the content. Decoded links are never opened.",
    ],
    "ok",
  ],
  fragile: [
    ["只有一个解码器读出", "Only one reader found a code"],
    [
      "另一种解码器未能读出。建议复查码面细节和配色，再考虑打样。",
      "Check fine detail, colours and downsampling before making a physical test piece.",
    ],
    "warn",
  ],
  contrast: [
    ["当前配色未读出，明暗对照能读出", "Only the contrast test reads"],
    [
      "同一组路径换成深浅分明的颜色后，jsQR 读出了内容。先核对喷头和实际耗材的对应关系。",
      "jsQR found a code after separating the same toolpaths into dark and light groups. Check which spools are assigned to each tool.",
    ],
    "warn",
  ],
  different: [
    ["读到的内容与目标不同", "The code contains different text"],
    [
      "逐字核对文本，包括大小写、空格和标点。如果板上有多个码，请先拖框选中一个。",
      "Check case, spaces and punctuation. If several codes share the plate, isolate one first.",
    ],
    "fail",
  ],
  differentGeometry: [
    [
      "只有对照配色能读出，且内容不匹配",
      "Contrast result differs from the target",
    ],
    [
      "当前配色没有读出。请同时核对标签内容和喷头配色。",
      "The selected palette did not decode. Check both the artwork and spool assignments.",
    ],
    "fail",
  ],
  ambiguous: [
    ["不同条件下读出的内容不一致", "Conflicting results"],
    [
      "这可能是多码场景。请在左图拖框只保留一个标签后复查。",
      "There may be more than one code. Drag over a single label on the left and retry.",
    ],
    "fail",
  ],
  one: [
    ["这一面只见一种耗材", "One visible tool on this face"],
    [
      "试试翻看另一面，或确认图案是否在切片时消失。不推断空隙的真实底色。",
      "Try the other face or check whether the pattern survived slicing. Empty pixels have no known physical background.",
    ],
    "warn",
  ],
  unknown: [
    ["当前视图未读出二维码", "No code found in this view"],
    [
      "两个解码器都未读出，明暗分组也未恢复内容。可试另一面、缩小范围或放大模型后重新切片。",
      "Neither reader found a code and the contrast groups did not help. Try the other face, crop the label, or slice a larger model.",
    ],
    "warn",
  ],
  empty: [
    ["选区没有模型路径", "No paths in the selected area"],
    [
      "还原全图，或在其他层中选择一个区域。",
      "Reset the view or try another layer.",
    ],
    "warn",
  ],
  binary: [
    ["读出了非文本内容", "Non-text payload"],
    [
      "此工具只比较可显示文本，无法在这里核对二进制内容。",
      "Only text is compared. The binary content cannot be verified here.",
    ],
    "warn",
  ],
};
export const errors = {
  onefile: labels.onefile,
  internal: [
    "分析未完成，请重新打开文件。",
    "The analysis did not complete. Reopen the file.",
  ],
  format: ["没有识别出切片文本。", "Unrecognised sliced file."],
  size: [
    "文件或解压后的单块切片超过 48 MiB，或文件为空。",
    "The file is empty or exceeds 48 MiB before or after extraction.",
  ],
  archive: [
    "无法读取压缩包。请改用单独的 .gcode 文件。",
    "Cannot read this archive. Try an individual .gcode file.",
  ],
  unsliced: [
    "这个项目里没有 .gcode。请先在 Snapmaker Orca 中切片，并导出切片文件。",
    "This project has no .gcode entry. Slice it in Snapmaker Orca and export the sliced plate.",
  ],
  gzip: [
    "浏览器不支持此压缩格式。请解压后再导入。",
    "Unpack the G-code before importing it in this browser.",
  ],
  noPaths: [
    "没有找到带模型特征标记的挤出路径。请使用保留注释的 Snapmaker Orca 切片。",
    "No tagged model extrusion found. Use a Snapmaker Orca slice that includes feature comments.",
  ],
  position: [
    "缺少起始坐标，无法可靠重建。",
    "A starting coordinate is missing.",
  ],
  units: ["当前只处理毫米单位。", "Only millimetre coordinates are supported."],
  arc: ["此文件包含未支持的弧线参数。", "An arc uses unsupported parameters."],
  nonplanar: ["暂不处理非平面挤出。", "Non-planar extrusion is not supported."],
  incomplete: [
    "切片缺少结束标志，请检查文件是否完整。",
    "The executable block has no end marker. Check that the file is complete.",
  ],
  range: ["有数值超出支持范围。", "A value is out of range."],
  complex: [
    "路径过多或投影计算量过大。请使用更小的单板文件。",
    "Too many paths or raster operations. Try a smaller single plate.",
  ],
  tool: [
    "模型使用了 T0 至 T3 之外的编号。",
    "The model uses tools outside T0–T3.",
  ],
  region: ["选区太小，请重新选择。", "The selection is too small."],
  slow: [
    "处理超时，请重新打开一份较小的切片。",
    "Processing timed out. Try a smaller slice.",
  ],
  unsupported: [
    "浏览器无法启动离线分析，请用新版桌面浏览器打开本地文件。",
    "The local analyser could not start. Open the file in a recent desktop browser.",
  ],
};
export const limitations = {
  profile: ["未识别为 Snapmaker U1，结果仅供探索", "U1 profile not verified"],
  inferredTool: [
    "首个模型路径未指定喷头，暂按 T0 计算",
    "T0 assumed before the first explicit tool selection",
  ],
  width: [
    "部分线宽使用文件默认值或 0.42 mm",
    "Some widths use the file default or 0.42 mm",
  ],
  role: ["跳过了未识别的模型特征", "Unrecognised model features were skipped"],
  partial: [
    "部分路径包含回抽补偿，起点按挤出比例估计",
    "A move partly repaid retraction; its deposit start was interpolated",
  ],
  layerCount: [
    "文件声明的层数与标记数不同",
    "The file and layer marker counts differ",
  ],
  colors: ["部分颜色缺失，使用了默认值", "Missing colours use defaults"],
};
export const helpText = [
  [
    ["怎样试一次", "First check"],
    [
      "先看“三喷头”样例。T2 的颜色与 T0 相同，一部分图案消失。点击试用对照色，或把 T2 手动改为 #0C6775。再切换到四色样例，看看为什么需要两个解码器。",
      "Start with the three-tool example. T2 and T0 share a colour, hiding part of the design. Apply the contrast split or set T2 to #0C6775. Then try the four-tool label to see why a second reader matters.",
    ],
  ],
  [
    ["怎样导入", "Your own slice"],
    [
      "在 Snapmaker Orca 中导出带注释的 .gcode 或含切片的 .gcode.3mf，也支持单个 gzip 压缩切片。文件及每块解压后的切片上限为 48 MiB。多板文件会先让你选板。普通未切片的模型无法复核。",
      "Export commented .gcode or a sliced .gcode.3mf from Snapmaker Orca. Gzip is also supported. The file and each unpacked plate must fit within 48 MiB. Choose one plate for a multi-plate job. Unsliced projects have no extrusions to inspect.",
    ],
  ],
  [
    ["看到哪一面", "Which face?"],
    [
      "顶面按高度取最上方沉积，底面按相反顺序取最下方沉积并左右翻转。可以单独查看某个模型高度。在左图拖出一个范围可单独检查一个标签。每次只核对一个码。",
      "Top selects the highest visible deposit. Underside takes the lowest deposit and mirrors X. Inspect an individual model height or drag a region on the left. Check one label at a time.",
    ],
  ],
  [
    ["怎么看读数", "Reading results"],
    [
      "在 528、264、176、132、88、66 像素的同一码面上试读。后五个尺寸按像素面积平均缩小。读取次数没有概率含义。对照配色枚举可见喷头的不同深浅分组，最多七组，只用 jsQR，不能代替实际配色的结果。",
      "The same 528-pixel projection is also averaged down to 264, 176, 132, 88 and 66 pixels. Counts are not probabilities. Contrast tests use jsQR to compare up to seven different dark/light splits of the visible tools. These do not count as reads of the current palette.",
    ],
  ],
  [
    ["哪些情况不能判断", "Limits"],
    [
      "线条按注释给出的宽度和圆端截面近似。只显示已识别的模型路径，忽略换料塔、支撑、清理和启动流程。没有模拟喷嘴、速度、透明度、光照、相机、实际塑料摊开或固件宏。图中无材料处采用中性灰。结果不能保证打印质量。",
      "Strokes use nominal widths and round ends. Only recognised model paths are included. The tower, supports, wipe and startup are excluded. No simulation of nozzle behaviour, speed, transparency, lighting, cameras, material spread or firmware macros. Empty pixels use neutral grey. This cannot establish print quality.",
    ],
  ],
  [
    ["如何保护数据", "Local data"],
    [
      "本页只在内存里读取文件，不连接打印机，不运行输入指令，不自动打开二维码。记录中不含原始文件、文件名或二维码文本。视图会直接显示图案，分享截图前请留意隐私。",
      "Files stay in memory. The app never connects to a printer, executes input commands or opens decoded URLs. Evidence excludes the file, filename and decoded text. The visible pattern can still disclose content in a screenshot.",
    ],
  ],
];

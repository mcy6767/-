# 奇妙冒险 · 星夜序章版

保留完整目录，在桌面版 Chrome 或 Edge 中打开 index.html。若通过网页部署，发布本目录及其中的 css、js、assets 子目录。

| 文件 | 内容 |
| --- | --- |
| index.html | 游戏界面与资源入口 |
| css/game.css | 菜单、日志、HUD 与手机布局 |
| js/game.js | 游戏循环、输入、任务与存档 |
| js/render.js | WebGL 渲染、着色器与后处理 |
| js/terrain.js、spiral.js、landmarks.js | 地形、祭坛与场景建筑 |
| js/traveler.js、wildlife.js | 角色与动物表现 |
| js/audio.js、assets/audio/ | 音频混音、交互音效及五首 MP3 |

配乐文件独立存放，按场景读取。音效和可演奏曲目由 Web Audio 在运行时生成。

存档随浏览器和网址保存。拆分版的本地文件路径与单文件版不同，地图进度可能分别保存。

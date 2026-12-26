<p align="center">
  <a href="https://evenstar-tools.github.io/toast-replay/"><img src="docs/cover.png" width="100%" alt="别碰昨天的我，点击封面在线试玩"></a>
</p>

<p align="center"><strong>Toast Replay</strong> &nbsp; · &nbsp; <a href="https://evenstar-tools.github.io/toast-replay/?lang=en">Play in English</a> &nbsp; · &nbsp; <a href="README.en.md">English guide</a></p>

<p align="center"><strong>上一轮绕回去捡的那枚金币，下一轮可能会要了你的命。</strong></p>

<p align="center">
  <a href="https://evenstar-tools.github.io/toast-replay/"><strong>▶ 在线开玩</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/Evenstar-tools/toast-replay/archive/refs/heads/main.zip">下载离线包</a>
  &nbsp; · &nbsp;
  <a href="https://github.com/Evenstar-tools/bubble-relay">另一款游戏《借我一口气》</a>
</p>

## 八秒前，你是怎么跑的？

在《别碰昨天的我》里，每轮只有 **8 秒**。跑过的路会被粉色分身再走一遍。你要在厨房撑满 **6 轮**，顺手带走尽可能多的金币。

看到那枚长翅膀的金币了吗？它喜欢出现在分身经过的地方。可以贴着分身擦过去，也可以提前在它脚下放一台烤面包机。

| 先看脚下的粉线 | 再看下一轮的自己 |
| :--- | :--- |
| ![沿旧路线预览 2 号位烤面包机的弹射方向](docs/plan.jpg) | ![吐司跃起争夺飞币，粉色分身从下方经过](docs/chase.jpg) |
| 选中 2 号位，实线会预演第一次改道。 | 分身也会踩机关。留给它一条岔路，自己去抢飞币。 |

## 开跑

| 动作 | 键盘 | 触屏 |
| --- | --- | --- |
| 左右移动 | `←` `→` 或 `A` `D` | 按住方向键 |
| 跳跃 | `空格`、`W` 或 `↑` | 点跳跃键 |
| 布置机关 | 按对应数字，也可用鼠标点选 | 按住圆圈预览，松手放置 |
| 暂停 | `Esc` 或 `P` | 点右上角暂停 |

第一次可以选黄油吐司，多一次挡住撞击的机会。想试空中变向，就换成能二段跳的锅盖蛙。暴走闹钟还能在半空中把自己倒回一秒。

<details>
<summary>看看七个角色和三档难度</summary>

| 角色 | 拿手好戏 |
| --- | --- |
| 黄油吐司 | 每局挡一次撞击，震飞附近的分身 |
| 加班鸽 | 长按跳跃滑翔，空中再按扇飞分身 |
| 锅盖蛙 | 空中再跳一次，踩中分身还能弹起 |
| 纸袋仔 | 空中再跳急坠穿板，落地震飞分身赚金币 |
| 暴走闹钟 | 空中再跳倒带一秒，每轮一次 |
| 溏心蛋 | 按住跳跃蓄满力，松开吸走周围的金币 |
| 滑头鼬 | 连按方向或空中再跳，穿过分身可连冲 |

- **E**　平台宽，最多遇到两个分身，每轮额外挡一次。
- **N**　平台收窄，最多三个分身，喷气汽水也会出场。
- **H**　最多五个分身，轮轮都要布置机关，还得留神菜刀和传送门。

</details>

看一眼金币再起跑。有时先跳上架子，有时贴着地面吃一串更划算。从厨房中间出发时，两边都能走。

出局后可以慢放最后一段，看看撞上的是第几轮的自己。选 **同图重来**，只改一次跳跃或机关位置，试试能不能躲过去。想换种开局就选 **换张图**。

## 离线游玩与构建

下载 ZIP，解压后用浏览器打开 `docs/index.html`。点标题画面上的语言按钮可切换中英文。游戏的画面和声音都在这个文件里，单独拷走也能玩。

各难度的金币纪录和声音设置保存在当前浏览器。角色使用英语配音，字幕随界面语言切换。配乐 [《早餐快单》](assets/short-order.mp3) 每轮演奏八秒，布置机关时乐队歇一拍。

修改 [源码](src) 或 [素材](assets) 后，在项目根目录用 Node.js 运行下方命令，无需安装依赖。

```sh
node build.cjs
```

构建会同时生成本地单文件 `别碰昨天的我.html` 和 GitHub Pages 使用的 `docs/index.html`。

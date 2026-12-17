<div align="center">

# TrendingNews

**微博在热搜什么，知乎在讨论什么，GitHub 上又火了哪个项目？打开一页就能看。**

85 个平台 · 183 个榜单和资讯源 · 按平台、内容、题材、地区自由组合

[在线演示](https://trendingnews-rho.vercel.app/) · [逛逛平台目录](#从一个热搜看得更深) · [本地运行](#本地运行) · [反馈问题](https://github.com/James0027/TrendingNews/issues)

</div>

[![TrendingNews 热点页，抖音、微博和知乎的主榜并排显示](docs/images/dashboard.png)](https://trendingnews-rho.vercel.app/)

早上只有两分钟？扫一眼各平台的主榜就好。碰到感兴趣的话题，按下 `/`，输入关键词，搜索范围就会从主榜扩展到全部榜单。每条结果都保留了出处，点开标题就能继续读。

> 在线演示展示最近一次发布时的快照。想知道某个榜单更新到了什么时候，看卡片右上角就行。

## 从一个热搜看得更深

比如微博，TrendingNews 收录了 7 个榜。首页先放一张「实时热搜」，给其他平台留出位置。想看科技圈在聊什么，就到「平台」里找到微博，点「查看全部 7 个原生榜」，再在「题材」里选「科技」。

![平台目录展示每个平台的榜单数量、热门标题和全部榜单入口](docs/images/platforms.png)

| 想做什么 | 可以这样逛 |
| --- | --- |
| 看同一场发布会在各个平台的反响 | 搜产品名，同时选中微博、知乎和哔哩哔哩，对照标题和各自的榜内排名。 |
| 找最近升温的话题 | 打开「趋势」。有连续两轮成功记录时，可以看到同一链接在榜内升了几位，也能查看跨平台出现的内容。 |
| 做一份自己的早报 | 在「来源」里选好每天想看的榜单，以后直接打开「关注」。遇到想细读的文章，点标题旁的书签。 |
| 边看榜边读文章 | 点标题在侧边栏看预览，随时跳到原文。关掉侧栏，接着看刚才的榜单。 |

关注和收藏保存在当前浏览器。某个来源暂时连不上时，页面会保留上次成功取得的内容，并标出更新时间。

## 本地运行

准备好 **Node.js 24** 和 **pnpm 10.30.3**，然后运行

```sh
git clone https://github.com/James0027/TrendingNews.git
cd TrendingNews
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

打开终端显示的地址，通常是 [http://127.0.0.1:5173](http://127.0.0.1:5173)。第一次打开时，各平台会陆续加载。想调整来源，可以先看[来源配置](shared/pre-sources.ts)和[平台分类](shared/content-taxonomy-data.js)。

### 部署到自己的服务器

| 运行方式 | 怎么启动 |
| --- | --- |
| Node.js | 依次运行 `pnpm build` 和 `pnpm start`，默认端口为 `3000`。 |
| Docker Compose | 运行 `docker compose up -d --build`，访问 [localhost:4444](http://localhost:4444)。 |
| Vercel | 导入仓库，[构建脚本](scripts/build-vercel.mjs)会在部署时采集数据并生成静态页面。重新部署即可更新演示快照。 |

## 致谢与许可

TrendingNews 基于 [NewsNow](https://github.com/newsnext/newsnow) 开发，沿用了它的来源适配器和工具，在此基础上加入了主榜浏览、组合筛选和趋势对比。感谢原作者和所有贡献者。

项目采用 [MIT 许可](LICENSE)。可选的 [TrendRadar](https://github.com/sansan0/TrendRadar) 集成独立运行，遵循 GPL-3.0。标题与文章版权归各发布方所有，详见[来源与许可说明](ATTRIBUTION.md)。

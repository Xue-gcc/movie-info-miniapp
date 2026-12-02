# 银幕电影资讯小程序

基于 Vue 3、uni-app 和 uniCloud 的电影资讯应用，同时支持 H5 与微信小程序。

## 已实现功能

- 首页热映轮播、正在热映、趋势榜和即将上映片单。
- 片库类型、年代、评分筛选，网格/列表切换和分页加载。
- 电影详情、剧情、演职员、预告片入口、剧照和观众短评。
- 游客模式：无需注册即可浏览、收藏、记录历史和使用本机短评。
- 独立账号：注册、登录、退出登录和 30 天会话令牌。
- 注册时自动把游客收藏、浏览历史和短评迁移到云端账号。
- 登录用户的收藏、浏览历史和短评存储在 uniCloud 数据库。
- 云端头像上传，使用 uniCloud 云存储。
- TMDB 请求改由 `movieCatalog` 云函数代理，前端不保存 TMDB Key。
- 国内预告片通过 `getMovieTrailer` 云函数返回播放地址。
- uni 统计 2.0 已启用，运行时错误会写入控制台。
- 微信小程序与 H5 共用页面和业务组件。

## 技术架构

```text
Vue 3 + uni-app
   ├─ H5
   └─ 微信小程序
          │
          ▼
uniCloud 支付宝云
   ├─ userCenter          账号、会话、收藏、历史、短评
   ├─ movieCatalog        受保护的电影资料代理
   ├─ getMovieTrailer     国内预告片地址
   ├─ app_users           账号
   ├─ user_sessions       登录会话
   ├─ user_favorites      用户收藏
   ├─ user_history        用户浏览历史
   ├─ user_reviews        用户短评
   └─ movie_trailers      电影预告片配置
```

当前服务空间：

```text
movie-info-trailer
env-00jy738nelvg
```

## 账号与安全

- 账号为 4-20 位字母、数字或下划线。
- 密码长度为 6-72 位。
- 云端仅保存随机盐和 `scrypt` 密码哈希，不保存明文密码。
- 登录成功后生成随机会话令牌，数据库只保存令牌的 SHA-256 哈希。
- 会话默认 30 天过期。
- 所有用户数据通过 `userCenter` 云函数访问。
- `app_users`、`user_sessions`、`user_favorites`、`user_history`、
  `user_reviews` 均关闭客户端直接读写权限。

## 游客模式

未登录时：

- 电影浏览、搜索和详情不受限制。
- 收藏、浏览历史、短评和搜索记录保存在本机。
- 个人中心显示 `GUEST`。

游客注册后：

- 创建 `app_users` 账号记录。
- 游客收藏、历史和短评写入对应的云端集合。
- 本机游客收藏、历史和短评被清空，避免重复。
- 搜索历史仍保留在本机。

## TMDB Key 与第三方密钥

前端源码和构建文件中不再包含 TMDB Key。请在 uniCloud 控制台的云函数环境变量中配置：

```text
movieCatalog:
  TMDB_API_KEY
  或 TMDB_BEARER_TOKEN
  可选 TMDB_IMAGE_BASE

getMovieTrailer:
  可选 MEDIA_API_BASE
  可选 MEDIA_API_KEY
```

`TMDB_IMAGE_BASE` 可以指向自建图片代理或国内 CDN。未配置云端电影代理时，
应用自动回退到项目内置电影数据。

## 云存储与 CDN

登录用户可以在“我的”页面上传头像：

```text
user-avatars/{userId}/{timestamp}.jpg
```

文件存入 uniCloud 云存储，数据库仅保存文件地址。预告片、海报和剧照也可以
放入 uniCloud 云存储或国内 CDN，前端只保存播放地址。

云函数只返回媒体地址，不转发视频文件。

## 本地运行

### HBuilderX

1. 使用 HBuilderX 打开项目目录。
2. 使用“运行到浏览器”调试 H5。
3. 使用“运行到微信开发者工具”调试小程序。

HBuilderX 运行和发行时会自动注入已绑定的 uniCloud 服务空间。

### CLI

```powershell
npm run dev:h5
npm run build:h5
npm run dev:mp-weixin
npm run build:mp-weixin
```

直接使用 CLI 构建 H5 时，如需调用 uniCloud，应通过 HBuilderX 注入
`UNI_CLOUD_SPACES`，或在 HBuilderX 中运行和发行。

构建目录：

```text
dist/build/h5
dist/build/mp-weixin
```

## uniCloud 资源上传

从项目根目录使用 HBuilderX CLI：

```powershell
& "D:\Users\Administrator\Desktop\HBuilderX\cli.exe" cloud functions `
  --upload cloudfunction --prj movie-info-miniapp `
  --provider alipay --name userCenter --force

& "D:\Users\Administrator\Desktop\HBuilderX\cli.exe" cloud functions `
  --upload db --prj movie-info-miniapp `
  --provider alipay --name app_users.schema.json --force
```

云函数目录：

```text
uniCloud-alipay/cloudfunctions
```

数据库结构目录：

```text
uniCloud-alipay/database
```

## H5 跨域

微信小程序调用 uniCloud 不经过浏览器 CORS。H5 发布后必须在 uniCloud 服务空间配置
H5 安全域名，否则注册、登录和云端数据请求会被浏览器拦截。

当前已经配置：

```text
127.0.0.1:5173
localhost:5173
env-00jy738nelvg-static.normal.cloudstatic.cn
xue-gcc.github.io
```

## 前端网页托管

项目已部署到 uniCloud 前端网页托管：

```text
https://env-00jy738nelvg-static.normal.cloudstatic.cn/movie-info-miniapp/
```

托管目录：

```text
/movie-info-miniapp
```

该路径与 `h5.publicPath` 一致。文件上传后如果 CDN 仍返回旧文件，需要刷新托管 CDN 缓存。

## 统计与调试

`manifest.json` 已启用 uni 统计 2.0 公有版。开发调试可通过 HBuilderX 控制台查看运行日志。
个人中心会显示运行平台和 uniCloud 接入状态。运行错误由 `App.vue` 的 `onError`
输出到控制台。

## 插件与扩展

项目支持 uni-app 的 `uni_modules` 插件机制。当前没有引入无必要的第三方插件。
新增功能时可通过以下位置扩展：

- `src/components`：通用 UI 组件。
- `src/services`：云端或第三方服务适配。
- `src/config`：接口与功能配置。
- `src/uni_modules`：从 DCloud 插件市场安装的插件。
- `uniCloud-alipay/cloudfunctions`：独立云函数。

## 微信小程序

当前 AppID：

```text
wxb5004cac1abf9727
```

构建目录：

```text
dist/build/mp-weixin
```

如需更换小程序，请修改 `src/manifest.json` 中的 `mp-weixin.appid`。

## 部署状态

GitHub 仓库：

```text
https://github.com/Xue-gcc/movie-info-miniapp
```

GitHub Pages：

```text
https://xue-gcc.github.io/movie-info-miniapp/
```

源码分支为 `main`，Pages 发布分支为 `gh-pages`。

uniCloud 网页托管上的账号功能已经实际验证：

- 游客注册后显示 `MEMBER`。
- 收藏、浏览历史和短评写入云数据库。
- 个人中心展示云端 `1/1/1` 统计数据。
- 托管 H5 不再出现统计 500 请求。

GitHub Pages 的 H5 也可以访问云函数，但其安全域名需要继续保留在 uniCloud
跨域配置中。

# 小芽学习 · StudyMate

面向**家长与老师**的单学生学习管理应用，围绕“规划学习 → 追踪完成 → 收集错题 → 安排复习”形成一站式闭环。当前产品只聚焦自己的妹妹，但数据模型支持多个受信任账号通过孩子 UUID 连接同一学习空间。

## 核心页面

- **今日**：手动增删改当天任务、完成／恢复任务、从具体任务拍照记错，并查看进度与剩余时间。
- **规划**：月历手动排期；本地规则 Agent 按章节和题量生成预览，批量写入月历，并加入错题第 1／3／7 天回顾。
- **监控**：后端按当前账号已绑定的孩子汇总今日完成率、近 14 天每日计划、预计完成时长和到期错题，支持多孩子切换。
- **错题**：按科目与掌握状态筛选，保存原题照片、来源任务、错因和复习状态；预留受保护的相似题服务接口。
- **我的**：账号密码登录、孩子创建／UUID 绑定、切换孩子、重新同步和退出登录。

## 本机与云端两种模式

### 本机模式

`.env` 中不填写 `EXPO_PUBLIC_API_URL` 即可使用。任务、错题和照片引用由 Zustand＋AsyncStorage 保存在当前设备，无需账号，不会跨设备同步。

### 云端模式

配置独立 Hono API 后，应用会强制经过以下流程：

1. 使用账号、密码和确认密码注册，注册成功后直接登录，无需手机或邮箱验证码。
2. 使用账号＋密码登录，安全保存访问令牌与刷新令牌。
3. 创建孩子，或输入孩子 UUID 绑定已有学习空间。
4. 每次任务、规划、错题和照片请求都验证当前账号与孩子的绑定关系。

账号为 3–32 位字母、数字或下划线，以字母或数字开头，并统一转换为小写。同一孩子可被多个家长／老师绑定，所有绑定账号看到相同的任务和错题。**只把 UUID 分享给可信任的人**；当前按产品要求，持有 UUID 即可发起绑定，后续访问则必须携带有效登录令牌并通过绑定检查。

密码只要求非空，确认密码必须一致。密码由 Supabase Auth 托管，业务数据库不保存密码；1–5 位密码由服务端派生为内部凭据，6 位及以上已有账号保持兼容。后端使用保留的 `.invalid` 内部身份映射账号，用户不需要提供真实邮箱或手机号。错题照片进入私有 Storage，客户端只获取短时签名 URL；Supabase secret key 和数据库密码绝不进入 Expo。

## 技术栈与结构

前端：Expo · React Native · Expo Router · TypeScript · Zustand · AsyncStorage · Expo Image Picker · Expo Crypto

后端：Hono · TypeScript · Vercel Functions · Supabase Auth / Postgres / Storage

```text
app/(tabs)/               今日、规划、错题、我的
app/child-setup.tsx       创建孩子／UUID 绑定
src/components/           登录、孩子绑定、任务、错题与 Agent 弹窗
src/store/                认证状态、学习状态、本机持久化
src/services/api.ts       云端 API、令牌刷新、私有图片上传
src/services/planner.ts   本地规则规划 Agent
server/src/routes/        认证与孩子业务路由
server/src/services/      Supabase 适配层
server/migrations/        数据表、RLS 与私有图片桶
server/tests/             接口、权限与真实云端验收
```

## 启动前端与本地后端

推荐 Node.js 22 LTS。`npm run dev` 会同时启动 Expo 前端和 `localhost:3001` 后端，并将 `--web`、`--port` 等参数转发给 Expo；只需启动前端时可使用 `npm start`。

```bash
npm install
cp .env.example .env
npm run dev
```

Web 预览：

```bash
npm run dev -- --web --port 7100
```

也可运行 `npm run ios` 或 `npm run android`。Web 支持选择相册图片，直接拍照需在真机使用。

## 启动云端后端

```bash
cd server
npm install
cp .env.example .env
# 填写 Supabase 服务端环境变量
npm run dev
```

后端默认地址为 `http://localhost:3001`。然后在项目根目录 `.env` 设置：

```bash
EXPO_PUBLIC_API_URL=http://localhost:3001
```

重启 Expo 后会显示账号登录页。Supabase 项目创建、SQL 迁移和 Vercel 部署的完整步骤见 `server/README.md`。

## iOS TestFlight 发布

当前客户端已关联 Expo 项目 `sprout-study-app`，iOS Bundle ID 为 `com.sprout.study`。`production` profile 使用远程版本号和自动递增 build number；其他 iPhone 通过 TestFlight 安装，不需要各自配置开发者证书。

发布前必须满足：

- Apple Developer Program 会员可用，并能登录 App Store Connect。
- 已运行 `npx eas-cli@latest login`，且当前账号拥有 `studymate-simonwuzy` 组织权限。
- `https://studymate-api-two.vercel.app/health` 可访问，真实注册、登录及业务验收已通过。
- EAS Production 环境中的 `EXPO_PUBLIC_API_URL` 指向公开 HTTPS 后端。当前值可用以下命令核对或更新：

```bash
npx eas-cli@latest env:list production
npx eas-cli@latest env:set production \
  --name EXPO_PUBLIC_API_URL \
  --value https://studymate-api-two.vercel.app \
  --visibility plaintext \
  --non-interactive
```

构建并提交：

```bash
npm run typecheck
npm run lint
APP_VARIANT=production \
EXPO_PUBLIC_API_URL=https://studymate-api-two.vercel.app \
npx expo export --platform ios

npm run build:ios:production
npm run submit:ios
```

首次提交时，在 App Store Connect 创建同名 App 并选择上述 Bundle ID；按 EAS 提示完成 Apple 登录或配置 App Store Connect API Key。证书和 provisioning profile 可由 EAS 管理。

构建处理完成后，在 App Store Connect 的 **TestFlight** 中添加构建：

- 内部测试员最多 100 人，适合家庭成员和开发团队，无需 Beta App Review。
- 外部测试员需要提交 Beta App Review；每个构建有效期为 90 天。
- 测试者在 iPhone 安装 TestFlight、接受邀请后即可安装和更新本应用。TestFlight 不等于公开 App Store 上架。

## 检查

```bash
npm run typecheck
npm run lint
npx expo export --platform web

cd server
npm run check
```

配置两个专用测试账号和 `server/.env` 后，可另行运行 `npm run test:cloud`，执行真实 Supabase 注册登录、权限、共享任务、错题和私有照片验收；该命令会自动清理测试数据，不需要短信服务。

## 相似题服务约定

云端模式调用 `POST /v1/children/:childId/similar-questions`，本机模式使用 `EXPO_PUBLIC_SIMILAR_QUESTION_API_URL`。当前未配置真实检索／模型供应商时会明确返回 501，不伪造联网结果。

真实服务应返回：

```json
{
  "questions": [
    { "title": "相似题内容", "explanation": "可选解析", "sourceUrl": "可选来源" }
  ]
}
```
